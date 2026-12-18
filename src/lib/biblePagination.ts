/**
 * Smart punctuation-aware pagination for long Bible verses on sanctuary screens.
 * Splits texts longer than `maxChars` cleanly at sentence or clause boundaries
 * (`. ! ?`, then `; :`, then `,`, then whitespace) while avoiding short orphan tails.
 */
export function splitBibleTextIntoParts(rawText: string, maxChars = 190): string[] {
  const clean = rawText.replace(/\s+/g, ' ').trim();
  if (!clean || clean.length <= maxChars) {
    return [clean];
  }

  const targetCount = Math.ceil(clean.length / maxChars);
  const idealChunkLen = Math.ceil(clean.length / targetCount);
  const parts: string[] = [];

  let remaining = clean;
  let chunksLeft = targetCount;

  while (chunksLeft > 1 && remaining.length > maxChars) {
    const targetPos = Math.min(
      maxChars,
      Math.max(Math.floor(idealChunkLen * 0.72), Math.floor(remaining.length / chunksLeft))
    );

    const splitIdx = findBestSplitPoint(remaining, targetPos, maxChars);
    if (splitIdx <= 0 || splitIdx >= remaining.length - 20) {
      break;
    }

    const head = remaining.slice(0, splitIdx).trim();
    const tail = remaining.slice(splitIdx).trim();
    if (!head || !tail) break;

    parts.push(head);
    remaining = tail;
    chunksLeft -= 1;
  }

  if (remaining) {
    parts.push(remaining);
  }

  // Merge tiny orphan tail (< 36 chars) into previous part if it stays reasonable
  if (parts.length > 1 && parts[parts.length - 1].length < 36) {
    const last = parts.pop()!;
    parts[parts.length - 1] = `${parts[parts.length - 1]} ${last}`;
  }

  return parts;
}

function findBestSplitPoint(text: string, targetPos: number, maxChars: number): number {
  const minPos = Math.max(48, Math.floor(targetPos * 0.55));
  const upperBound = Math.min(text.length - 28, Math.max(maxChars, Math.floor(targetPos * 1.25)));

  // Priority tiers: strong sentence end -> semi-colon/colon -> comma -> space
  const tiers = [/[.!?]/, /[;:—]/, /[,]/];

  for (const regex of tiers) {
    let bestIdx = -1;
    let bestDist = Infinity;

    for (let i = minPos; i <= upperBound; i++) {
      if (regex.test(text[i]) && (i + 1 >= text.length || /\s/.test(text[i + 1]))) {
        const dist = Math.abs(i - targetPos);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i + 1; // include punctuation on the first part
        }
      }
    }

    if (bestIdx !== -1) {
      return bestIdx;
    }
  }

  // Fallback to nearest whitespace before upperBound
  let bestSpace = -1;
  let bestDist = Infinity;
  for (let i = minPos; i <= upperBound; i++) {
    if (text[i] === ' ') {
      const dist = Math.abs(i - targetPos);
      if (dist < bestDist) {
        bestDist = dist;
        bestSpace = i;
      }
    }
  }

  return bestSpace;
}
