type Cut = { start_sec: number; end_sec: number };

// Manual trims may omit material, but cannot overlap or exceed the source.
export function validTrims(cuts: Cut[], duration: number) {
  return (
    Number.isSafeInteger(duration) &&
    duration > 0 &&
    Array.isArray(cuts) &&
    cuts.length > 0 &&
    cuts.every(
      (cut, i) =>
        cut &&
        Number.isInteger(cut.start_sec) &&
        Number.isInteger(cut.end_sec) &&
        cut.start_sec >= (i ? cuts[i - 1].end_sec : 0) &&
        cut.end_sec > cut.start_sec &&
        cut.end_sec <= duration,
    )
  );
}

// Prefer a nearby caption break over cutting through a sentence.
export function captionCuts(
  duration: number,
  count: number,
  captions: { offset: number; text: string }[],
) {
  const interval = duration / count;
  const boundaries = [0];
  for (let i = 1; i < count; i++) {
    const target = i * interval;
    const radius = Math.min(30, interval / 4);
    let best = Math.round(target);
    let score = Infinity;
    captions.forEach(({ offset }, index) => {
      const next = Math.round(offset);
      const distance = Math.abs(next - target);
      if (distance > radius || next <= boundaries[i - 1] || next >= duration) return;
      const cost = distance + (/[.!?]$/.test(captions[index - 1]?.text.trim()) ? 0 : radius / 2);
      if (cost < score) {
        score = cost;
        best = next;
      }
    });
    boundaries.push(best);
  }
  return [...boundaries, duration];
}
