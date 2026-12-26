// app/api/study-spaces/[id]/sources/route.ts
import { NextRequest, NextResponse } from 'next/server';

import path from 'path';
import { extractYouTubeTrimParams, formatTime } from '@/lib/utils';
import { fetchTranscript } from '@/lib/services/transcript';
import { runPythonVideoParser } from '@/lib/services/pythonMl';
import { db } from '@/lib/db';
import { resolveCampusUser } from '@/lib/auth/rbac';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const owner=(await resolveCampusUser(req))?.id;
    if(!owner || !await db.studySpace.findFirst({where:{id:params.id,user_id:owner}})) return NextResponse.json({error:'Notebook unavailable'},{status:404});
    const spaceId = params.id;
    const space = await db.studySpace.findUnique({ where: { id: spaceId } });
    if (!space) {
      return NextResponse.json({ error: 'Study space not found' }, { status: 404 });
    }

    const contentType = req.headers.get('content-type') || '';

    let title = '';
    let sourceType = 'txt';
    let fileUrl: string | null = null;
    let fileSize = 0;
    let rawText = '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file') as File | null;
      if (!file) {
        return NextResponse.json({ error: 'No file provided' }, { status: 400 });
      }

      title = file.name;
      fileSize = file.size;
      const ext = path.extname(file.name).toLowerCase();
      sourceType = ext.replace('.', '') || 'file';

      if(!['.txt','.md','.csv','.json'].includes(ext)||file.size>1000000)
        return NextResponse.json({error:'Choose a text file under 1 MB.'},{status:400})
      rawText=await file.text()
    } else {
      const body = await req.json();
      title = String(body.title || 'Untitled Source').trim();
      sourceType = body.source_type || 'note';
      
      rawText = String(body.text || body.content || '').trim();
      if (body.youtube) {
        const trimInfo = extractYouTubeTrimParams(rawText);
        if (!trimInfo.videoId && trimInfo.sourceType === 'demo') {
          return NextResponse.json({ error: 'Invalid video link' }, { status: 400 });
        }
        const captions = trimInfo.videoId && trimInfo.sourceType === 'youtube'
          ? await fetchTranscript(trimInfo.videoId)
          : { fallback: true, items: [] };
        const parsed = await runPythonVideoParser({
          url: rawText,
          trimStart: typeof body.trimStart === 'number' ? body.trimStart : trimInfo.startSeconds,
          trimEnd: typeof body.trimEnd === 'number' ? body.trimEnd : trimInfo.endSeconds,
          title: title && title !== 'Untitled Source' ? title : null,
          transcriptItems: !captions.fallback && captions.items.length > 0 ? captions.items : null,
        });
        sourceType = parsed.source_type === 'youtube' ? 'youtube' : 'note';
        if (title === 'Untitled Source' || !title) title = parsed.title;
        rawText = [
          `Video: ${parsed.title} (${formatTime(parsed.trim_start)} – ${formatTime(parsed.trim_end)})`,
          `Link: ${parsed.canonical_url}`,
          '',
          '=== TRIMMED CHAPTERS & QUIZZES ===',
          ...parsed.segments.flatMap((seg) => [
            `[${formatTime(seg.start_seconds)}–${formatTime(seg.end_seconds)}] ${seg.title}: ${seg.summary}`,
            ...seg.quiz_questions.map((q) => `Q: ${q.question} -> ${q.correct_answer}`),
          ]),
          '',
          '=== CAPTIONS ===',
          ...parsed.transcript_items.map((t) => `${formatTime(t.offset)} ${t.text}`),
        ].join('\n');
      }
      fileSize = rawText.length;
    }

    if (!rawText.trim() || rawText.length>1000000 || title.length>200 || rawText.includes('\0')) {
      return NextResponse.json({ error: 'Add readable text up to 1 million characters' }, { status: 400 });
    }

    const summary = rawText.slice(0,240);
    const source = await db.studySource.create({
      data: {
        study_space_id: spaceId,
        title,
        source_type: sourceType,
        file_url: fileUrl,
        file_size: fileSize,
        status: 'ready',
        raw_text: rawText,
        summary,
      },
    });

    // Touch study space update timestamp
    await db.studySpace.update({
      where: { id: spaceId },
      data: { updated_at: new Date() },
    });

    return NextResponse.json({ source }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const owner=(await resolveCampusUser(req))?.id;
    if(!owner || !await db.studySpace.findFirst({where:{id:params.id,user_id:owner}})) return NextResponse.json({error:'Notebook unavailable'},{status:404});
    const { searchParams } = new URL(req.url);
    const sourceId = searchParams.get('source_id');
    if (!sourceId) {
      return NextResponse.json({ error: 'source_id required' }, { status: 400 });
    }

    await db.studySource.delete({
      where: { id: sourceId, study_space_id:params.id },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
