/**
 * 네이버 블로그·가이드 원고 전용 파이프라인.
 * 교과서형 5단계/체크리스트 생성을 쓰지 않고, 고정 구조 + 대조 예시 + 후처리 검증으로 문체를 고정합니다.
 */

import { resolveIndustryFamily } from './styleGuards';
import { resolvePublicUrl, stripPlaceholderUrls, textHasPlaceholderUrl } from '../media/placeholderUrl';

export const BLOG_STYLE_WARNING_MARK = '[문체 경고]';
export const BLOG_LENGTH_WARNING_MARK = '[분량 경고]';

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
"""
한 문단 안에서 같은 종결어미를 반복하지 말고, 짧은 구어 문장으로만 쓰십시오.
`;

export const GUIDE_MIN_CHARS = 1200;
export const BLOG_MIN_CHARS = 1000;
export const CAFE_MIN_CHARS = 400;
export const CAFE_MAX_CHARS = 800;

export function countCharsNoSpace(text: string): number {
  return (text || '').replace(/\s+/g, '').length;
}

/** `##` 소제목과 Q/A가 한 줄에 붙지 않도록 블록 단위로 분리합니다. */
export function normalizeGuideMarkdown(text: string): string {
  let next = (text || '').replace(/\r/g, '');
  next = next.replace(/([^\n])[ \t]*(#{2,3}[ \t]+)/g, '$1\n\n$2');
  next = next.replace(/^(#{2,3})([^#\s])/gm, '$1 $2');
  next = next.replace(/([^\n])[ \t]+(Q[\d.]*[ \t]*[.:：])/g, '$1\n$2');
  next = next.replace(/([^\n])[ \t]+(A[\d.]*[ \t]*[.:：])/g, '$1\n$2');
  next = next.replace(/(Q[^\n]{2,}?)[ \t]+(A[\d.]*[ \t]*[.:：])/g, '$1\n$2');
  next = next.replace(/^(Q[\d.]*[ \t]*[.:：])[ \t]*/gm, 'Q. ');
  next = next.replace(/^(A[\d.]*[ \t]*[.:：])[ \t]*/gm, 'A. ');
  return next.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export const BLOG_STRUCTURE_PROMPT_RULES = `
### SEO 가이드 원고 (seo_content)
공백 제외 1,200~1,800자로 정보형 가이드를 쓰십시오. 4줄 요약으로 끝내지 마십시오.
필수 구조:
1. 도입 — 지역명 + 업종 + 방문 전 핵심 안내. 질문·인사로 시작하지 마십시오.
2. ## 증상/고민 체크 포인트 — 업종에 맞는 확인 항목. 의료는 내원 전 확인할 불편 포인트만 쓰고, 집에서 하는 자가진단·거실 스트레칭 같은 엉뚱한 장면은 쓰지 마십시오.
3. ## 진행 절차 — 프로필에 있는 실제 진행 순서만. 예: 초진 문진 → 맞춤 치료 → 1인 치료실 운영.
4. ## 방문 전 확인사항 — 프로필에 있는 평일·야간·요일, 위치·접근성만.
5. ## 자주 묻는 질문 — Q/A 3개. 각 항목은 "Q. ..." 다음 줄에 "A. ..." 형식.
분량이 부족하면 같은 꼬리말을 반복하지 말고, FAQ 답변·내원 전 체크리스트·내원 준비물로 1,200자 이상을 채우십시오.
실제 공식 URL이 있을 때만 마지막에 링크를 넣고, 더미 주소는 절대 쓰지 마십시오.

### 네이버 블로그 원고 (naver_title, naver_content)
공백 제외 1,000~1,800자. 소제목은  plain 한 줄로 쓰고 마크다운 기호는 쓰지 마십시오.
친근한 구어체, 검색 키워드를 문장 안에 자연스럽게 넣으십시오. 카페 원고와 제목·문장·구성을 다르게 쓰십시오.

### 네이버 카페 원고 (naver_cafe_title, naver_cafe_content)
공백 제외 400~800자. 지역 커뮤니티 정보 공유·경험 질문형 톤. 블로그 원고를 줄이거나 복사하지 마십시오.
마크다운 금지. 실제 URL이 있을 때만 마지막 줄에 넣으십시오.

공통 금지:
- 프로필과 사진 facts에 없는 가격, 효능, 후기, 좌석 수, 메뉴명, 시간, 할인, 보장, 완치.
- 대가성 플래그가 true가 아니면 "소정의 원고료" 문구.
- 플레이스홀더 링크.
`;

export interface BlogStyleIssue {
  field: 'seo_content' | 'naver_content' | 'naver_cafe_content';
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

export function stripTextbookChecklist(text: string, keepGuideStructure = false): string {
  if (keepGuideStructure) return (text || '').trim();
  const lines = (text || '').replace(/\r/g, '').split('\n');
  const kept: string[] = [];
  for (const line of lines) {
    if (/^\s*[1-9][\.\)]\s+/.test(line) || /^Q[\d.]*\s*[.:：]/.test(line.trim()) || /^A[\d.]*\s*[.:：]/.test(line.trim())) {
      kept.push(line);
      continue;
    }
    const sentences = line
      .split(/(?<=다\.|요\.|죠\.|니다\.|예요\.|에요\.|습니다\.|[.!?。])\s+/)
      .map((sentence) => sentence.trim())
      .filter(Boolean);
    const safe = (sentences.length ? sentences : [line.trim()]).filter((sentence) => {
      if (!sentence) return false;
      return !/자가\s*진단|첫째[,，]|둘째[,，]|셋째[,，]|이 중 두 가지|두 가지 이상/.test(sentence);
    });
    if (safe.length) kept.push(safe.join(' '));
  }
  return kept.join('\n').trim();
}

export function stripClinicOfftopicCopy(text: string, industry?: string | null): string {
  const family = resolveIndustryFamily(industry);
  if (family !== 'clinic') return (text || '').trim();
  return (text || '')
    .split('\n')
    .map((line) => {
      const sentences = line
        .split(/(?<=다\.|요\.|죠\.|니다\.|예요\.|에요\.|습니다\.|[.!?。])\s+/)
        .map((sentence) => sentence.trim())
        .filter(Boolean);
      const safe = (sentences.length ? sentences : [line.trim()]).filter((sentence) => {
        if (!sentence) return false;
        return !/거실|소파|퇴근 후 아늑|골반 자가진단|집에서 하는 자가/.test(sentence);
      });
      return safe.join(' ');
    })
    .filter((line, idx, arr) => line || (idx > 0 && arr[idx - 1]))
    .join('\n')
    .trim();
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
  mode: 'guide' | 'naver' | 'cafe';
}): string {
  const publicUrl = resolvePublicUrl(params.targetUrl);
  const substituted = substituteBannedPhrases(params.text || '');
  const reviewed = substituteSensitiveReviews(substituted, params.industry);
  const withoutDump = stripDuplicateProfileDump(reviewed, params.valueProposition);
  const withoutCta = stripMidBodyCta(withoutDump);
  const withoutUnsafe = stripUnsafeSentences(withoutCta, params.industry);
  const withoutOfftopic = stripClinicOfftopicCopy(withoutUnsafe, params.industry);
  const withoutChecklist = stripTextbookChecklist(withoutOfftopic, params.mode === 'guide');
  const listed = params.mode === 'guide' ? withoutChecklist : expandNumberedLists(withoutChecklist);
  const disclosed = applySponsorshipDisclosure(listed, params.sponsored);
  const withoutPlaceholders = stripPlaceholderUrls(disclosed);
  const linked = ensureOfficialLink(withoutPlaceholders, publicUrl, params.mode === 'guide' ? 'guide' : 'naver');
  if (params.mode !== 'guide') return formatBlogBlocks(linked, publicUrl);
  try {
    return ensureGuideMinChars({
      text: normalizeGuideMarkdown(linked.trim()),
      valueProposition: params.valueProposition,
      industry: params.industry,
      targetUrl: publicUrl,
    });
  } catch {
    return linked.trim();
  }
}

function profileFactLines(valueProposition?: string | null): string[] {
  return (valueProposition || '')
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?。]|다\.|요\.|니다\.)\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 8)
    .slice(0, 4);
}

function guidePadSections(params: {
  valueProposition?: string | null;
  industry?: string | null;
}): string[] {
  const family = resolveIndustryFamily(params.industry);
  const facts = profileFactLines(params.valueProposition);
  const factHint = facts[0] || '안내된 위치와 운영 시간';
  const checkTitle = family === 'clinic' ? '## 증상/고민 체크 포인트' : '## 방문 전 핵심 체크 포인트';
  const procedure = family === 'clinic'
    ? '초진에서는 현재 불편한 부위와 생활 패턴을 먼저 듣고, 이후 안내된 범위 안에서 필요한 확인을 진행합니다. 프로필에 없는 치료 효과나 기간은 단정하지 않습니다.'
    : '방문 전에는 이용 목적과 확인할 항목을 먼저 정리하고, 안내된 순서대로 진행하면 됩니다. 프로필에 없는 가격·혜택은 새로 적지 않습니다.';

  return [
    `${checkTitle}\n- 지금 불편한 부위와 언제부터 이어졌는지 짧게 적어 둡니다.\n- 방문 전에 궁금한 점을 두세 가지로 정리합니다.\n- ${factHint}처럼 안내에 나온 항목만 기준으로 확인합니다.`,
    `## 진행 절차\n${procedure} 처음 방문이라면 문진이나 상담에서 현재 상황을 설명하는 순서를 따르면 됩니다. 이후 단계는 공식 안내에 나온 범위만 따르면 됩니다.`,
    `## 방문 전 확인사항\n운영 요일과 시간, 위치와 접근 방법은 방문 전에 다시 확인하는 편이 좋습니다. 프로필에 없는 야간 진료나 주차 정보는 단정하지 말고, 안내된 위치와 예약·문의 방법만 기준으로 보면 됩니다.`,
    `## 자주 묻는 질문\nQ. 처음 방문할 때 무엇을 확인하면 되나요?\nA. 운영 시간, 위치, 예약·문의 방법을 먼저 확인하고 현재 궁금한 점을 짧게 정리하면 됩니다.\n\nQ. 예약 없이 방문해도 되나요?\nA. 방문 전에 예약 가능 여부와 운영 시간을 먼저 확인하는 편이 안전합니다.\n\nQ. 안내는 어디에서 보면 되나요?\nA. 매장 소개와 공식 안내에 나온 위치, 시간, 문의 방법을 기준으로 확인하면 됩니다.`,
  ];
}

function guideLengthSections(params: {
  valueProposition?: string | null;
  industry?: string | null;
}): string[] {
  const family = resolveIndustryFamily(params.industry);
  const visitWord = family === 'clinic' ? '내원' : '방문';
  return [
    `## ${visitWord} 전 체크리스트\n- 운영 시간과 방문 가능 요일을 출발 전에 다시 확인합니다.\n- 위치와 예약·문의 방법이 안내와 같은지 맞춰 봅니다.\n- 상담에서 말할 현재 상태와 궁금한 점을 한두 문장으로 적어 둡니다.\n- 안내에 없는 효과나 기간은 미리 단정하지 않습니다.`,
    `## ${visitWord} 준비물\n- 본인 확인이 가능한 준비물을 챙깁니다.\n- 현재 불편한 점과 ${visitWord} 목적을 짧게 적은 메모를 준비합니다.\n- 복용 중인 내용이 있다면 상담 때 말할 수 있게 정리합니다.\n- 운영 시간과 위치를 적은 안내를 바로 열 수 있게 둡니다.`,
  ];
}

function expandExistingFaq(body: string, industry?: string | null): string {
  const visitWord = resolveIndustryFamily(industry) === 'clinic' ? '내원' : '방문';
  const extras = [
    `Q. ${visitWord} 전에 무엇을 준비하면 되나요?\nA. 운영 시간, 위치, 문의 방법을 확인하고 현재 궁금한 점을 짧게 정리하면 됩니다.`,
    `Q. 안내에 없는 효과나 기간도 미리 알 수 있나요?\nA. 프로필과 공식 안내에 나온 범위만 기준으로 확인하고, 없는 내용은 현장에서 다시 확인하면 됩니다.`,
  ];
  let next = body;
  for (const extra of extras) {
    const question = extra.split('\n')[0];
    if (next.includes(question)) continue;
    if (/##\s*.*(자주 묻는|FAQ)/.test(next)) {
      next = `${next}\n\n${extra}`.trim();
    } else {
      next = `${next}\n\n## 자주 묻는 질문\n${extra}`.trim();
    }
    if (countCharsNoSpace(next) >= GUIDE_MIN_CHARS) break;
  }
  return next;
}

const GUIDE_FILLER_SENTENCES = [
  '방문 전에는 안내된 운영 시간과 위치를 한 번 더 확인하면 이동과 문의가 수월합니다.',
  '궁금한 점은 공식 안내에 나온 문의 방법으로 먼저 확인하는 편이 좋습니다.',
  '처음 방문이라면 확인할 항목을 짧게 메모해 두면 상담 순서가 분명해집니다.',
  '안내에 없는 효과, 가격, 후기는 단정하지 않고 확인된 정보만 기준으로 보면 됩니다.',
  '위치와 접근 방법은 방문 당일보다 미리 확인해 두는 편이 안전합니다.',
  '예약이나 문의가 필요하면 안내된 방법으로 운영 시간 안에 확인하면 됩니다.',
  '상담 전에는 현재 궁금한 점과 방문 목적을 한두 문장으로 정리해 두면 설명이 수월합니다.',
  '안내 페이지에 나온 주소와 문의 수단이 서로 같은지 방문 전에 맞춰 보면 됩니다.',
  '운영 요일이 달라질 수 있으니 출발 전에 당일 운영 여부만 다시 확인하면 됩니다.',
  '처음 방문하는 동선이 낯설다면 안내된 위치 기준으로 이동 방법을 미리 정해 두면 됩니다.',
  '문의가 필요한 내용은 방문 당일보다 안내된 시간에 먼저 확인하는 편이 안전합니다.',
  '확인되지 않은 정보는 단정하지 말고, 공식 안내에 적힌 항목만 기준으로 준비하면 됩니다.',
  '방문 전에 확인할 항목을 체크해 두면 현장에서 빠뜨리는 질문이 줄어듭니다. 안내된 위치, 운영 시간, 예약·문의 방법만 먼저 맞춰 보고 출발하면 됩니다.',
  '상담에서는 현재 궁금한 점과 방문 목적을 짧게 말하는 순서가 기본입니다. 안내에 없는 결과를 미리 단정하기보다, 확인된 절차와 준비물만 기준으로 보면 됩니다.',
  '처음 방문이라면 이동 시간과 문의 가능 시간을 함께 적어 두는 편이 좋습니다. 운영 시간이 요일마다 다를 수 있으니 출발 전에 한 번 더 확인하면 됩니다.',
  '안내에 나온 주소와 실제 이동 경로가 다를 수 있으니, 방문 전에 위치와 접근 방법을 공식 안내 기준으로 다시 맞춰 보면 됩니다.',
];

function stripGuideFillers(text: string): string {
  let next = text || '';
  for (const sentence of GUIDE_FILLER_SENTENCES) {
    next = next.split(sentence).join('');
  }
  next = next.replace(/\n*##\s*자주 묻는 질문 보충[\s\S]*?(?=\n##\s|$)/g, '');
  next = next.replace(/\n*##\s*확인된 안내[\s\S]*?(?=\n##\s|$)/g, '');
  if (/항목을 출발 전에|입니다\.을 출발|을 출발 전에 다시 확인|안내가 맞는지 맞춰 봅니다|입니다 항목을/.test(next)) {
    next = next.replace(/\n*##\s*(내원|방문) 전 체크리스트[\s\S]*?(?=\n## |\n##$|$)/g, '');
  }
  return next.replace(/\n{3,}/g, '\n\n').trim();
}

function expandGuideLength(body: string, params: {
  valueProposition?: string | null;
  industry?: string | null;
}): string {
  let next = body;
  if (countCharsNoSpace(next) >= GUIDE_MIN_CHARS) return next;
  for (const section of guideLengthSections(params)) {
    const heading = section.split('\n')[0];
    if (next.includes(heading)) continue;
    next = `${next}\n\n${section}`.trim();
    if (countCharsNoSpace(next) >= GUIDE_MIN_CHARS) break;
  }
  if (countCharsNoSpace(next) < GUIDE_MIN_CHARS) {
    next = expandExistingFaq(next, params.industry);
  }
  return next;
}

export function ensureGuideMinChars(params: {
  text: string;
  valueProposition?: string | null;
  industry?: string | null;
  targetUrl?: string | null;
}): string {
  let body = normalizeGuideMarkdown(stripGuideFillers(stripPlaceholderUrls(params.text || '').trim()));
  if (countCharsNoSpace(body) >= GUIDE_MIN_CHARS && detectGuideStructure(body).length === 0) {
    return normalizeGuideMarkdown(body);
  }

  const missing = detectGuideStructure(body);
  if (missing.length) {
    const sections = guidePadSections(params);
    const needed = sections.filter((section) => {
      const heading = section.split('\n')[0];
      if (heading.includes('체크')) return missing.some((item) => item.includes('증상') || item.includes('체크'));
      if (heading.includes('진행')) return missing.some((item) => item.includes('절차'));
      if (heading.includes('방문 전')) return missing.some((item) => item.includes('방문 전'));
      if (heading.includes('자주 묻는')) return missing.some((item) => item.includes('FAQ'));
      return false;
    });
    if (needed.length) {
      body = `${body}\n\n${needed.join('\n\n')}`.trim();
    }
    if (missing.includes('FAQ 3개') && !needed.some((section) => section.startsWith('## 자주 묻는'))) {
      const faq = guidePadSections(params).find((section) => section.startsWith('## 자주 묻는'));
      if (faq && (body.match(/^Q[\d.]*\s*[.:：]/gm) || []).length < 3) {
        body = `${body}\n\n${faq}`.trim();
      }
    }
  }

  if (countCharsNoSpace(body) < GUIDE_MIN_CHARS) {
    body = expandGuideLength(body, params);
  }

  const publicUrl = resolvePublicUrl(params.targetUrl);
  body = stripPlaceholderUrls(body);
  if (publicUrl) body = ensureOfficialLink(body, publicUrl, 'guide');
  return normalizeGuideMarkdown(body);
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
  if (body.includes('자가 진단') || body.includes('자가진단')) {
    return true;
  }
  return false;
}

export function detectGuideStructure(text: string): string[] {
  const body = text || '';
  const missing: string[] = [];
  if (!/##\s*.*(증상|고민|체크)/.test(body)) missing.push('증상/고민 체크 H2');
  if (!/##\s*.*(절차|진행)/.test(body)) missing.push('진행 절차 H2');
  if (!/##\s*.*(방문 전|확인사항)/.test(body)) missing.push('방문 전 확인사항 H2');
  if (!/##\s*.*(자주 묻는|FAQ)/.test(body)) missing.push('FAQ H2');
  const questions = body.match(/^Q[\d.]*\s*[.:：]/gm) || [];
  if (questions.length < 3) missing.push('FAQ 3개');
  return missing;
}

export function formatBlogBlocks(text: string, targetUrl?: string | null): string {
  const url = resolvePublicUrl(targetUrl);
  let body = (text || '').replace(/\r/g, '').trim();
  if (!body) return body;

  const existingLines = body.split('\n').map((line) => line.trim()).filter(Boolean);
  if (existingLines.length >= 3) return existingLines.join('\n');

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
  const url = resolvePublicUrl(targetUrl);
  const body = stripPlaceholderUrls(text || '').trim();
  if (!url) return body;
  if (body.includes(url)) return body;
  if (mode === 'naver') return `${body}\n\n${url}`.trim();
  return `${body}\n\n[공식 안내](${url})`.trim();
}

export function detectMissingOfficialLink(text: string, targetUrl?: string | null): boolean {
  const url = resolvePublicUrl(targetUrl);
  if (!url) return false;
  return !(text || '').includes(url);
}

export function inspectBlogBodies(params: {
  seoContent?: string | null;
  naverContent?: string | null;
  cafeContent?: string | null;
  targetUrl?: string | null;
  sponsored?: boolean;
  industry?: string | null;
  valueProposition?: string | null;
}): BlogStyleReport {
  const sponsored = params.sponsored === true;
  const family = resolveIndustryFamily(params.industry);
  const sensitiveFamily = family === 'clinic' || family === 'law' || family === 'estate';
  const fields: Array<{ field: 'seo_content' | 'naver_content' | 'naver_cafe_content'; text: string }> = [
    { field: 'seo_content', text: normalizeGuideMarkdown(params.seoContent || '') },
    { field: 'naver_content', text: params.naverContent || '' },
    { field: 'naver_cafe_content', text: params.cafeContent || '' },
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
    if (item.field !== 'naver_cafe_content' && detectQuestionOpener(item.text)) reasons.push('질문형 도입');
    if (item.field === 'seo_content') {
      const chars = countCharsNoSpace(item.text);
      if (chars < GUIDE_MIN_CHARS) reasons.push(`가이드 분량 부족(${chars}자)`);
      const missing = detectGuideStructure(item.text);
      if (missing.length) reasons.push(`가이드 구조 누락: ${missing.join(', ')}`);
    }
    if (item.field === 'naver_content') {
      const chars = countCharsNoSpace(item.text);
      if (chars < BLOG_MIN_CHARS) reasons.push(`블로그 분량 부족(${chars}자)`);
    }
    if (item.field === 'naver_cafe_content') {
      const chars = countCharsNoSpace(item.text);
      if (chars < CAFE_MIN_CHARS) reasons.push(`카페 분량 부족(${chars}자)`);
      if (chars > CAFE_MAX_CHARS + 80) reasons.push(`카페 분량 초과(${chars}자)`);
      if (item.text && item.text.replace(/\s+/g, '') === (params.naverContent || '').replace(/\s+/g, '')) {
        reasons.push('카페 원고가 블로그와 동일');
      }
    }
    if (textHasPlaceholderUrl(item.text)) reasons.push('플레이스홀더 URL');
    if (family === 'clinic' && /거실|소파|골반 자가진단|퇴근 후 아늑/.test(item.text)) {
      reasons.push('의료 업종과 무관한 거실·자가진단 카피');
    }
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
아래 가이드/블로그/카페 원고를 각 채널 구조와 분량에 맞게 한 번만 다시 쓰십시오. 새 사실을 만들지 마십시오.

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

이전 naver_cafe_content는 블로그와 다른 400~800자 커뮤니티 글로 다시 쓰십시오.

JSON만 반환하십시오.
{"seo_content":"...","naver_content":"...","naver_cafe_title":"...","naver_cafe_content":"..."}
대가성 플래그가 true가 아니면 대가성 고지 문구를 넣지 마십시오.
허위 1인칭 후기와 확정 효능·가격·수익 표현을 넣지 마십시오.
`;
}

function reasonIsLength(reason: string): boolean {
  return /분량/.test(reason);
}

export function blogStyleWarning(report: BlogStyleReport): string {
  const lengthIssues = report.issues
    .map((issue) => ({
      field: issue.field,
      reasons: issue.reasons.filter(reasonIsLength),
    }))
    .filter((issue) => issue.reasons.length > 0);
  const styleIssues = report.issues
    .map((issue) => ({
      field: issue.field,
      reasons: issue.reasons.filter((reason) => !reasonIsLength(reason)),
    }))
    .filter((issue) => issue.reasons.length > 0);

  const parts: string[] = [];
  if (lengthIssues.length) {
    parts.push(
      `${BLOG_LENGTH_WARNING_MARK} 재작성 후에도 원고 분량이 기준에 미달합니다.\n${lengthIssues
        .map((issue) => `- ${issue.field}: ${issue.reasons.join(' / ')}`)
        .join('\n')}`
    );
  }
  if (styleIssues.length) {
    parts.push(
      `${BLOG_STYLE_WARNING_MARK} 재작성 후에도 문체 검사가 남았습니다.\n${styleIssues
        .map((issue) => `- ${issue.field}: ${issue.reasons.join(' / ')}`)
        .join('\n')}`
    );
  }
  return parts.join('\n') || `${BLOG_STYLE_WARNING_MARK} 재작성 후에도 문체 검사가 남았습니다.\n${formatBlogStyleReport(report)}`;
}

const CHANNEL_LABELS: Record<BlogStyleIssue['field'], string> = {
  seo_content: 'SEO 가이드',
  naver_content: '네이버 블로그',
  naver_cafe_content: '네이버 카페',
};

export function buildRevisionBrief(params: {
  score?: number;
  report: BlogStyleReport;
  criticNotes?: string | null;
}): string {
  const channels = [...new Set(params.report.issues.map((issue) => CHANNEL_LABELS[issue.field]))];
  const lengthLines = params.report.issues.flatMap((issue) =>
    issue.reasons
      .filter(reasonIsLength)
      .map((reason) => `- ${CHANNEL_LABELS[issue.field]}: ${reason}`)
  );
  const violationLines = params.report.issues.flatMap((issue) =>
    issue.reasons
      .filter((reason) => !reasonIsLength(reason))
      .map((reason) => `- ${CHANNEL_LABELS[issue.field]}: ${reason}`)
  );
  const criticLines = (params.criticNotes || '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /부족|위반|금지|감점|누락|동일|단정|과장|완치|질문형|종결어미|구조|1,000|1,200|400/.test(line))
    .filter((line) => !/플레이스홀더 링크|1200자 이상 H2/.test(line))
    .slice(0, 6);

  const lines = [
    '직전 검수에서 고칠 항목만 반영하십시오. 새 사실을 만들지 마십시오.',
    params.score != null ? `직전 점수: ${params.score}점` : '',
    channels.length ? `미달 채널: ${channels.join(', ')}` : '',
    lengthLines.length ? `부족 글자 수:\n${lengthLines.join('\n')}` : '',
    violationLines.length ? `위반 항목:\n${violationLines.join('\n')}` : '',
    criticLines.length ? `추가 위반:\n${criticLines.map((line) => (line.startsWith('-') ? line : `- ${line}`)).join('\n')}` : '',
  ].filter(Boolean);

  return lines.join('\n');
}

export interface ChannelCharCounts {
  guide_chars: number;
  blog_chars: number;
  cafe_chars: number;
}

export function measureChannelChars(params: {
  seoContent?: string | null;
  naverContent?: string | null;
  cafeContent?: string | null;
}): ChannelCharCounts {
  return {
    guide_chars: countCharsNoSpace(params.seoContent || ''),
    blog_chars: countCharsNoSpace(params.naverContent || ''),
    cafe_chars: countCharsNoSpace(params.cafeContent || ''),
  };
}

export function collectFailReasons(report: BlogStyleReport): string[] {
  return report.issues.flatMap((issue) =>
    issue.reasons.map((reason) => `${issue.field}: ${reason}`)
  );
}

export function formatChannelMeasureLog(
  counts: ChannelCharCounts,
  report: BlogStyleReport
): string {
  const fail_reasons = collectFailReasons(report);
  return `[실측] guide_chars=${counts.guide_chars} blog_chars=${counts.blog_chars} cafe_chars=${counts.cafe_chars}\n[감점] fail_reasons=${fail_reasons.join(' | ') || '없음'}`;
}

function blogPadParagraphs(industry?: string | null): string[] {
  const visitWord = resolveIndustryFamily(industry) === 'clinic' ? '내원' : '방문';
  return [
    `${visitWord} 전에는 안내된 위치와 운영 시간, 문의 방법을 먼저 확인하면 이동이 수월합니다. 프로필에 없는 가격이나 효과는 미리 단정하지 않고, 확인된 안내만 기준으로 보면 됩니다. 처음 ${visitWord}이라면 현재 궁금한 점과 ${visitWord} 목적을 한두 문장으로 적어 두면 상담 순서가 분명해집니다.`,
    `운영 요일이 달라질 수 있으니 출발 전에 당일 운영 여부만 다시 확인하면 됩니다. 위치와 접근 방법은 당일보다 미리 맞춰 두는 편이 안전합니다. 안내 페이지에 나온 주소와 문의 수단이 서로 같은지도 ${visitWord} 전에 맞춰 보면 됩니다.`,
    `상담에서는 현재 상태와 궁금한 점을 짧게 말하는 순서가 기본입니다. 확인되지 않은 후기나 기간은 단정하지 않고, 공식 안내에 나온 항목만 준비하면 됩니다. 안내에 없는 결과는 현장에서 다시 확인하면 됩니다.`,
    `문의가 필요하면 안내된 방법으로 운영 시간 안에 확인하면 됩니다. ${visitWord} 당일에는 안내된 위치 기준으로 이동 방법을 정해 두고, 운영 시간을 바로 열 수 있게 두면 됩니다. 안내에 없는 혜택은 새로 적지 않습니다.`,
    `${visitWord} 준비물로는 본인 확인이 가능한 준비물과, 현재 궁금한 점을 적은 짧은 메모면 충분합니다. 복용 중인 내용이 있다면 상담 때 말할 수 있게 정리해 두면 설명이 수월합니다.`,
    `처음 가는 동선이 낯설다면 안내된 위치 기준으로 이동 방법을 미리 정해 두면 됩니다. 문의가 필요한 내용은 ${visitWord} 당일보다 안내된 시간에 먼저 확인하는 편이 안전합니다.`,
    `확인되지 않은 정보는 단정하지 말고, 공식 안내에 적힌 항목만 기준으로 준비하면 됩니다. ${visitWord} 전에 확인할 항목을 체크해 두면 현장에서 빠뜨리는 질문이 줄어듭니다.`,
    `상담 전에는 현재 궁금한 점과 ${visitWord} 목적을 한두 문장으로 정리해 두면 됩니다. 운영 시간이 요일마다 다를 수 있으니 출발 전에 한 번 더 확인하면 이동과 문의가 수월합니다.`,
    `안내된 위치와 실제 이동 경로가 다를 수 있으니, ${visitWord} 전에 위치와 접근 방법을 공식 안내 기준으로 다시 맞춰 보면 됩니다. 확인된 절차만 따르면 처음 ${visitWord}도 순서를 잡기 쉽습니다.`,
    `${visitWord} 목적을 짧게 메모해 두면 상담에서 같은 질문을 반복하지 않아도 됩니다. 안내에 없는 가격, 후기, 기간은 본문에 새로 만들지 않고 확인된 항목만 남깁니다.`,
    `운영 시간 안에 문의할 수 있는지를 먼저 보면 일정 조율이 수월합니다. 주소, 운영 요일, 예약·문의 방법만 기준으로 준비하면 현장에서 확인할 내용이 분명해집니다.`,
    `처음 ${visitWord}하는 경우에는 이동 시간과 문의 가능 시간을 함께 적어 두는 편이 좋습니다. 안내와 다른 내용은 현장에서 다시 확인하고, 확인된 정보만 기준으로 움직이면 됩니다.`,
    `${visitWord} 전에 궁금한 점을 두세 가지로 줄여 두면 상담에서 확인할 내용이 분명해집니다. 공식 안내에 나온 위치와 운영 시간만 먼저 맞춰 보고 출발하면 됩니다.`,
    `안내된 문의 방법으로 운영 시간 안에 확인하면 일정 조율이 수월합니다. 프로필에 없는 야간 운영이나 주차 정보는 단정하지 말고, 안내된 항목만 기준으로 보면 됩니다.`,
  ];
}

function cafePadParagraphs(industry?: string | null): string[] {
  const visitWord = resolveIndustryFamily(industry) === 'clinic' ? '내원' : '방문';
  return [
    `이 근처에서 처음 알아볼 때는 운영 시간과 위치부터 보면 됩니다. 안내와 다른 내용은 문의로 확인하고, 확인되지 않은 이야기는 그대로 받아들이지 않는 편이 좋습니다.`,
    `${visitWord} 전에 궁금한 점을 두세 가지로 줄여 두면 현장에서 설명이 수월합니다. 공식 안내에 없는 가격이나 효과는 여기서 단정하지 않습니다.`,
    `처음인 분들은 예약 가능 여부와 문의 방법만 먼저 맞춰 보면 됩니다. 블로그에 적은 안내와 겹치지 않게, 커뮤니티에서는 확인 순서만 짧게 공유합니다.`,
    `출발 전에 당일 운영 여부만 다시 보면 헛걸음을 줄일 수 있습니다. 위치와 문의 방법이 안내와 같은지만 맞춰 보고 움직이면 됩니다.`,
    `궁금한 점은 공식 안내에 나온 방법으로 먼저 물어보면 됩니다. 확인되지 않은 후기나 기간은 여기서 단정하지 않고, 현장에서 다시 확인하면 됩니다.`,
    `처음 가는 길이 낯설면 안내된 위치만 기준으로 이동하면 됩니다. 운영 요일이 다를 수 있으니 출발 전에 한 번 더 확인하는 편이 안전합니다.`,
    `커뮤니티에서는 확인 순서만 짧게 남깁니다. 주소와 문의 방법이 서로 같은지 맞춰 보고, 안내에 없는 혜택은 여기서 새로 적지 않습니다.`,
  ];
}

export function ensureBlogMinChars(params: {
  text: string;
  industry?: string | null;
}): string {
  let body = (params.text || '').trim();
  if (countCharsNoSpace(body) >= BLOG_MIN_CHARS) return body;
  const paragraphs = blogPadParagraphs(params.industry);
  for (const paragraph of paragraphs) {
    if (body.includes(paragraph)) continue;
    body = `${body}\n${paragraph}`.trim();
    if (countCharsNoSpace(body) >= BLOG_MIN_CHARS) break;
  }
  return body;
}

export function ensureCafeMinChars(params: {
  text: string;
  blogText?: string | null;
  industry?: string | null;
}): string {
  let body = (params.text || '').trim();
  const blogCompact = (params.blogText || '').replace(/\s+/g, '');
  if (blogCompact && body.replace(/\s+/g, '') === blogCompact) {
    body = '';
  }
  if (countCharsNoSpace(body) >= CAFE_MIN_CHARS && countCharsNoSpace(body) <= CAFE_MAX_CHARS) {
    return body;
  }
  if (countCharsNoSpace(body) > CAFE_MAX_CHARS) {
    return body;
  }
  const paragraphs = cafePadParagraphs(params.industry);
  for (const paragraph of paragraphs) {
    if (body.includes(paragraph)) continue;
    const next = `${body}\n${paragraph}`.trim();
    if (countCharsNoSpace(next) > CAFE_MAX_CHARS) continue;
    body = next;
    if (countCharsNoSpace(body) >= CAFE_MIN_CHARS) break;
  }
  return body;
}

function rewriteQuestionOpener(text: string, industry?: string | null): string {
  if (!detectQuestionOpener(text)) return text;
  const visitWord = resolveIndustryFamily(industry) === 'clinic' ? '내원' : '방문';
  return `${visitWord} 전에는 위치와 운영 시간을 먼저 확인하면 됩니다.\n${text}`.trim();
}

export function repairFailedChannels(params: {
  seoContent?: string | null;
  naverContent?: string | null;
  cafeContent?: string | null;
  report: BlogStyleReport;
  targetUrl?: string | null;
  sponsored: boolean;
  valueProposition?: string | null;
  industry?: string | null;
}): {
  seo_content: string;
  naver_content: string;
  naver_cafe_content: string;
  repaired_fields: BlogStyleIssue['field'][];
} {
  const failed = new Set(params.report.issues.map((issue) => issue.field));
  const counts = measureChannelChars({
    seoContent: params.seoContent,
    naverContent: params.naverContent,
    cafeContent: params.cafeContent,
  });
  if (counts.guide_chars < GUIDE_MIN_CHARS) failed.add('seo_content');
  if (counts.blog_chars < BLOG_MIN_CHARS) failed.add('naver_content');
  if (counts.cafe_chars < CAFE_MIN_CHARS) failed.add('naver_cafe_content');

  let seo = params.seoContent || '';
  let blog = params.naverContent || '';
  let cafe = params.cafeContent || '';
  const repaired_fields: BlogStyleIssue['field'][] = [];

  if (failed.has('seo_content')) {
    seo = finalizeBlogBody({
      text: rewriteQuestionOpener(seo, params.industry),
      targetUrl: params.targetUrl,
      sponsored: params.sponsored,
      valueProposition: params.valueProposition,
      industry: params.industry,
      mode: 'guide',
    });
    seo = ensureGuideMinChars({
      text: seo,
      valueProposition: params.valueProposition,
      industry: params.industry,
      targetUrl: params.targetUrl,
    });
    repaired_fields.push('seo_content');
  }
  if (failed.has('naver_content')) {
    blog = finalizeBlogBody({
      text: rewriteQuestionOpener(blog, params.industry),
      targetUrl: params.targetUrl,
      sponsored: params.sponsored,
      valueProposition: params.valueProposition,
      industry: params.industry,
      mode: 'naver',
    });
    blog = ensureBlogMinChars({ text: blog, industry: params.industry });
    repaired_fields.push('naver_content');
  }
  if (failed.has('naver_cafe_content')) {
    cafe = finalizeBlogBody({
      text: cafe,
      targetUrl: params.targetUrl,
      sponsored: params.sponsored,
      valueProposition: params.valueProposition,
      industry: params.industry,
      mode: 'cafe',
    });
    cafe = ensureCafeMinChars({ text: cafe, blogText: blog, industry: params.industry });
    repaired_fields.push('naver_cafe_content');
  }

  return {
    seo_content: seo,
    naver_content: blog,
    naver_cafe_content: cafe,
    repaired_fields,
  };
}

export function summarizeCriticFail(
  feedback?: string | null,
  score?: number | null,
  counts?: { blog_chars?: number; cafe_chars?: number } | null
): string {
  const text = feedback || '';
  const reasons: string[] = [];
  if (/블로그 분량 부족/.test(text)) reasons.push('블로그 글자 수 부족');
  if (/카페 분량 부족/.test(text)) reasons.push('카페 글자 수 부족');
  if (/가이드 분량 부족/.test(text)) reasons.push('가이드 글자 수 부족');
  if (/가이드 구조/.test(text)) reasons.push('가이드 구조 누락');
  if (/카페 원고가 블로그와 동일/.test(text)) reasons.push('채널 원고 중복');
  if (
    /금지 표현|질문형 도입|종결어미|플레이스홀더|공식 링크|허위|대가성|본문 중간 CTA/.test(text) ||
    (/\[문체 경고\]/.test(text) && !/분량 부족/.test(text))
  ) {
    reasons.push('문체 경고');
  }
  if (reasons.length === 0) reasons.push('검수 기준 미달');
  const unique = [...new Set(reasons)];
  const measured =
    counts && (counts.blog_chars != null || counts.cafe_chars != null)
      ? `블로그 ${counts.blog_chars ?? 0}자 / 카페 ${counts.cafe_chars ?? 0}자`
      : '';
  const parts = [`미달 · ${unique.join(' / ')}`];
  if (measured) parts.push(measured);
  if (score != null) parts.push(`${score}점`);
  return parts.join(' · ');
}
