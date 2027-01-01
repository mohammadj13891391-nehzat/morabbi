/** قطعهٔ diff: متن + نوع (مشترک/حذف/اضافه) */
export interface DiffPiece {
  text: string;
  type: 'same' | 'removed' | 'added';
}

/**
 * مقایسهٔ دو متن و تولید قطعه‌های «حذف/اضافه/مشترک» برای نمایش diff.
 * الگوریتم: LCS روی کلمات (space-separated) — برای متن‌های کوتاه و متوسط فارسی کافی است.
 * @param before متن قبل از ویرایش
 * @param after متن بعد از ویرایش
 * @returns آرایه‌ای از قطعه‌ها: {text, type: 'same' | 'removed' | 'added'}
 */
export function diffWords(before: string, after: string): DiffPiece[] {
  // اگر یکی خالی باشد، تمام دیگری اضافه/حذف است
  if (!before) return after ? [{ text: after, type: 'added' }] : [];
  if (!after) return [{ text: before, type: 'removed' }];

  const wordsBefore = tokenize(before);
  const wordsAfter = tokenize(after);

  // LCS table
  const m = wordsBefore.length;
  const n = wordsAfter.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (wordsBefore[i - 1] === wordsAfter[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  // Backtrack to build diff
  const result: DiffPiece[] = [];
  let i = m;
  let j = n;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && wordsBefore[i - 1] === wordsAfter[j - 1]) {
      result.unshift({ text: wordsBefore[i - 1], type: 'same' });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      result.unshift({ text: wordsAfter[j - 1], type: 'added' });
      j--;
    } else {
      result.unshift({ text: wordsBefore[i - 1], type: 'removed' });
      i--;
    }
  }

  // Merge consecutive same-type pieces
  return merge(result);
}

function tokenize(text: string): string[] {
  // Split by whitespace, keep delimiters
  return text.split(/(\s+)/).filter((t) => t.length > 0);
}

function merge(pieces: DiffPiece[]): DiffPiece[] {
  if (pieces.length === 0) return [];
  const merged: DiffPiece[] = [];
  let current: DiffPiece = pieces[0];

  for (let k = 1; k < pieces.length; k++) {
    const piece = pieces[k];
    if (piece.type === current.type) {
      current = { text: current.text + piece.text, type: current.type };
    } else {
      merged.push(current);
      current = piece;
    }
  }
  merged.push(current);
  return merged;
}