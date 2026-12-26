// Server-only opt-in. Keep private study data on this machine even on errors.
export function localModel() {
  return process.env.SARAS_OLLAMA_MODEL?.trim() || '';
}

export async function askLocalTutor(
  system: string,
  history: { role: string; content: string }[],
  question: string,
  model = localModel(),
) {
  if (!model || model.endsWith(':cloud') || model.endsWith('-cloud'))
    throw Error('Select a local Ollama model.');
  const response = await fetch('http://127.0.0.1:11434/api/chat', {
    method: 'POST',
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(55000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      stream: false,
      ...(model.startsWith('gemma4') ? { think: false } : {}),
      options: { temperature: 0.2, num_predict: 650, num_ctx: 8192 },
      messages: [
        { role: 'system', content: system },
        ...history
          .slice(-6)
          .map((m) => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: m.content.slice(0, 1000),
          })),
        { role: 'user', content: question },
      ],
    }),
  });
  if (!response.ok)
    throw Error(
      'Local tutor unavailable. Check Ollama and the installed model.',
    );
  const content = (await response.json()).message?.content;
  if (typeof content !== 'string' || !content.trim())
    throw Error('Empty local response.');
  return content.trim();
}
