import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided in form data' }, { status: 400 });
    }

    const allowed = ['video/mp4', 'video/webm', 'video/ogg', 'application/pdf', 'image/png', 'image/jpeg'];
    if (!allowed.includes(file.type)) {
      return NextResponse.json(
        { error: `File type ${file.type} not allowed. Supported: MP4, WebM, PDF, PNG.` },
        { status: 400 }
      );
    }

    const ext = path.extname(file.name) || '.mp4';
    const key = `vid_${crypto.randomUUID()}${ext}`;
    const bytes = Buffer.from(await file.arrayBuffer());

    // Save to public/uploads directory
    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    await fs.mkdir(uploadDir, { recursive: true });
    await fs.writeFile(path.join(uploadDir, key), bytes);

    return NextResponse.json({
      ok: true,
      url: `/uploads/${key}`,
      filename: file.name,
      sizeBytes: bytes.length,
    });
  } catch (error: any) {
    console.error('[API /api/admin/upload Error]:', error);
    return NextResponse.json({ error: error?.message || 'Failed to upload file' }, { status: 500 });
  }
}
