import { NextRequest, NextResponse } from 'next/server';
import { fetchTranscript } from '@/lib/services/transcript';
import { extractYouTubeId } from '@/lib/utils';
export async function GET(req: NextRequest) {
  const id = extractYouTubeId(req.nextUrl.searchParams.get('id') || '');
  if (!id) return NextResponse.json({ error: 'Video required' }, { status: 400 });
  const result = await fetchTranscript(id);
  return NextResponse.json({ items: result.fallback ? [] : result.items });
}
