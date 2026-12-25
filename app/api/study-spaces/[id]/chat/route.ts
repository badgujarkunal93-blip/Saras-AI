// app/api/study-spaces/[id]/chat/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { resolveCampusUser } from '@/lib/auth/rbac';
import { queryStudySourcesWithAI } from '@/lib/ai/gemini';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const owner=(await resolveCampusUser(req))?.id;
    if(!owner || !await db.studySpace.findFirst({where:{id:params.id,user_id:owner}})) return NextResponse.json({error:'Notebook unavailable'},{status:404});
    const spaceId = params.id;
    const body = await req.json();
    const question = String(body.question || body.message || '').trim();

    if (!question) {
      return NextResponse.json({ error: 'Question cannot be empty' }, { status: 400 });
    }

    const space = await db.studySpace.findUnique({
      where: { id: spaceId },
      include: {
        sources: true,
        conversations: {
          include: { messages: { take: 6, orderBy: { created_at: 'desc' } } },
          take: 1,
          orderBy: { created_at: 'asc' },
        },
      },
    });

    if (!space) {
      return NextResponse.json({ error: 'Study space not found' }, { status: 404 });
    }

    // Get or create conversation
    const history = space.conversations[0]?.messages.reverse() || [];
    let conversation: {id:string} = space.conversations[0];
    if (!conversation) {
      conversation = await db.studyConversation.create({
        data: {
          study_space_id: spaceId,
          title: 'Study Chat',
        },
      });
    }

    // Save user message
    const userMsg = await db.studyMessage.create({
      data: {
        conversation_id: conversation.id,
        role: 'user',
        content: question,
        citations: '[]',
      },
    });

    // Prepare sources for AI grounding
    const sourcesForAi = space.sources.map((s) => ({
      id: s.id,
      title: s.title,
      text: s.raw_text || s.summary || s.title,
    }));

    // Generate grounded answer with exact citations
    const aiResult = await queryStudySourcesWithAI({
      question,
      sources: sourcesForAi, history,
    });

    // Save assistant message
    const assistantMsg = await db.studyMessage.create({
      data: {
        conversation_id: conversation.id,
        role: 'assistant',
        content: aiResult.answer,
        citations: JSON.stringify(aiResult.citations),
      },
    });

    return NextResponse.json({
      userMessage: userMsg,
      assistantMessage: {
        ...assistantMsg,
        citations: aiResult.citations,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
