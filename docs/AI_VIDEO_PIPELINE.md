# AI Video Pipeline — Grounded Segmentation & Quiz Generation

## 1. Pipeline Overview
The AI Video Intelligence Engine generates structured curriculum out of unstructured video materials.

```text
[Video File or YouTube URL]
        │
        ▼
[Audio / Transcript Extraction]
        │
        ▼
[Semantic Boundary Detection] (~3-minute segments based on concept shifts)
        │
        ▼
[Concept Summarization] (Key takeaways & technical terms)
        │
        ▼
[4-Option MCQ Generation] (1 correct option, distractor rationale, transcript citation)
        │
        ▼
[Mentor Review & Edit Interface] (Adjust timestamps, alter questions, approve)
        │
        ▼
[Published Module]
```

## 2. Gemini SDK Integration (`@google/genai`)
The primary model utilized is `gemini-2.5-flash` or `gemini-1.5-flash` via the official `@google/genai` library:

```ts
import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
```

### Prompt Guardrails
1. **Strict 3-5 Minute Windows**: Every segment must cover a cohesive subtopic lasting between 120 and 300 seconds.
2. **Grounding & Evidence**: Questions must be strictly derived from what was stated or demonstrated in that segment's transcript. Generic questions not covered in the audio are forbidden.
3. **Structured Schema**: The response is validated with Zod/JSON schema to ensure exactly 4 options, an integer `correct_index` (0-3), and an explanation.

## 3. High-Speed Fallback Engine
When `GEMINI_API_KEY` is not supplied, the pipeline gracefully falls back to the configured Groq endpoint (`openai/gpt-oss-120b` or `llama-3.3-70b-versatile`), ensuring uninterrupted local development and testing.
