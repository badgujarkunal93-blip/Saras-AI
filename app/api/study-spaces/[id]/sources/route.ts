// app/api/study-spaces/[id]/sources/route.ts
import { NextRequest, NextResponse } from 'next/server';

import path from 'path';
import {extractYouTubeId,formatTime} from '@/lib/utils'
import {fetchTranscript} from '@/lib/services/transcript'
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
      if(body.youtube){
        const id=extractYouTubeId(rawText)
        if(!id)return NextResponse.json({error:'Invalid video link'},{status:400})
        const captions=await fetchTranscript(id)
        if(captions.fallback)return NextResponse.json({error:'No captions available. Paste your own transcript.'},{status:400})
        sourceType='youtube'
        rawText=captions.items.map(t=>formatTime(t.offset)+' '+t.text).join('\n')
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
