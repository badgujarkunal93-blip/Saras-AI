import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { db } from '@/lib/db';
import { resolveCampusUser, logAuditAction } from '@/lib/auth/rbac';
import { learner } from '@/lib/auth/learner';

const ALLOWED_FOLDERS = new Set([
  'modules',
  'resources',
  'assignments',
  'doubts',
  'sources',
  'general',
]);

const EXT_MIME_MAP: Record<string, Set<string>> = {
  '.pdf': new Set(['application/pdf']),
  '.docx': new Set(['application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  '.txt': new Set(['text/plain']),
  '.md': new Set(['text/markdown', 'text/plain']),
  '.csv': new Set(['text/csv', 'application/csv', 'text/plain']),
  '.png': new Set(['image/png']),
  '.jpg': new Set(['image/jpeg']),
  '.jpeg': new Set(['image/jpeg']),
  '.webp': new Set(['image/webp']),
  '.mp4': new Set(['video/mp4']),
  '.webm': new Set(['video/webm']),
  '.mp3': new Set(['audio/mpeg']),
  '.wav': new Set(['audio/wav', 'audio/wave', 'audio/x-wav']),
};

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024;

export async function POST(req: NextRequest) {
  try {
    const callerId = learner(req);
    const user = await resolveCampusUser(req);
    const uploaderId = user?.id || callerId;
    const uploaderName = user?.name || 'Student';

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const rawFolder = String(formData.get('folder') || 'general').trim().toLowerCase();
    const folder = ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : null;

    if (!folder) {
      return NextResponse.json({ error: 'Invalid target upload folder' }, { status: 400 });
    }
    if (!file) {
      return NextResponse.json({ error: 'No file provided in form data' }, { status: 400 });
    }
    if (file.size <= 0 || file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: 'File must be between 1 byte and 50MB' },
        { status: 400 },
      );
    }

    const originalName = path.basename(file.name || 'upload');
    const ext = path.extname(originalName).toLowerCase();
    const mime = (file.type || '').toLowerCase().split(';')[0].trim();
    const validMimes = EXT_MIME_MAP[ext];

    if (!validMimes || (mime && mime !== 'application/octet-stream' && !validMimes.has(mime))) {
      return NextResponse.json(
        {
          error: `Unsupported or mismatched file type (${mime || 'unknown'} / ${ext || 'no-ext'}).`,
        },
        { status: 400 },
      );
    }

    const cleanBasename = path.basename(originalName, ext).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'file';
    const uniqueFilename = `${Date.now()}_${cleanBasename}${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    let publicUrl = `/uploads/${folder}/${uniqueFilename}`;
    const baseDir = path.resolve(process.cwd(), 'public', 'uploads');
    const targetDir = path.resolve(baseDir, folder);
    if (!targetDir.startsWith(baseDir + path.sep)) {
      return NextResponse.json({ error: 'Invalid destination path' }, { status: 400 });
    }

    try {
      await fs.mkdir(targetDir, { recursive: true });
      await fs.writeFile(path.join(targetDir, uniqueFilename), buffer);
    } catch {
      const tmpDir = path.resolve('/tmp', 'saras-uploads', folder);
      await fs.mkdir(tmpDir, { recursive: true });
      await fs.writeFile(path.join(tmpDir, uniqueFilename), buffer);
      publicUrl = `/api/upload?tmp=${encodeURIComponent(`${folder}/${uniqueFilename}`)}`;
    }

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
        { filename: originalName, folder, size: file.size, url: publicUrl },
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
    return NextResponse.json({ error: error?.message || 'File upload failed' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const callerId = learner(req);
    const user = await resolveCampusUser(req);
    const { searchParams } = new URL(req.url);

    const tmpParam = searchParams.get('tmp');
    if (tmpParam) {
      const normalized = path.normalize(tmpParam).replace(/^(\.\.(\/|\\|$))+/, '');
      const [folderPart, filePart] = normalized.split('/');
      if (!folderPart || !filePart || !ALLOWED_FOLDERS.has(folderPart)) {
        return NextResponse.json({ error: 'Invalid file path' }, { status: 400 });
      }
      const ext = path.extname(filePart).toLowerCase();
      if (!EXT_MIME_MAP[ext]) {
        return NextResponse.json({ error: 'Forbidden file type' }, { status: 403 });
      }
      const tmpPath = path.resolve('/tmp', 'saras-uploads', folderPart, path.basename(filePart));
      const data = await fs.readFile(tmpPath);
      const mime = Array.from(EXT_MIME_MAP[ext])[0] || 'application/octet-stream';
      return new NextResponse(data, {
        headers: {
          'Content-Type': mime,
          'Content-Disposition': `attachment; filename="${path.basename(filePart)}"`,
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }

    const folder = searchParams.get('folder');
    const parsedLimit = Number.parseInt(searchParams.get('limit') || '50', 10);
    const limit = Number.isFinite(parsedLimit) ? Math.min(100, Math.max(1, parsedLimit)) : 50;

    const isPrivileged = user?.role === 'admin' || user?.role === 'mentor';
    const where: any = { is_archived: false };
    if (folder && ALLOWED_FOLDERS.has(folder)) where.folder = folder;
    if (!isPrivileged) {
      where.uploader_id = user?.id || callerId;
    }

    const assets = await db.fileAsset.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: limit,
    });

    return NextResponse.json({ assets });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Failed to read uploads' }, { status: 500 });
  }
}
