/**
 * 카드뉴스 1번 표지: 블로그 긴 제목 대신 공백 포함 22자 이내 2줄 요약
 */
export function formatCoverHeadline(raw: string, maxLen = 22): { lines: string[]; text: string } {
  const fromBreaks = (raw || '')
    .split(/\n/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  let limited = fromBreaks.join(' ').trim();
  if (!limited) {
    return { lines: [''], text: '' };
  }

  if (fromBreaks.length >= 2) {
    const two = [fromBreaks[0], fromBreaks.slice(1).join(' ')];
    const joined = two.join(' ');
    if (joined.length <= maxLen) {
      return { lines: two.filter(Boolean), text: two.filter(Boolean).join('\n') };
    }
  }

  if (limited.length > maxLen) {
    const words = limited.split(' ').filter(Boolean);
    let acc = '';
    for (const word of words) {
      const next = acc ? `${acc} ${word}` : word;
      if (next.length > maxLen) break;
      acc = next;
    }
    limited = acc || limited.slice(0, maxLen);
  }

  const words = limited.split(' ').filter(Boolean);
  if (words.length <= 1) {
    return { lines: [limited], text: limited };
  }

  const mid = Math.max(1, Math.ceil(words.length / 2));
  const line1 = words.slice(0, mid).join(' ');
  const line2 = words.slice(mid).join(' ').trim();
  const lines = line2 ? [line1, line2] : [line1];
  return { lines, text: lines.join('\n') };
}

export function clampCoverTitle(raw: string, maxLen = 22): string {
  return formatCoverHeadline(raw, maxLen).text;
}
