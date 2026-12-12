export function randomStream(seed) {
  let state = seed;
  return () => (state = state * 16807 % 2147483647) / 2147483647;
}

// Fisher–Yates: draw each item once, leaving the source order intact.
export function shuffled(items, random = Math.random) {
  const result = [...items];
  for (let i = 0; i < result.length - 1; i++) {
    const j = i + Math.floor(random() * (result.length - i));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
