// app/api/upload/route.ts
// Universal file upload handler with DB Asset registry & mime validation

import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { db } from '@/lib/db';
import { resolveCampusUser, logAuditAction } from '@/lib/auth/rbac';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // docx
  'text/plain',
  'text/markdown',
  'text/csv',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
  'video/mp4',
  'video/webm',
  'audio/mpeg',
  'audio/wav',
]);

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50MB

export async function POST(req: NextRequest) {
  try {
    const user = await resolveCampusUser(req);
    const uploaderId = user?.id || 'guest_uploader';
    const uploaderName = user?.name || 'Guest User';

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const folder = (formData.get('folder') as string) || 'general';

    if (!file) {
      return NextResponse.json({ error: 'No file provided in form data' }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: `File exceeds maximum allowed size of 50MB (${(file.size / (1024 * 1024)).toFixed(1)}MB)` },
        { status: 400 }
      );
    }

    // Verify mime type or file extension
    const mime = file.type;
    const originalName = file.name;
    const ext = path.extname(originalName).toLowerCase();

    const allowedExtensions = new Set(['.pdf', '.docx', '.txt', '.md', '.csv', '.png', '.jpg', '.jpeg', '.webp', '.svg', '.mp4', '.webm', '.mp3', '.wav']);
    if (mime && !ALLOWED_MIME_TYPES.has(mime) && !allowedExtensions.has(ext)) {
      return NextResponse.json(
        { error: `Unsupported file type: ${mime || ext}. Supported types: PDF, DOCX, TXT, MD, CSV, PNG, JPG, WEBP, MP4, MP3` },
        { status: 400 }
      );
    }

    // Sanitize filename & create unique destination
    const cleanBasename = path.basename(originalName, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
    const uniqueFilename = `${Date.now()}_${cleanBasename}${ext}`;

    const uploadDir = path.join(process.cwd(), 'public', 'uploads', folder);
    await fs.mkdir(uploadDir, { recursive: true });

    const filePath = path.join(uploadDir, uniqueFilename);
    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(filePath, buffer);

    const publicUrl = `/uploads/${folder}/${uniqueFilename}`;

    // Register asset in database
    const asset = await db.fileAsset.create({
      data: {
        uploader_id: uploaderId,
        uploader_name: uploaderName,
        filename: originalName,
        file_url: publicUrl,
        file_type: mime || ext,
        file_size: file.size,
        folder,
      },
    });

    if (user && (user.role === 'admin' || user.role === 'mentor')) {
      await logAuditAction(
        { id: user.id, name: user.name, role: user.role },
        'UPLOAD_FILE',
        'file',
        asset.id,
        { filename: originalName, folder, size: file.size, url: publicUrl }
      );
    }

    return NextResponse.json({
      success: true,
      asset: {
        id: asset.id,
        filename: asset.filename,
        url: publicUrl,
        size: asset.file_size,
        type: asset.file_type,
        folder: asset.folder,
      },
    });
  } catch (error: any) {
    console.error('[Upload API] Error saving file:', error);
    return NextResponse.json({ error: error.message || 'File upload failed' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const folder = searchParams.get('folder');
    const limit = parseInt(searchParams.get('limit') || '50', 10);

    const where: any = { is_archived: false };
    if (folder) where.folder = folder;

    const assets = await db.fileAsset.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: limit,
    });

    return NextResponse.json({ assets });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
