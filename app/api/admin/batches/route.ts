// app/api/admin/batches/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireRole, logAuditAction } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const authCheck = await requireRole(req, ['admin', 'mentor']);
    if (!authCheck.authorized) return authCheck.response;

    const batches = await db.fYBatch.findMany({
      orderBy: { created_at: 'desc' },
      include: {
        _count: {
          select: {
            students: true,
            modules: true,
            tasks: true,
          },
        },
      },
    });

    return NextResponse.json({ batches });
  } catch (error: any) {
    console.error('[API /api/admin/batches GET Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to fetch batches' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const authCheck = await requireRole(req, ['admin', 'mentor']);
    if (!authCheck.authorized) return authCheck.response;

    const body = await req.json();
    const { name, code, division, academic_year, mentor_name } = body;

    if (!name || !code) {
      return NextResponse.json(
        { error: 'Name and unique code are required.' },
        { status: 400 }
      );
    }

    const cleanCode = code.trim().toUpperCase();

    const existing = await db.fYBatch.findUnique({
      where: { code: cleanCode },
    });

    if (existing) {
      return NextResponse.json(
        { error: `Batch with code "${cleanCode}" already exists.` },
        { status: 400 }
      );
    }

    const batch = await db.fYBatch.create({
      data: {
        name: name.trim(),
        code: cleanCode,
        division: division?.trim() || 'Division 1',
        academic_year: academic_year?.trim() || '2025-2026',
        mentor_name: mentor_name?.trim() || authCheck.user.name,
      },
    });

    await logAuditAction(
      authCheck.user,
      'CREATE_FY_BATCH',
      'FYBatch',
      batch.id,
      { code: batch.code, name: batch.name }
    );

    return NextResponse.json({ batch }, { status: 201 });
  } catch (error: any) {
    console.error('[API /api/admin/batches POST Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to create batch' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const authCheck = await requireRole(req, ['admin']);
    if (!authCheck.authorized) return authCheck.response;

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Batch ID is required' }, { status: 400 });
    }

    const deleted = await db.fYBatch.delete({
      where: { id },
    });

    await logAuditAction(
      authCheck.user,
      'DELETE_FY_BATCH',
      'FYBatch',
      id,
      { code: deleted.code, name: deleted.name }
    );

    return NextResponse.json({ success: true, deleted });
  } catch (error: any) {
    console.error('[API /api/admin/batches DELETE Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to delete batch' },
      { status: 500 }
    );
  }
}
