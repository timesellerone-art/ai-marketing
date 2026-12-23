/**
 * 네이버 블로그·가이드 원고 전용 파이프라인.
 * 교과서형 5단계/체크리스트 생성을 쓰지 않고, 고정 구조 + 대조 예시 + 후처리 검증으로 문체를 고정합니다.
 */

import { resolveIndustryFamily } from './styleGuards';

export const BLOG_STYLE_WARNING_MARK = '[문체 경고]';

/** 생성 결과에 남으면 1회 재작성하는 금지 표현 */
export const BLOG_REWRITE_BANS = [
  '랍니다',
  '되었답니다',
  '해줍니다',
  '해 줍니다',
  '해주었습니다',
  '해 주었습니다',
  '주었습니다',
  '공유해 드립니다',
  '공유해드립니다',
  '자아내기에 충분',
  '어떨까요',
  '어떠세요',
  '힐링 요소',
  '매력 포인트',
];

export const FAKE_REVIEW_PATTERNS = [
  '저 역시',
  '저도 이용',
  '저도 받아',
  '달고 살',
  '받고 나니',
  '한결 가벼워',
  '직접 받아보니',
  '제가 받아본',
  '체험해 보니',
  '제게는',
  '직접 찾아보',
  '제가 방문',
];

export const SPONSORSHIP_DISCLOSURE =
  '이 글은 소정의 원고료를 지원받아 작성되었습니다.';

const MID_BODY_CTA_PATTERN =
  /자세한 정보는|자세한 내용을|아래 링크|링크를 통해|링크에서 자세한|바로가기|확인해 보기|프로필 링크|살펴보실 수 있습니다|살펴보시기 바/;

const PHRASE_SUBSTITUTIONS: Array<[string, string]> = [
  ['공유해 드립니다', '안내합니다'],
  ['공유해드립니다', '안내합니다'],
  ['해주었습니다', '했습니다'],
  ['해 주었습니다', '했습니다'],
  ['해줍니다', '합니다'],
  ['해 줍니다', '합니다'],
  ['주었습니다', '했습니다'],
  ['되었답니다', '됐습니다'],
  ['랍니다', '입니다'],
  ['자아내기에 충분합니다', '분명합니다'],
  ['자아내기에 충분', '분명'],
  ['어떨까요?', ''],
  ['어떨까요', ''],
  ['어떠세요?', ''],
  ['어떠세요', ''],
  ['힐링 요소', '특징'],
  ['매력 포인트', '특징'],
];

const QUESTION_OPENERS = [
  '적 있으신가요',
  '적 있으세요',
  '경험 있으신가요',
  '잘 아실 겁니다',
  '잘 아실겁니다',
  '알고 계신가요',
  '고민이신가요',
  '해 보신 적',
  '해보신 적',
];

const SPONSORSHIP_PATTERNS = [
  /[^\n]*소정의\s*원고료[^\n]*/g,
  /[^\n]*원고료를\s*지원받아[^\n]*/g,
  /[^\n]*제휴\s*(및\s*)?대가성[^\n]*/g,
  /[^\n]*대가성\s*(고지|안내)[^\n]*/g,
  /[^\n]*협찬을\s*받아[^\n]*/g,
  /[^\n]*유료\s*광고[^\n]*/g,
];

const SPONSORSHIP_FLAG_KEYS = [
  'sponsored',
  'is_sponsored',
  'sponsorship',
  'paid_sponsorship',
  'has_sponsorship',
  'is_paid_partnership',
] as const;

export const BLOG_FEW_SHOT_EXAMPLES = `
### 피해야 할 AI 문체 예시
"""
이런 안내, 필요하신 적 있으신가요? 좋은 선택의 기준은 잘 아실 겁니다.
분위기는 편안함을 자아내기에 충분하고, 상담은 한결 수월해집니다.
1. 첫 항목을 확인해 보세요
2. 두 번째 항목을 살펴보세요
3. 세 번째 항목을 점검해 보세요
자세한 내용은 공유해 드립니다. 방문은 어떨까요?
"""

### 원하는 담백한 사람 문체 예시
"""
가기 전에 확인할 항목이 분명한 곳입니다.
안내는 프로필에 적힌 범위만 다룹니다.
준비물은 공식 페이지에 나온 것만 보면 돼요.
방문 전에는 운영 시간만 한 번 더 확인하세요.
https://example.com/guide
"""
한 문단 안에서 같은 종결어미를 반복하지 말고, 짧은 구어 문장으로만 쓰십시오.
`;

export const BLOG_STRUCTURE_PROMPT_RULES = `
### 네이버 블로그·가이드 원고 고정 구조 (seo_content, naver_content)
톤앤매너가 체크리스트형·Q&A형·사례경고형·실제후기형이어도, 블로그/가이드 본문은 아래 순서만 따르십시오. 5단계 도입, 공감 질문, 자가진단, 1·2·3 체크리스트는 쓰지 마십시오.

순서:
1. 한 줄 결론/상황 — 업종과 주제에 맞는 사실 한 줄. 질문으로 시작하지 마십시오.
2. 실제 특징 2~3개 — 프로필(브랜드명, 업종, 타겟, 가치 제안)과 사진 facts에 실제로 적힌 내용만, 짧은 문장으로.
3. 방문 전 참고 1줄 — 프로필에 있는 시간·위치·예약·준비물처럼 가기 전에 볼 한 줄. 없으면 프로필에 있는 확인 포인트만 한 줄.
4. 공식 링크 — target_url.

금지:
- "~적 있으신가요?", "잘 아실 겁니다", "안녕하세요", "오늘은 ~ 알아보겠습니다" 같은 질문·인사·교과서형 도입.
- 번호 목록, 체크리스트, Q&A 소제목, 추상 이론, 업종 일반론.
- 프로필과 사진 facts에 없는 가격, 효능, 후기, 좌석 수, 메뉴명, 시간, 할인, 보장.
- 카페·병원·법률·부동산·쇼핑몰 등 업종과 무관하게, 없는 정보를 채워 분량을 늘리지 마십시오.

분량: 네 덩어리로 끝냅니다. 1,500자를 맞추려고 설명을 늘리지 마십시오.
seo_content는 가벼운 줄바꿈만 쓰고, 마지막에 공식 링크를 마크다운 링크로 넣어도 됩니다.
naver_content는 마크다운 없이 쓰고, 마지막 줄에 공식 URL만 단독으로 둡니다.
`;

export interface BlogStyleIssue {
  field: 'seo_content' | 'naver_content';
  reasons: string[];
}

export interface BlogStyleReport {
  issues: BlogStyleIssue[];
  bannedPhrases: string[];
  failed: boolean;
}

export function isSponsorshipExplicitlyTrue(
  source?: Record<string, unknown> | null
): boolean {
  if (!source) return false;
  return SPONSORSHIP_FLAG_KEYS.some((key) => source[key] === true);
}

export function stripSponsorshipDisclosure(text: string, sponsored: boolean): string {
  if (!text) return text;
  if (sponsored) return text.trim();

  let next = text;
  for (const pattern of SPONSORSHIP_PATTERNS) {
    next = next.replace(pattern, '');
  }
  return next.replace(/\n{3,}/g, '\n\n').trim();
}

export function applySponsorshipDisclosure(text: string, sponsored: boolean): string {
  const cleaned = stripSponsorshipDisclosure(text || '', sponsored);
  if (!sponsored) return cleaned;
  if (cleaned.includes('원고료') || cleaned.includes('대가성')) return cleaned;
  return `${cleaned}\n\n${SPONSORSHIP_DISCLOSURE}`.trim();
}

export function expandNumberedLists(text: string): string {
  return (text || '')
    .replace(/\r/g, '')
    .replace(/([^\n])\s+(?=\d+[\.\)]\s+)/g, '$1\n')
    .replace(/^\s*(\d+)[\.\)]\s+/gm, '$1. ');
}

export function substituteBannedPhrases(text: string): string {
  let next = text || '';
  for (const [from, to] of PHRASE_SUBSTITUTIONS) {
    if (from) next = next.split(from).join(to);
  }
  return next.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

export function substituteSensitiveReviews(text: string, industry?: string | null): string {
  const family = resolveIndustryFamily(industry);
  const sensitive = family === 'clinic' || family === 'law' || family === 'estate';
  if (!sensitive) return (text || '').trim();

  const lines = (text || '').replace(/\r/g, '').split('\n');
  const kept: string[] = [];
  for (const line of lines) {
    const sentences = line
      .split(/(?<=다\.|요\.|죠\.|니다\.|예요\.|에요\.|습니다\.|[.!?。])\s+/)
      .map((sentence) => sentence.trim())
      .filter(Boolean);
    const safe = (sentences.length ? sentences : [line.trim()]).filter((sentence) => {
      if (!sentence) return false;
      return !FAKE_REVIEW_PATTERNS.some((phrase) => sentence.includes(phrase));
    });
    if (safe.length) kept.push(safe.join(' '));
  }
  return kept.join('\n').trim();
}

export function stripMidBodyCta(text: string): string {
  const lines = (text || '').replace(/\r/g, '').split('\n');
  const kept: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^https?:\/\//.test(trimmed)) {
      kept.push(trimmed);
      continue;
    }
    if (/^\[[^\]]+\]\(https?:\/\//.test(trimmed)) {
      continue;
    }
    const sentences = trimmed
      .split(/(?<=다\.|요\.|죠\.|니다\.|예요\.|에요\.|습니다\.|[.!?。])\s+/)
      .map((sentence) => sentence.trim())
      .filter(Boolean);
    const safe = (sentences.length ? sentences : [trimmed]).filter((sentence) => {
      return !MID_BODY_CTA_PATTERN.test(sentence);
    });
    if (safe.length) kept.push(safe.join(' '));
  }
  return kept.join('\n').trim();
}

export function stripDuplicateProfileDump(text: string, valueProposition?: string | null): string {
  const source = (valueProposition || '').replace(/\s+/g, ' ').trim();
  if (!text || source.length < 24) return (text || '').trim();

  const sentences = source
    .split(/(?<=[.!?。]|다\.|요\.|니다\.)\s+/)
    .map((sentence) => sentence.replace(/\s+/g, ' ').trim())
    .filter((sentence) => sentence.length >= 18);

  const lines = (text || '').replace(/\r/g, '').split('\n');
  const kept = lines.filter((line) => {
    const compact = line.replace(/\s+/g, ' ').trim();
    if (!compact) return true;
    if (compact === source) return false;
    if (source.includes(compact) && compact.length >= 40) return false;
    const hits = sentences.filter((sentence) => compact.includes(sentence)).length;
    return hits < 2;
  });
  return kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function detectFakeReviews(text: string): string[] {
  const haystack = text || '';
  return FAKE_REVIEW_PATTERNS.filter((phrase) => haystack.includes(phrase));
}

export function stripTextbookChecklist(text: string): string {
  const lines = (text || '').replace(/\r/g, '').split('\n');
  const kept: string[] = [];
  for (const line of lines) {
    if (/^\s*[1-9][\.\)]\s+/.test(line)) {
      kept.push(line);
      continue;
    }
    const sentences = line
      .split(/(?<=다\.|요\.|죠\.|니다\.|예요\.|에요\.|습니다\.|[.!?。])\s+/)
      .map((sentence) => sentence.trim())
      .filter(Boolean);
    const safe = (sentences.length ? sentences : [line.trim()]).filter((sentence) => {
      if (!sentence) return false;
      return !/체크리스트|자가\s*진단|첫째[,，]|둘째[,，]|셋째[,，]|이 중 두 가지|두 가지 이상/.test(sentence);
    });
    if (safe.length) kept.push(safe.join(' '));
  }
  return kept.join('\n').trim();
}

export function stripUnsafeSentences(text: string, industry?: string | null): string {
  const family = resolveIndustryFamily(industry);
  const sensitive = family === 'clinic' || family === 'law' || family === 'estate';
  const lines = (text || '').replace(/\r/g, '').split('\n');
  const kept: string[] = [];
  for (const line of lines) {
    const sentences = line
      .split(/(?<=다\.|요\.|죠\.|니다\.|예요\.|에요\.|습니다\.|[.!?。])\s+/)
      .map((sentence) => sentence.trim())
      .filter(Boolean);
    const safe = (sentences.length ? sentences : [line.trim()]).filter((sentence) => {
      if (!sentence) return false;
      if (BLOG_REWRITE_BANS.some((phrase) => sentence.includes(phrase))) return false;
      if (sensitive && FAKE_REVIEW_PATTERNS.some((phrase) => sentence.includes(phrase))) return false;
      return true;
    });
    if (safe.length) kept.push(safe.join(' '));
  }
  return kept.join('\n').trim();
}

export function finalizeBlogBody(params: {
  text: string;
  targetUrl?: string | null;
  sponsored: boolean;
  valueProposition?: string | null;
  industry?: string | null;
  mode: 'guide' | 'naver';
}): string {
  const substituted = substituteBannedPhrases(params.text || '');
  const reviewed = substituteSensitiveReviews(substituted, params.industry);
  const withoutDump = stripDuplicateProfileDump(reviewed, params.valueProposition);
  const withoutCta = stripMidBodyCta(withoutDump);
  const withoutUnsafe = stripUnsafeSentences(withoutCta, params.industry);
  const withoutChecklist = stripTextbookChecklist(withoutUnsafe);
  const listed = expandNumberedLists(withoutChecklist);
  const disclosed = applySponsorshipDisclosure(listed, params.sponsored);
  const linked = ensureOfficialLink(disclosed, params.targetUrl, params.mode);
  return formatBlogBlocks(linked, params.targetUrl);
}

export function detectBlogBannedPhrases(text: string): string[] {
  const haystack = text || '';
  return BLOG_REWRITE_BANS.filter((phrase) => haystack.includes(phrase));
}

function firstMeaningfulLine(text: string): string {
  return (text || '')
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.replace(/^#+\s*/, '').replace(/^\*+|\*+$/g, '').trim())
    .find((line) => line.length > 0) || '';
}

export function detectQuestionOpener(text: string): boolean {
  const first = firstMeaningfulLine(text);
  if (!first) return false;
  if (QUESTION_OPENERS.some((phrase) => first.includes(phrase))) return true;
  if (/[?？]$/.test(first) && /(나요|신가요|까요|습니까)$/.test(first.replace(/[?？]$/, ''))) {
    return true;
  }
  return false;
}

export function detectTextbookChecklist(text: string): boolean {
  const body = text || '';
  if (body.includes('체크리스트') || body.includes('자가 진단') || body.includes('자가진단')) {
    return true;
  }
  const numbered = body.match(/^\s*[1-3][\.\)]\s+\S+/gm) || [];
  return numbered.length >= 2;
}

export function formatBlogBlocks(text: string, targetUrl?: string | null): string {
  const url = (targetUrl || '').trim();
  let body = (text || '').replace(/\r/g, '').trim();
  if (!body) return body;

  const existingLines = body.split('\n').map((line) => line.trim()).filter(Boolean);
  if (existingLines.length >= 4) return existingLines.join('\n');

  let linkLine = '';
  if (url && body.includes(url)) {
    const markdown = body.match(new RegExp(`\\[[^\\]]+\\]\\(${url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)`));
    linkLine = markdown ? markdown[0] : url;
    body = body.replace(linkLine, ' ').replace(url, ' ').replace(/\s+/g, ' ').trim();
  }

  const sentences = body
    .split(/(?<=다\.|요\.|죠\.|니다\.|예요\.|에요\.|습니다\.|[.!?。])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

  const lines = sentences.length ? sentences : [body];
  if (linkLine) lines.push(linkLine);
  return lines.join('\n');
}

export function ensureOfficialLink(
  text: string,
  targetUrl: string | null | undefined,
  mode: 'guide' | 'naver'
): string {
  const url = (targetUrl || '').trim();
  const body = (text || '').trim();
  if (!url || body.includes(url)) return body;
  if (mode === 'naver') return `${body}\n\n${url}`.trim();
  return `${body}\n\n[공식 안내](${url})`.trim();
}

export function detectMissingOfficialLink(text: string, targetUrl?: string | null): boolean {
  const url = (targetUrl || '').trim();
  if (!url) return false;
  return !(text || '').includes(url);
}

export function inspectBlogBodies(params: {
  seoContent?: string | null;
  naverContent?: string | null;
  targetUrl?: string | null;
  sponsored?: boolean;
  industry?: string | null;
  valueProposition?: string | null;
}): BlogStyleReport {
  const sponsored = params.sponsored === true;
  const family = resolveIndustryFamily(params.industry);
  const sensitiveFamily = family === 'clinic' || family === 'law' || family === 'estate';
  const fields: Array<{ field: 'seo_content' | 'naver_content'; text: string }> = [
    { field: 'seo_content', text: params.seoContent || '' },
    { field: 'naver_content', text: params.naverContent || '' },
  ];

  const issues: BlogStyleIssue[] = [];
  const bannedPhrases: string[] = [];

  for (const item of fields) {
    const reasons: string[] = [];
    const bans = detectBlogBannedPhrases(item.text);
    for (const phrase of bans) {
      if (!bannedPhrases.includes(phrase)) bannedPhrases.push(phrase);
    }
    if (bans.length) reasons.push(`금지 표현: ${bans.join(', ')}`);
    if (detectQuestionOpener(item.text)) reasons.push('질문형 도입');
    if (detectTextbookChecklist(item.text)) reasons.push('교과서식 체크리스트');
    if (detectMissingOfficialLink(item.text, params.targetUrl)) reasons.push('공식 링크 누락');
    if (sensitiveFamily) {
      const reviews = detectFakeReviews(item.text);
      if (reviews.length) reasons.push(`허위 1인칭 후기: ${reviews.join(', ')}`);
    }
    const dumped = stripDuplicateProfileDump(item.text, params.valueProposition);
    if (dumped !== (item.text || '').trim() && (params.valueProposition || '').trim().length >= 24) {
      reasons.push('프로필 특장점 원문 중복');
    }
    if (MID_BODY_CTA_PATTERN.test(item.text || '')) {
      reasons.push('본문 중간 CTA');
    }
    if (!sponsored && SPONSORSHIP_PATTERNS.some((pattern) => {
      pattern.lastIndex = 0;
      return pattern.test(item.text);
    })) {
      reasons.push('대가성 문구');
    }
    if (reasons.length) issues.push({ field: item.field, reasons });
  }

  return {
    issues,
    bannedPhrases,
    failed: issues.length > 0,
  };
}

export function formatBlogStyleReport(report: BlogStyleReport): string {
  if (!report.failed) return '- 블로그/가이드 문체 검사 통과';
  return report.issues
    .map((issue) => `- ${issue.field}: ${issue.reasons.join(' / ')}`)
    .join('\n');
}

export function buildBlogRewritePrompt(params: {
  brandName: string;
  industry: string;
  targetAudience: string;
  valueProposition: string;
  targetUrl: string;
  topic: string;
  seoContent: string;
  naverContent: string;
  report: BlogStyleReport;
  sponsored: boolean;
  photoFacts?: string;
}): string {
  return `
아래 가이드/네이버 원고를 고정 구조로 한 번만 다시 쓰십시오. 새 사실을 만들지 마십시오.

브랜드명: ${params.brandName}
업종: ${params.industry}
타겟: ${params.targetAudience}
가치 제안(이 안에 있는 특징만 사용): ${params.valueProposition}
공식 링크: ${params.targetUrl}
주제: ${params.topic}
대가성/협찬 플래그: ${params.sponsored ? 'true' : 'false'}
사진 facts: ${params.photoFacts || '(없음)'}

검사에서 걸린 항목:
${formatBlogStyleReport(params.report)}

${BLOG_STRUCTURE_PROMPT_RULES}
${BLOG_FEW_SHOT_EXAMPLES}

이전 seo_content:
"""
${params.seoContent}
"""

이전 naver_content:
"""
${params.naverContent}
"""

JSON만 반환하십시오.
{"seo_content":"...","naver_content":"..."}
대가성 플래그가 true가 아니면 대가성 고지 문구를 넣지 마십시오.
허위 1인칭 후기와 확정 효능·가격·수익 표현을 넣지 마십시오.
`;
}

export function blogStyleWarning(report: BlogStyleReport): string {
  return `${BLOG_STYLE_WARNING_MARK} 재작성 후에도 문체 검사가 남았습니다.\n${formatBlogStyleReport(report)}`;
}
