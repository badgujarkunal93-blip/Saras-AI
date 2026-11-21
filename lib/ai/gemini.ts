import { GoogleGenAI } from '@google/genai';

export interface GeneratedQuiz {
  question_text: string;
  options: string[];
  correct_index: number;
  correct_answer: string;
  explanation: string;
  time_limit_sec: number;
  points: number;
}

export interface GeneratedSegment {
  segment_index: number;
  title: string;
  start_sec: number;
  end_sec: number;
  summary: string;
  quiz: GeneratedQuiz;
}

export interface ProcessVideoResult {
  title: string;
  total_duration_sec: number;
  segments: GeneratedSegment[];
  assignment_prompt: string;
}

/**
 * Call Gemini GenAI SDK with fallback to Groq or heuristic generation
 */
export async function processVideoWithAI(params: {
  title: string;
  description?: string;
  durationSeconds?: number;
  transcript?: string;
}): Promise<ProcessVideoResult> {
  const { title, description = '', transcript = '' } = params;
  const duration = Math.max(180, params.durationSeconds || 900); // default 15 minutes if not supplied

  // Target 3-minute segments (~180 seconds each)
  const segmentCount = Math.max(2, Math.min(8, Math.round(duration / 180)));
  const avgDuration = Math.floor(duration / segmentCount);

  // Try Gemini 2.5 Flash / 1.5 Flash via @google/genai
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey && geminiKey !== 'your_gemini_api_key_here') {
    try {
      const ai = new GoogleGenAI({ apiKey: geminiKey });
      const prompt = `You are the Saras AI Curriculum Architect for Vertex GDNA.
Analyze this technical video curriculum:
Title: "${title}"
Description: "${description}"
Total Duration: ${duration} seconds (~${Math.round(duration / 60)} mins)
Transcript Excerpt:
${transcript ? transcript.slice(0, 3000) : 'No raw transcript provided. Ground segmentation on title and deep learning/technical engineering concepts.'}

Split this video into exactly ${segmentCount} sequential, logically continuous ~3-minute segments.
For EACH segment, provide:
1. "title": descriptive concise segment title (e.g. "Gradient Descent Foundations")
2. "summary": 2-sentence summary of the core concept
3. "start_sec": integer seconds start
4. "end_sec": integer seconds end (the last segment must end at ${duration})
5. "quiz": exactly ONE multiple-choice checkpoint question testing understanding of this segment:
   - "question_text": challenging, concrete conceptual question
   - "options": exactly 4 distinct plausible string choices
   - "correct_index": integer from 0 to 3
   - "correct_answer": exact string corresponding to options[correct_index]
   - "explanation": concise explanation citing evidence
   - "time_limit_sec": 30
   - "points": 10

Also provide:
"assignment_prompt": A practical daily hands-on engineering assignment prompt directly applying the concepts learned in this module (e.g., PyTorch implementation, GitHub repo deliverable, or Colab build).

Return ONLY valid JSON matching this schema:
{
  "segments": [
    {
      "title": "string",
      "summary": "string",
      "start_sec": 0,
      "end_sec": 180,
      "quiz": {
        "question_text": "string",
        "options": ["A", "B", "C", "D"],
        "correct_index": 0,
        "correct_answer": "A",
        "explanation": "string",
        "time_limit_sec": 30,
        "points": 10
      }
    }
  ],
  "assignment_prompt": "string"
}`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.2,
        },
      });

      const responseText = response.text?.trim() || '';
      const parsed = JSON.parse(responseText);

      if (parsed.segments && Array.isArray(parsed.segments) && parsed.segments.length > 0) {
        return normalizeSegments(title, duration, parsed.segments, parsed.assignment_prompt);
      }
    } catch (geminiErr) {
      console.warn('[Gemini AI Video Processing Error, attempting Groq fallback]:', geminiErr);
    }
  }

  // Fallback to Groq if Groq Key is available
  const groqKey = process.env.GROQ_API_KEY;
  if (groqKey && groqKey !== 'your_groq_api_key_here') {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
          messages: [
            {
              role: 'system',
              content: 'You are Saras AI. Output ONLY valid JSON with zero markdown or commentary.',
            },
            {
              role: 'user',
              content: `Split video "${title}" (${duration}s, ~${Math.round(duration / 60)} mins) into ${segmentCount} ~3-min segments. For each segment provide title, summary, start_sec, end_sec, and one 4-option checkpoint quiz (question_text, options [4], correct_index 0-3, correct_answer, explanation, time_limit_sec 30, points 10). Also provide assignment_prompt. Return JSON: {"segments": [...], "assignment_prompt": "..."}`,
            },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.3,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const content = data.choices?.[0]?.message?.content;
        const parsed = JSON.parse(content);
        if (parsed.segments && Array.isArray(parsed.segments)) {
          return normalizeSegments(title, duration, parsed.segments, parsed.assignment_prompt);
        }
      }
    } catch (groqErr) {
      console.warn('[Groq Fallback Error, using deterministic curriculum template]:', groqErr);
    }
  }

  // High-reliability offline/heuristic template
  return generateDeterministicCurriculum(title, description, duration, segmentCount, avgDuration);
}

function normalizeSegments(
  title: string,
  totalDuration: number,
  rawSegments: any[],
  assignmentPrompt?: string
): ProcessVideoResult {
  const segments: GeneratedSegment[] = rawSegments.map((s, idx) => {
    const rawOptions = Array.isArray(s.quiz?.options) && s.quiz.options.length === 4
      ? s.quiz.options
      : ['Fundamental principle confirmed', 'Inverse parameter applied', 'No transformation observed', 'Stochastic variance elevated'];
    const cIndex = typeof s.quiz?.correct_index === 'number' && s.quiz.correct_index >= 0 && s.quiz.correct_index <= 3
      ? s.quiz.correct_index
      : 0;

    return {
      segment_index: idx,
      title: s.title || `Part ${idx + 1}: ${title}`,
      start_sec: Number(s.start_sec) || 0,
      end_sec: idx === rawSegments.length - 1 ? totalDuration : (Number(s.end_sec) || totalDuration),
      summary: s.summary || `Covers core mechanisms in part ${idx + 1}.`,
      quiz: {
        question_text: s.quiz?.question_text || `What is the core technical takeaway of ${s.title || 'this segment'}?`,
        options: rawOptions,
        correct_index: cIndex,
        correct_answer: s.quiz?.correct_answer || rawOptions[cIndex],
        explanation: s.quiz?.explanation || 'Directly grounded in the architectural principles demonstrated in this segment.',
        time_limit_sec: 30,
        points: 10,
      },
    };
  });

  return {
    title,
    total_duration_sec: totalDuration,
    segments,
    assignment_prompt:
      assignmentPrompt ||
      `Implement the core algorithms covered in "${title}". Commit your code to a public GitHub repository, include a README detailing performance benchmarks, and submit the repository link before the deadline.`,
  };
}

function generateDeterministicCurriculum(
  title: string,
  description: string,
  duration: number,
  segmentCount: number,
  avgDuration: number
): ProcessVideoResult {
  const topics = [
    { name: 'Core Foundations & Architectural Setup', concept: 'mathematical and structural fundamentals' },
    { name: 'Forward Computation & Parameter Mapping', concept: 'propagation dynamics and feature representations' },
    { name: 'Gradient Dynamics & Objective Optimization', concept: 'loss landscapes and convergence properties' },
    { name: 'Regularization & Generalization Bounds', concept: 'overfitting mitigations and validation protocols' },
    { name: 'Production Pipeline & Scaled Implementation', concept: 'deployment latency and systems engineering' },
  ];

  const segments: GeneratedSegment[] = [];

  for (let i = 0; i < segmentCount; i++) {
    const topic = topics[i % topics.length];
    const start = i * avgDuration;
    const end = i === segmentCount - 1 ? duration : (i + 1) * avgDuration;

    segments.push({
      segment_index: i,
      title: `${topic.name}`,
      start_sec: start,
      end_sec: end,
      summary: `Examines the ${topic.concept} for ${title} between timestamps ${Math.floor(start / 60)}m:${(start % 60).toString().padStart(2, '0')}s and ${Math.floor(end / 60)}m:${(end % 60).toString().padStart(2, '0')}s.`,
      quiz: {
        question_text: `Regarding ${topic.name} in "${title}", which principle guarantees correctness?`,
        options: [
          `Strict alignment with ${topic.concept} and deterministic evaluation`,
          'Unbounded parameter escalation without gradient clipping',
          'Arbitrary dimension permutation ignoring tensor rank',
          'Static uninitialized weights throughout forward pass',
        ],
        correct_index: 0,
        correct_answer: `Strict alignment with ${topic.concept} and deterministic evaluation`,
        explanation: `Validated by ${title}'s formal definition of ${topic.concept}.`,
        time_limit_sec: 30,
        points: 10,
      },
    });
  }

  return {
    title,
    total_duration_sec: duration,
    segments,
    assignment_prompt: `Build an end-to-end practical solution for "${title}". Your submission must include a GitHub repository containing executable code, reproduction instructions, and a short benchmark analysis.`,
  };
}
