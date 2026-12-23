const PLACEHOLDER_HOSTS = [
  'example.com',
  'example.org',
  'example.net',
  'placeholder.com',
  'localhost',
  '127.0.0.1',
];

const PLACEHOLDER_URL_RE =
  /https?:\/\/(?:www\.)?(?:example\.(?:com|org|net)|placeholder\.com|localhost|127\.0\.0\.1)(?::\d+)?(?:\/[^\s)\]>'"]*)?/gi;

export function isPlaceholderUrl(url?: string | null): boolean {
  const raw = (url || '').trim();
  if (!raw) return true;
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    return PLACEHOLDER_HOSTS.some((item) => host === item || host.endsWith(`.${item}`));
  } catch {
    return PLACEHOLDER_HOSTS.some((item) => raw.toLowerCase().includes(item));
  }
}

export function resolvePublicUrl(url?: string | null): string {
  const raw = (url || '').trim();
  if (!raw || isPlaceholderUrl(raw)) return '';
  if (!/^https?:\/\//i.test(raw)) return '';
  return raw;
}

export function stripPlaceholderUrls(text: string): string {
  if (!text) return text;
  let next = text.replace(PLACEHOLDER_URL_RE, '');
  next = next.replace(/\[([^\]]+)\]\(\s*\)/g, '$1');
  next = next.replace(/\[공식[^\]]*\]\(\s*\)/g, '');
  next = next.replace(/^[ \t]*공식 링크[ \t]*$/gm, '');
  return next.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function textHasPlaceholderUrl(text?: string | null): boolean {
  PLACEHOLDER_URL_RE.lastIndex = 0;
  return PLACEHOLDER_URL_RE.test(text || '');
}

export function publicGuideSnippet(text?: string | null, max = 150): string {
  return stripPlaceholderUrls(text || '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/[#*`>_\-\[\]()]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .substring(0, max);
}
