import { db } from '@/lib/db';
import { extractYouTubeId, getYouTubeThumbnail } from '@/lib/utils';
import { fetchTranscript, fetchYouTubeMetadata } from './transcript';
import { getVertexGdnaVideo } from '@/lib/data/vertexGdnaCourse';
import { runPythonVideoParser } from './pythonMl';
import {
  generateSegmentsAndQuizzes,
  generateTranscriptGroundedFlashcards,
  validateAndFilterFlashcards,
  generateSmartNotesForVideo,
  extractConceptsAndRelationshipsForVideo,
} from './ai';

export interface IngestOptions {
  source?: 'manual' | 'chat';
  userId: string;
  trimStart?: number;
  trimEnd?: number;
}

/**
 * Unified Shared Ingestion Pipeline
 * Used by both top-bar 'Add Video' button, dashboard search input, and Chat Assistant.
 * Deduplicates by youtube_video_id — cached ready videos are returned immediately without reprocessing.
 */
export async function ingestVideo(youtubeUrl: string, options: IngestOptions) {
  const {userId}=options;
  const videoId = extractYouTubeId(youtubeUrl);

  if (!videoId) {
    throw new Error('Invalid YouTube URL or Video ID provided. Please check the URL format.');
  }

  console.log(`[INGEST] video_id=${videoId} source=${options.source || 'manual'}`);

  // 1. Deduplication / Cache check (Critical - Part 12)
  let existingVideo: any = null;
  try {
    existingVideo = await db.video.findUnique({
      where: { youtube_video_id: videoId },
      include: {
        segments: {
          orderBy: { order_index: 'asc' },
          include: { quiz_questions: true },
        },
        flashcards: true,
        notes: {
          orderBy: { order_index: 'asc' },
        },
      },
    });
  } catch (lookupErr: any) {
    console.warn('[INGEST] Non-fatal video cache lookup warning:', lookupErr?.message);
  }

  // Cache hit: already processed and stored in database
  if (existingVideo && existingVideo.status === 'ready') {
    console.log(`[CACHE] hit (loaded ${existingVideo.segments.length} segments, ${existingVideo.flashcards.length} flashcards from database for video_id=${videoId})`);
    console.log(`[INGEST] ready (video_id=${videoId} cache_hit=true)`);
    // Ensure user progress record exists
    await ensureUserProgress(existingVideo.id, userId);
    return {
      video: existingVideo,
      cached: true,
    };
  }

  // Pre-ingested Vertex GDNA course fast-path (Guaranteed instant response without re-scraping)
  const courseVideo = getVertexGdnaVideo(videoId);
  if (courseVideo && (!existingVideo || existingVideo.status !== 'ready')) {
    console.log(`[INGEST] Pre-ingested Vertex GDNA course video fast-path for: ${videoId}`);
    try {
      const persisted = await db.video.upsert({
        where: { youtube_video_id: videoId },
        update: {
          title: courseVideo.title,
          channel: courseVideo.channel,
          duration_seconds: courseVideo.duration_seconds,
          thumbnail_url: courseVideo.thumbnail_url,
          status: 'ready',
        },
        create: {
          id: courseVideo.id,
          youtube_video_id: courseVideo.youtube_video_id,
          title: courseVideo.title,
          channel: courseVideo.channel,
          duration_seconds: courseVideo.duration_seconds,
          thumbnail_url: courseVideo.thumbnail_url,
          status: 'ready',
        },
        include: {
          segments: {
            orderBy: { order_index: 'asc' },
            include: { quiz_questions: true },
          },
          flashcards: true,
          notes: true,
        },
      });

      if (persisted.segments.length === 0) {
        for (const seg of courseVideo.segments) {
          await db.segment.create({
            data: {
              video_id: persisted.id,
              order_index: seg.order_index,
              title: seg.title,
              summary: seg.summary,
              start_seconds: seg.start_seconds,
              end_seconds: seg.end_seconds,
              quiz_questions: {
                create: seg.quiz_questions.map((q) => ({
                  question: q.question,
                  options: JSON.stringify(q.options),
                  correct_answer: q.correct_answer,
                  explanation: q.explanation,
                })),
              },
            },
          });
        }
      }

      await ensureUserProgress(persisted.id, userId);

      const refreshed = await db.video.findUnique({
        where: { id: persisted.id },
        include: {
          segments: {
            orderBy: { order_index: 'asc' },
            include: { quiz_questions: true },
          },
          flashcards: true,
          notes: true,
        },
      });

      return {
        video: refreshed || persisted,
        cached: true,
      };
    } catch (e: any) {
      console.warn('[INGEST] Non-fatal error persisting course video to database:', e?.message || e);
      return {
        video: {
          ...courseVideo,
          flashcards: [],
          notes: [],
        },
        cached: true,
      };
    }
  }

  // Concurrent lock: currently being processed
  if (existingVideo && existingVideo.status === 'processing') {
    console.log(`[CACHE] pending (video_id=${videoId} is currently processing)`);
    return {
      video: existingVideo,
      cached: true,
    };
  }

  console.log(`[CACHE] miss (starting fresh ingestion for video_id=${videoId})`);

  // 2. Create or Reset video record to 'processing'
  let video = existingVideo
    ? await db.video.update({
        where: { id: existingVideo.id },
        data: {
          status: 'processing',
          error_reason: null,
        },
      })
    : await db.video.create({
        data: {
          youtube_video_id: videoId,
          title: `Processing Video: ${videoId}...`,
          channel: 'YouTube Creator',
          duration_seconds: 0,
          thumbnail_url: getYouTubeThumbnail(videoId),
          status: 'processing',
        },
      });

  // 3. Process video pipeline
  try {
    // Step A: Fetch metadata (title, author) via oEmbed
    const meta = await fetchYouTubeMetadata(videoId);
    console.log(`[METADATA] fetched title="${meta.title}" channel="${meta.channel}"`);

    // Step B: Fetch transcript with timestamps
    const { items: transcriptItems, fullText, estimatedDuration, fallback } = await fetchTranscript(videoId);
    console.log(`[TRANSCRIPT] fetched ${transcriptItems.length} transcript items, estimatedDuration=${estimatedDuration}s`);

    const totalDuration = estimatedDuration > 0 ? estimatedDuration : 480;

    // Step C: Run AI Segmentation, Quizzes, and Transcript-Grounded Flashcards
    // Prefer zero-token Python ML parser when no external LLM key is active, or when trim bounds are specified
    let aiResult = await generateSegmentsAndQuizzes(meta.title, transcriptItems, totalDuration);
    if ((aiResult.fallback && !fallback) || options.trimStart != null || options.trimEnd != null) {
      try {
        const ml = await runPythonVideoParser({
          url: youtubeUrl,
          trimStart: options.trimStart ?? 0,
          trimEnd: options.trimEnd ?? totalDuration,
          title: meta.title,
          transcriptItems,
        });
        if (ml.segments.length > 0) {
          aiResult = {
            segments: ml.segments,
            flashcards: ml.flashcards,
            fallback: fallback,
          };
        }
      } catch (mlErr) {
        console.warn('[INGEST] Python ML fallback warning:', mlErr);
      }
    }
    console.log(`[AI] generation completed with ${aiResult.segments.length} segments and ${aiResult.flashcards.length} grounded flashcards`);

    // Step D: Run AI Smart Notes Synthesis
    let smartNotes: any[] = [];
    try {
      smartNotes = await generateSmartNotesForVideo(meta.title, meta.channel, aiResult.segments, transcriptItems);
      console.log(`[AI] Smart Notes synthesized: ${smartNotes.length} sections`);
    } catch (e: any) {
      console.warn(`[AI] Smart Notes generation non-fatal error:`, e.message);
    }

    // Step E: Run AI Knowledge Graph Concept Extraction
    let extractedConcepts: any[] = [];
    try {
      extractedConcepts = await extractConceptsAndRelationshipsForVideo(
        meta.title,
        meta.channel,
        aiResult.segments,
        fullText
      );
      console.log(`[AI] Knowledge Graph concepts extracted: ${extractedConcepts.length} concepts`);
    } catch (e: any) {
      console.warn(`[AI] Concept extraction non-fatal error:`, e.message);
    }

    // Step F: Persist everything to database in atomic transaction
    const updatedVideo = await db.$transaction(async (tx) => {
      // Clear any prior partial segments/flashcards/notes if retrying failed video
      await tx.quizQuestion.deleteMany({
        where: { segment: { video_id: video.id } },
      });
      await tx.segment.deleteMany({
        where: { video_id: video.id },
      });
      await tx.flashcard.deleteMany({
        where: { video_id: video.id },
      });
      await tx.smartNote.deleteMany({
        where: { video_id: video.id },
      });

      // Update Video metadata & status
      const savedVideo = await tx.video.update({
        where: { id: video.id },
        data: {
          title: meta.title,
          channel: meta.channel,
          duration_seconds: totalDuration,
          thumbnail_url: meta.thumbnailUrl || getYouTubeThumbnail(videoId),
          status: 'ready',
          error_reason: fallback ? 'Sample lesson · No captions were available. Content and timestamps are illustrative.' : aiResult.fallback ? 'Practice template · Automatically generated from topic rules. Check against the lecture.' : null,
        },
      });

      let totalQuizzesPersisted = 0;
      const createdSegments: any[] = [];
      const createdQuizzes: any[] = [];
      const createdFlashcards: any[] = [];

      // Insert Segments and Quizzes
      for (const seg of aiResult.segments) {
        const createdSeg = await tx.segment.create({
          data: {
            video_id: savedVideo.id,
            order_index: seg.order_index,
            title: seg.title,
            summary: seg.summary,
            start_seconds: seg.start_seconds,
            end_seconds: seg.end_seconds,
          },
        });
        createdSegments.push(createdSeg);

        // Insert Quiz Questions for this segment
        for (const q of seg.quiz_questions) {
          const createdQ = await tx.quizQuestion.create({
            data: {
              segment_id: createdSeg.id,
              question: q.question,
              options: JSON.stringify(q.options),
              correct_answer: q.correct_answer,
              explanation: q.explanation,
            },
          });
          createdQuizzes.push(createdQ);
          totalQuizzesPersisted++;
        }
      }

      // Insert Video-Grounded Flashcards
      for (const fc of aiResult.flashcards) {
        const createdFc = await tx.flashcard.create({
          data: {
            video_id: savedVideo.id,
            front: fc.front,
            back: fc.back,
            mastered: false,
          },
        });
        createdFlashcards.push(createdFc);
      }

      // Insert Smart Notes
      for (let i = 0; i < smartNotes.length; i++) {
        const note = smartNotes[i];
        const matchedSeg =
          note.segment_order_index != null && createdSegments[note.segment_order_index]
            ? createdSegments[note.segment_order_index]
            : null;

        await tx.smartNote.create({
          data: {
            video_id: savedVideo.id,
            segment_id: matchedSeg ? matchedSeg.id : null,
            section_type: note.section_type,
            title: note.title,
            content: note.content,
            source_start_seconds: note.source_start_seconds ?? null,
            source_end_seconds: note.source_end_seconds ?? null,
            order_index: i,
          },
        });
      }

      // Insert Concepts & Relationships
      const conceptRecordMap = new Map<string, any>();
      for (const ec of extractedConcepts) {
        const slug = ec.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        const concept = await tx.concept.upsert({
          where: { name: ec.name },
          create: {
            name: ec.name,
            slug: `${slug}-${Math.random().toString(36).substring(2, 6)}`,
            description: ec.description,
            category: ec.category,
          },
          update: {
            description: ec.description,
            category: ec.category,
          },
        });
        conceptRecordMap.set(ec.name.toLowerCase(), concept);

        // Link to Segment
        for (const orderIdx of ec.segment_order_indices) {
          const seg = createdSegments[orderIdx] || createdSegments[0];
          if (seg) {
            await tx.conceptSegment.upsert({
              where: {
                concept_id_segment_id: {
                  concept_id: concept.id,
                  segment_id: seg.id,
                },
              },
              create: {
                concept_id: concept.id,
                segment_id: seg.id,
                source_start_seconds: seg.start_seconds,
                source_end_seconds: seg.end_seconds,
              },
              update: {},
            });
          }
        }

        // Initialize User Mastery for this concept
        await tx.userConceptMastery.upsert({
          where: {
            user_id_concept_id: {
              user_id: userId,
              concept_id: concept.id,
            },
          },
          create: {
            user_id: userId,
            concept_id: concept.id,
            mastery_score: 0,
            exposure_count: 0,
            correct_count: 0,
            wrong_count: 0,
            last_seen_at: new Date(),
          },
          update: {},
        });
      }

      // Insert Concept Relationships
      for (const ec of extractedConcepts) {
        const sourceRecord = conceptRecordMap.get(ec.name.toLowerCase());
        if (!sourceRecord) continue;

        for (const rel of ec.related_concepts) {
          const targetRecord =
            conceptRecordMap.get(rel.target_name.toLowerCase()) ||
            (await tx.concept.findFirst({
              where: { name: { contains: rel.target_name } },
            }));

          if (targetRecord && targetRecord.id !== sourceRecord.id) {
            try {
              await tx.conceptRelationship.upsert({
                where: {
                  source_concept_id_target_concept_id_relationship_type: {
                    source_concept_id: sourceRecord.id,
                    target_concept_id: targetRecord.id,
                    relationship_type: rel.relationship_type,
                  },
                },
                create: {
                  source_concept_id: sourceRecord.id,
                  target_concept_id: targetRecord.id,
                  relationship_type: rel.relationship_type,
                  weight: 1.0,
                },
                update: {},
              });
            } catch (e: any) {
              // Ignore duplicate
            }
          }
        }
      }

      console.log(`[DB] persisted ${aiResult.segments.length} segments, ${totalQuizzesPersisted} quizzes, ${aiResult.flashcards.length} flashcards, ${smartNotes.length} notes, ${extractedConcepts.length} concepts`);

      // Initialize default user progress record
      await tx.userVideoProgress.upsert({
        where: {
          user_id_video_id: {
            user_id: userId,
            video_id: savedVideo.id,
          },
        },
        create: {
          user_id: userId,
          video_id: savedVideo.id,
          current_segment_index: 0,
          completed_segment_ids: JSON.stringify([]),
        },
        update: {},
      });

      return savedVideo;
    });

    console.log(`[INGEST] ready (video_id=${videoId} status=ready)`);

    // Return complete newly generated video
    const finalVideo = await db.video.findUnique({
      where: { id: updatedVideo.id },
      include: {
        segments: {
          orderBy: { order_index: 'asc' },
          include: { quiz_questions: true },
        },
        flashcards: true,
        notes: {
          orderBy: { order_index: 'asc' },
        },
      },
    });

    return {
      video: finalVideo || updatedVideo,
      cached: false,
    };
  } catch (err: any) {
    console.error(`[INGEST] failed (video_id=${videoId}):`, err.message);

    await db.video.update({
      where: { id: video.id },
      data: {
        status: 'failed',
        error_reason: err.message || 'Unknown processing error',
      },
    });

    throw err;
  }
}

/**
 * Explicitly regenerates flashcards from the transcript for a video (Rule 17)
 */
export async function regenerateVideoFlashcards(videoId: string,user_id:string) {
  const video = await db.video.findUnique({
    where: { id: videoId },
    include: { segments: true },
  });

  if (!video) throw new Error('Video not found');

  const { items: transcriptItems } = await fetchTranscript(video.youtube_video_id);
  const rawCards = generateTranscriptGroundedFlashcards(
    video.title,
    transcriptItems,
    video.segments as any
  );
  const validatedCards = validateAndFilterFlashcards(rawCards, video.title);

  await db.$transaction(async (tx) => {
    await tx.personalCard.deleteMany({
      where: { video_id: video.id,user_id,generated:true },
    });

    for (const fc of validatedCards) {
      await tx.personalCard.create({
        data: {
          video_id: video.id,
          user_id,generated:true,front: fc.front,
          back: fc.back,
          mastered: false,
        },
      });
    }
  });


}

/**
 * Helper to ensure a UserVideoProgress record exists
 */
async function ensureUserProgress(videoId: string, userId: string) {
  try {
    await db.userVideoProgress.upsert({
      where: {
        user_id_video_id: {
          user_id: userId,
          video_id: videoId,
        },
      },
      create: {
        user_id: userId,
        video_id: videoId,
        current_segment_index: 0,
        completed_segment_ids: JSON.stringify([]),
      },
      update: {
        last_watched_at: new Date(),
      },
    });
  } catch (e) {
    console.warn('[DB] User progress check error:', e);
  }
}
