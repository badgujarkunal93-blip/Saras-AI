// app/api/admin/audit-logs/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireRole } from '@/lib/auth/rbac';

export async function GET(req: NextRequest) {
  try {
    const authCheck = await requireRole(req, ['admin']);
    if (!authCheck.authorized) return authCheck.response;

    const { searchParams } = new URL(req.url);
    const limit = parseInt(searchParams.get('limit') || '50', 10);
    const entityType = searchParams.get('entity_type');

    const where: any = {};
    if (entityType && entityType !== 'all') {
      where.entity_type = entityType;
    }

    const logs = await db.auditLog.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: limit,
    });

    return NextResponse.json({
      logs: logs.map((l) => ({
        ...l,
        details: (() => {
          try {
            return l.details ? JSON.parse(l.details) : null;
          } catch {
            return l.details;
          }
        })(),
      })),
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
