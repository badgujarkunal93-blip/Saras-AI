import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { getAdminSession } from '@/lib/proctor/session';
import { resolveCampusUser } from '@/lib/auth/rbac';

export const runtime = 'nodejs';

const ADMIN_EXT_MIME: Record<string, Set<string>> = {
  '.mp4': new Set(['video/mp4']),
  '.webm': new Set(['video/webm']),
  '.ogg': new Set(['video/ogg']),
  '.pdf': new Set(['application/pdf']),
  '.png': new Set(['image/png']),
  '.jpg': new Set(['image/jpeg']),
  '.jpeg': new Set(['image/jpeg']),
};

export async function POST(req: NextRequest) {
  try {
    const admin = getAdminSession(req);
    const user = await resolveCampusUser(req);
    if (!admin && user?.role !== 'mentor') {
      return NextResponse.json({ error: 'Unauthorized. Mentor or Admin credentials required.' }, { status: 401 });
    }

    const form = await req.formData();
    const file = form.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided in form data' }, { status: 400 });
    }
    if (file.size <= 0 || file.size > 100 * 1024 * 1024) {
      return NextResponse.json({ error: 'File must be between 1 byte and 100MB' }, { status: 400 });
    }

    const ext = path.extname(path.basename(file.name || '')).toLowerCase();
    const mime = (file.type || '').toLowerCase().split(';')[0].trim();
    const validMimes = ADMIN_EXT_MIME[ext];
    if (!validMimes || !validMimes.has(mime)) {
      return NextResponse.json(
        { error: `File type ${mime || ext} not allowed. Supported: MP4, WebM, OGG, PDF, PNG, JPEG.` },
        { status: 400 },
      );
    }

    const key = `vid_${crypto.randomUUID()}${ext}`;
    const bytes = Buffer.from(await file.arrayBuffer());

    let url = `/uploads/${key}`;
    const uploadDir = path.resolve(process.cwd(), 'public', 'uploads');
    try {
      await fs.mkdir(uploadDir, { recursive: true });
      await fs.writeFile(path.join(uploadDir, key), bytes);
    } catch {
      const tmpDir = path.resolve('/tmp', 'saras-uploads', 'modules');
      await fs.mkdir(tmpDir, { recursive: true });
      await fs.writeFile(path.join(tmpDir, key), bytes);
      url = `/api/upload?tmp=${encodeURIComponent(`modules/${key}`)}`;
    }

    return NextResponse.json({
      ok: true,
      url,
      filename: path.basename(file.name),
      sizeBytes: bytes.length,
    });
  } catch (error: any) {
    console.error('[API /api/admin/upload Error]:', error);
    return NextResponse.json({ error: error?.message || 'Failed to upload file' }, { status: 500 });
  }
}
