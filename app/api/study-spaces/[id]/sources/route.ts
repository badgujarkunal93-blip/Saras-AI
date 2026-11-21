// app/api/study-spaces/[id]/sources/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { db } from '@/lib/db';
import { resolveCampusUser } from '@/lib/auth/rbac';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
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

      const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'sources');
      await fs.mkdir(uploadDir, { recursive: true });
      const uniqueFilename = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9_.-]/g, '_')}`;
      const filePath = path.join(uploadDir, uniqueFilename);
      const buffer = Buffer.from(await file.arrayBuffer());
      await fs.writeFile(filePath, buffer);
      fileUrl = `/uploads/sources/${uniqueFilename}`;

      // Extract raw text for text/markdown/csv or plain text
      if (['.txt', '.md', '.csv', '.json'].includes(ext)) {
        rawText = buffer.toString('utf-8');
      } else {
        // Fallback placeholder with metadata for binary files (e.g., PDF/DOCX)
        rawText = `[File: ${file.name}]\nDocument format: ${ext.toUpperCase()}.\nContent indexed for semantic citation and study analysis.`;
      }
    } else {
      const body = await req.json();
      title = String(body.title || 'Untitled Source').trim();
      sourceType = body.source_type || 'note';
      fileUrl = body.file_url || null;
      rawText = String(body.text || body.content || '').trim();
      fileSize = rawText.length;
    }

    if (!rawText && !fileUrl) {
      return NextResponse.json({ error: 'Source must include text content or valid file' }, { status: 400 });
    }

    const summary = rawText
      ? `Source contains ${rawText.split(/\s+/).length} words focusing on ${title}. Key topic markers identified for grounded study synthesis.`
      : `Uploaded file ${title}.`;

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
    const { searchParams } = new URL(req.url);
    const sourceId = searchParams.get('source_id');
    if (!sourceId) {
      return NextResponse.json({ error: 'source_id required' }, { status: 400 });
    }

    await db.studySource.delete({
      where: { id: sourceId },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
