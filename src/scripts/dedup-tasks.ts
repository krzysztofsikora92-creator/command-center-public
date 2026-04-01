// Stop words to ignore in keyword overlap check
const STOP_WORDS = new Set(['the','a','an','for','and','to','in','of','on','with','at','by','from','is','be','it','that','this','as','or','but','are','was','were','will','have','has','had']);

function tokenize(title: string): string[] {
  return title.toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 1 && !STOP_WORDS.has(w));
}

export function findDuplicate(
  newTitle: string,
  existingTasks: { id: number; title: string }[],
): number | null {
  const newLower = newTitle.trim().toLowerCase();
  const newTokens = tokenize(newTitle);

  for (const existing of existingTasks) {
    const existingLower = existing.title.trim().toLowerCase();

    // 1. Exact match
    if (newLower === existingLower) {
      return existing.id;
    }

    // 2. Substring match (both at least 10 chars)
    if (newLower.length >= 10 && existingLower.length >= 10) {
      if (newLower.includes(existingLower) || existingLower.includes(newLower)) {
        return existing.id;
      }
    }

    // 3. Keyword overlap (70%)
    const existingTokens = tokenize(existing.title);
    if (newTokens.length >= 3 && existingTokens.length >= 3) {
      const newSet = new Set(newTokens);
      const overlap = existingTokens.filter(t => newSet.has(t)).length;
      const smaller = Math.min(newTokens.length, existingTokens.length);
      if (overlap / smaller >= 0.7) {
        return existing.id;
      }
    }
  }
  return null;
}
