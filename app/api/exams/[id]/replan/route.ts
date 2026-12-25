import {db} from '@/lib/db'
import {learner} from '@/lib/auth/learner'
import { NextRequest, NextResponse } from 'next/server';
import { replanExamSchedule } from '@/lib/services/examPlanner';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const examId = params.id;
    if(!await db.exam.findUnique({where:{id:examId,user_id:learner(req)}}))return NextResponse.json({error:'Unknown exam'},{status:404})
    const body = await req.json().catch(() => ({}));
    const reason = body.reason || 'User requested adaptive plan optimization';

    const result = await replanExamSchedule({
      examId,
      reason,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Error replanning exam:', error);
    return NextResponse.json({ error: error.message || 'Failed to replan exam' }, { status: 500 });
  }
}
