/** Edits between two words: a letter added, dropped or changed, or two neighbors swapped. */
export function edits(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => i || j));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

/** The word somebody most likely meant, if one is close: one slip in a short word, two in a longer one. */
export function closest(typed: string, words: readonly string[]): string | undefined {
  const near = words.map((w) => [w, edits(typed.toLowerCase(), w)] as const).sort((a, b) => a[1] - b[1])[0];
  return near && near[1] <= (near[0].length > 4 ? 2 : 1) ? near[0] : undefined;
}
