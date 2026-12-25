/** Offline retrieval benchmark. Run with npm run benchmark:notebook. */
import assert from 'node:assert/strict';
import { cpus } from 'node:os';
import { performance } from 'node:perf_hooks';
import { queryStudySourcesWithAI } from '../lib/ai/gemini';
import { getAllVertexGdnaVideos } from '../lib/data/vertexGdnaCourse';

// This is a standalone process. Never send benchmark inputs to an AI provider.
delete process.env.GEMINI_API_KEY;
globalThis.fetch = async () => {
  throw new Error('Network disabled during benchmark');
};

const videos = getAllVertexGdnaVideos();
const chapters = videos.flatMap((v) => v.segments);
const questions = chapters.flatMap((c) =>
  c.quiz_questions.map((q) => ({
    id: q.id,
    question: q.question,
    expected: c.id,
  })),
);
const sources = chapters.map((c) => ({
  id: c.id,
  title: c.title,
  text: c.title + '\n' + c.summary,
}));
const unsupported = [
  'photosynthesis',
  'tectonics',
  'archaeology',
  'volcanology',
  'sourdough',
  'How do bees make honey?',
  'What is the capital of Peru?',
  'How are violins tuned?',
  'Why does salt melt ice?',
  'When did the Roman Empire fall?',
];

async function main() {
  const ids = new Set<string>();
  for (const chapter of chapters) {
    assert(chapter.end_seconds > chapter.start_seconds);
    for (const q of chapter.quiz_questions) {
      assert(!ids.has(q.id), 'Duplicate question ID: ' + q.id);
      ids.add(q.id);
      assert.equal(q.options.filter((o) => o === q.correct_answer).length, 1, q.id);
      assert(q.explanation.trim(), q.id);
    }
  }
  assert.deepEqual([videos.length, chapters.length, ids.size], [10, 34, 68]);
  const ask = (question: string) => queryStudySourcesWithAI({ question, sources });
  const misses = [];
  let exact = 0,
    cited = 0;
  for (const { id, question, expected } of questions) {
    const { citations } = await ask(question);
    const hit = citations[0];
    if (hit?.source_id !== expected) misses.push({ id, expected, actual: hit?.source_id ?? null });
    if (hit) {
      cited++;
      const source = sources.find((s) => s.id === hit.source_id);
      if (source && hit.excerpt.trim() && source.text.includes(hit.excerpt)) exact++;
    }
  }
  const falseMatches = [];
  for (const question of unsupported) {
    if ((await ask(question)).citations.length) falseMatches.push(question);
  }

  // Verify that page metadata survives a form-feed page break.
  const pages = await queryStudySourcesWithAI({
    question: 'pixels',
    sources: [
      { id: 'fixture', title: 'Images', text: 'Preface\fA grayscale image has 784 pixels.' },
    ],
  });
  assert.equal(pages.citations[0]?.page_or_time, 'Page 2');
  assert.equal(
    (await queryStudySourcesWithAI({ question: 'pixels', sources: [] })).citations.length,
    0,
  );

  // Warm-up and measurements exclude startup, assertions, HTTP and storage.
  const round = async () => {
    const start = performance.now();
    for (const item of questions) await ask(item.question);
    return (performance.now() - start) / questions.length;
  };
  for (let i = 0; i < 5; i++) await round();
  const times: number[] = [];
  for (let i = 0; i < 50; i++) times.push(await round());
  times.sort((a, b) => a - b);
  const percentile = (p: number) => Number(times[Math.ceil(times.length * p) - 1].toFixed(4));
  console.log(
    JSON.stringify(
      {
        runtime: process.version,
        platform: process.platform,
        architecture: process.arch,
        cpu: cpus()[0].model,
        lectures: videos.length,
        chapters: chapters.length,
        questions: questions.length,
        firstChapterHits: questions.length - misses.length,
        cited,
        verbatimExcerpts: exact,
        unsupported: unsupported.length,
        abstentions: unsupported.length - falseMatches.length,
        batchMeanMsPerQuery: { p50: percentile(0.5), p95: percentile(0.95) },
        misses,
        falseMatches,
      },
      null,
      2,
    ),
  );
  // Pin the observed baseline so a ranking regression is visible in CI.
  assert.equal(cited, questions.length, 'Missing citations on course questions');
  assert.equal(exact, cited, 'Excerpt missing from cited source');
  assert(questions.length - misses.length >= 33, 'Chapter retrieval fell below baseline');
  assert(unsupported.length - falseMatches.length >= 5, 'Abstention fell below baseline');
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
