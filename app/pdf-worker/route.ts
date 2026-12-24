import { readFile } from 'node:fs/promises';
import path from 'node:path';

// Serve the pre-minified ESM worker intact instead of minifying it as a script.
export const dynamic = 'force-static';
export async function GET() {
  const worker = await readFile(
    path.join(process.cwd(), 'node_modules/pdfjs-dist/build/pdf.worker.min.mjs'),
    'utf8',
  );
  return new Response(worker, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } });
}
