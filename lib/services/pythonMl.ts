import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { TranscriptItem } from './transcript';
import { extractYouTubeTrimParams } from '../utils';

export interface ParsedQuizQuestion {
  question: string;
  options: string[];
  correct_answer: string;
  explanation: string;
}

export interface ParsedSegment {
  order_index: number;
  title: string;
  summary: string;
  start_seconds: number;
  end_seconds: number;
  keywords?: string[];
  quiz_questions: ParsedQuizQuestion[];
}

export interface ParsedFlashcard {
  front: string;
  back: string;
  source_segment?: string;
  source_timestamp?: string;
}

export interface DatasetStats {
  total_samples: number;
  domains: Record<string, number>;
  vocab_size: number;
  sample_titles: string[];
  dataset_path: string;
}

export interface PythonVideoParseResult {
  video_id: string;
  source_type: 'youtube' | 'direct' | 'demo';
  canonical_url: string;
  title: string;
  channel: string;
  thumbnail_url: string;
  domain: string;
  raw_duration_seconds: number;
  trim_start: number;
  trim_end: number;
  trimmed_duration_seconds: number;
  transcript_mode: string;
  transcript_items: TranscriptItem[];
  segments: ParsedSegment[];
  flashcards: ParsedFlashcard[];
  keywords: string[];
  ml_metrics: {
    engine: string;
    tokens_used: number;
    estimated_tokens_saved: number;
    segment_count: number;
    quiz_count: number;
    dataset: DatasetStats;
  };
}

function getScriptPath() {
  return join(process.cwd(), 'python_ml', 'video_ml_parser.py');
}

function runPythonCli(args: string[], stdinJson?: unknown): Promise<string> {
  return new Promise((resolve, reject) => {
    const script = getScriptPath();
    if (!existsSync(script)) {
      reject(new Error('python_ml/video_ml_parser.py not found'));
      return;
    }

    const child = spawn('python3', [script, ...args], {
      cwd: process.cwd(),
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('Python ML parser timed out'));
    }, 15000);

    child.stdout.on('data', (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on('data', (chunk) => {
      stderr += String(chunk);
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0 && stdout.trim()) {
        resolve(stdout.trim());
      } else {
        reject(new Error(stderr.trim() || `Python exited with code ${code}`));
      }
    });

    if (stdinJson !== undefined) {
      child.stdin.write(JSON.stringify(stdinJson));
    }
    child.stdin.end();
  });
}

export async function getPythonDatasetStats(): Promise<{
  pythonAvailable: boolean;
  dataset: DatasetStats;
}> {
  try {
    const out = await runPythonCli(['--dataset-stats']);
    return { pythonAvailable: true, dataset: JSON.parse(out) };
  } catch {
    return {
      pythonAvailable: false,
      dataset: {
        total_samples: 8,
        domains: {
          'Machine Learning': 3,
          'Computer Science': 1,
          'Web Development': 1,
          'Systems & DevOps': 1,
          'Physics & Math': 2,
        },
        vocab_size: 105,
        sample_titles: [
          'But what is a neural network? | Deep learning, chapter 1',
          'Gradient descent, how neural networks learn',
          'Attention in transformers, step-by-step',
          'Saturn & its rings',
        ],
        dataset_path: 'python_ml/dataset/video_quiz_dataset.jsonl',
      },
    };
  }
}

export async function runPythonVideoParser(params: {
  url: string;
  trimStart?: number | null;
  trimEnd?: number | null;
  targetSegments?: number | null;
  title?: string | null;
  transcriptItems?: TranscriptItem[] | null;
  saveToDataset?: boolean;
}): Promise<PythonVideoParseResult> {
  try {
    const out = await runPythonCli(['--stdin'], {
      url: params.url || 'demo',
      trimStart: params.trimStart ?? null,
      trimEnd: params.trimEnd ?? null,
      targetSegments: params.targetSegments ?? null,
      title: params.title ?? null,
      transcriptItems: params.transcriptItems ?? null,
      saveToDataset: params.saveToDataset ?? true,
    });
    return JSON.parse(out) as PythonVideoParseResult;
  } catch (err) {
    console.warn('[PythonML] Falling back to TypeScript extractor:', (err as Error)?.message);
    return tsFallbackVideoParser(params);
  }
}

function tsFallbackVideoParser(params: {
  url: string;
  trimStart?: number | null;
  trimEnd?: number | null;
  targetSegments?: number | null;
  title?: string | null;
  transcriptItems?: TranscriptItem[] | null;
}): PythonVideoParseResult {
  const parsed = extractYouTubeTrimParams(params.url || 'demo');
  const videoId = parsed.videoId || 'direct-video';
  const items = params.transcriptItems?.length
    ? params.transcriptItems
    : [
        {
          text: 'Saturn is the sixth planet from the Sun. Its rings contain mostly water ice.',
          offset: 0,
          duration: 30,
        },
        {
          text: 'Gravity keeps particles in orbit. Inner particles orbit faster.',
          offset: 30,
          duration: 30,
        },
      ];
  const last = items[items.length - 1];
  const rawDuration = Math.max(16, Math.ceil(last.offset + (last.duration || 16)));
  const start = Math.max(0, Math.min(params.trimStart ?? parsed.startSeconds ?? 0, rawDuration - 10));
  const end = Math.max(start + 10, Math.min(params.trimEnd ?? parsed.endSeconds ?? rawDuration, rawDuration));
  const count = Math.max(1, Math.min(4, params.targetSegments ?? (end - start < 90 ? 1 : 2)));
  const step = Math.floor((end - start) / count);
  const title = params.title || (videoId === 'saturn-demo' ? 'Saturn & its rings' : `Lesson ${videoId}`);

  const clipped = items.filter(item => item.offset >= start && item.offset < end);
  const cuts = [start];
  for (let i = 1; i < count; i++) {
    const cut = start + i * step;
    if (clipped.some(item => item.offset >= cuts[cuts.length - 1] && item.offset < cut)
        && clipped.some(item => item.offset >= cut)) cuts.push(cut);
  }
  const segments: ParsedSegment[] = cuts.map((s, idx) => {
    const e = cuts[idx + 1] ?? end;
    const text = clipped.filter(it => it.offset >= s && it.offset < e).map(it => it.text).join(' ');
    const words = Array.from(new Set(text.toLowerCase().match(/[\p{L}\p{M}\d-]{4,}/gu) ?? []));
    const answer = words[0] || text;
    const options = words.slice(1, 4);
    if (!options.length) options.push('None of these');
    options.splice(idx % (options.length + 1), 0, answer);
    const excerpt = text.slice(0, Math.max(140, text.toLowerCase().indexOf(answer) + answer.length + 60));
    return {
      order_index: idx,
      title: `${idx + 1}. ${title.split('|')[0].trim()} · Part ${idx + 1}`,
      summary: text.slice(0, 200),
      start_seconds: s,
      end_seconds: e,
      keywords: words.slice(0, 5),
      quiz_questions: [
        {
          question: words.length
            ? 'Complete the caption: “' + excerpt.replace(new RegExp(answer, 'giu'), '_____') + '”'
            : 'Which excerpt appears in this chapter?',
          options,
          correct_answer: answer,
          explanation: excerpt,
        },
      ],
    };
  });

  return {
    video_id: videoId,
    source_type: parsed.sourceType,
    canonical_url: params.url || 'demo://saturn-demo',
    title,
    channel: parsed.sourceType === 'demo' ? 'Saras Interactive Lab' : 'Video Creator',
    thumbnail_url: parsed.sourceType === 'youtube' ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : '',
    domain: 'Computer Science',
    raw_duration_seconds: rawDuration,
    trim_start: start,
    trim_end: end,
    trimmed_duration_seconds: end - start,
    transcript_mode: 'ts_fallback',
    transcript_items: clipped.slice(0, 200),
    segments,
    flashcards: segments.map((s) => ({
      front: `What is covered in ${s.title}?`,
      back: s.summary,
      source_segment: s.title,
      source_timestamp: `${Math.floor(s.start_seconds / 60)}:${String(s.start_seconds % 60).padStart(2, '0')}`,
    })),
    keywords: Array.from(new Set(segments.flatMap(s => s.keywords ?? []))).slice(0, 12),
    ml_metrics: {
      engine: 'TypeScript Extractive Fallback',
      tokens_used: 0,
      estimated_tokens_saved: 600,
      segment_count: segments.length,
      quiz_count: segments.length,
      dataset: {
        total_samples: 8,
        domains: { 'Computer Science': 8 },
        vocab_size: 105,
        sample_titles: [title],
        dataset_path: 'python_ml/dataset/video_quiz_dataset.jsonl',
      },
    },
  };
}
