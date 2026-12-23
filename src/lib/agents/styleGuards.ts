import type { PhotoVisionAnalysis } from '../media/photoVision';

/** 글·카드뉴스·숏폼에 공통 적용하는 AI 문체 금지어 */
export const COMMON_STYLE_BANS = [
  '해줍니다',
  '해 줍니다',
  '해주었습니다',
  '해 주었습니다',
  '주었습니다',
  '해줬습니다',
  '랍니다',
  '되었답니다',
  '공유해 드립니다',
  '공유해드립니다',
  '자아내기에 충분',
  '어떨까요',
  '어떠세요',
  '힐링 요소',
  '매력 포인트',
  '알아보겠습니다',
  '살펴보겠습니다',
  '혁신적인',
  '획기적인',
  '마법 같은',
  '완벽한 솔루션',
];

const MEDICAL_SENSITIVE = [
  '완치',
  '부작용 없',
  '100% 치료',
  '효과 보장',
  '즉시 치료',
  '무조건 낫',
  '병원 안 가도',
  '통증 완전 제거',
  '시술 즉시 완쾌',
];

const LEGAL_SENSITIVE = [
  '승소 보장',
  '무조건 승소',
  '100% 승소',
  '무조건 이깁',
  '책임 면제 보장',
  '세금 무조건',
  '환급 보장',
];

const ESTATE_SENSITIVE = [
  '무조건 오른',
  '확정 수익',
  '원금 보장',
  '무조건 상승',
  '투자 보장',
  '확정 시세',
  '무조건 수익',
];

const FAKE_REVIEW_PATTERNS = [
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

const PRICE_SENSITIVE = [
  '최저가',
  '파격 할인',
  '반값',
  '무조건 할인',
  '오늘만 공짜',
];

export type IndustryFamily = 'cafe' | 'clinic' | 'law' | 'estate' | 'shop' | 'general';

export function resolveIndustryFamily(industry?: string | null): IndustryFamily {
  const raw = (industry || '').trim().toLowerCase();
  if (!raw) return 'general';
  if (['cafe', '카페', '음식', '맛집', '식당', '베이커리', '디저트', '레스토랑', '푸드'].some((n) => raw.includes(n))) {
    return 'cafe';
  }
  if (['clinic', '병원', '클리닉', '의원', '피부과', '치과', '한의원', '재활', '정형', '의학과', '물리치료', '도수', 'hospital', 'medical', 'physio'].some((n) => raw.includes(n))) {
    return 'clinic';
  }
  if (['law', 'legal', '법률', '변호사', '세무', '세무사', '회계', '법무', '법무사', '노무사'].some((n) => raw.includes(n))) {
    return 'law';
  }
  if (['realestate', 'estate', '부동산', '중개', '인테리어'].some((n) => raw.includes(n))) {
    return 'estate';
  }
  if (['shop', '쇼핑', '쇼핑몰', '커머스', '이커머스', '스토어', '온라인몰'].some((n) => raw.includes(n))) {
    return 'shop';
  }
  return 'general';
}

export function industrySensitivePhrases(industry?: string | null): string[] {
  const family = resolveIndustryFamily(industry);
  const phrases = [...PRICE_SENSITIVE];
  if (family === 'clinic') phrases.push(...MEDICAL_SENSITIVE);
  if (family === 'law') phrases.push(...LEGAL_SENSITIVE);
  if (family === 'estate') phrases.push(...ESTATE_SENSITIVE);
  if (family === 'shop' || family === 'cafe') phrases.push(...PRICE_SENSITIVE);
  if (family === 'general') {
    phrases.push(...MEDICAL_SENSITIVE, ...LEGAL_SENSITIVE, ...ESTATE_SENSITIVE);
  }
  return Array.from(new Set(phrases));
}

export function detectBannedPhrases(text: string, extraBans: string[] = []): string[] {
  const haystack = text || '';
  const hits: string[] = [];
  for (const phrase of [...COMMON_STYLE_BANS, ...extraBans]) {
    if (phrase && haystack.includes(phrase) && !hits.includes(phrase)) hits.push(phrase);
  }
  return hits;
}

export function detectSensitivePhrases(text: string, industry?: string | null, forbiddenWords: string[] = []): string[] {
  const haystack = (text || '').toLowerCase();
  const hits: string[] = [];
  for (const phrase of [...industrySensitivePhrases(industry), ...forbiddenWords]) {
    const needle = (phrase || '').trim();
    if (needle && haystack.includes(needle.toLowerCase()) && !hits.includes(needle)) hits.push(needle);
  }
  return hits;
}

function splitSentences(text: string): string[] {
  return (text || '')
    .replace(/\r/g, '')
    .split(/(?<=[.!?。]|다\.|요\.|죠\?|니다\.)\s+|\n+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length >= 4);
}

function endingKey(sentence: string): string {
  const clean = sentence.replace(/[\s"'”’)\]\}]+$/g, '').replace(/[.!?。]+$/g, '');
  if (clean.length <= 4) return clean;
  return clean.slice(-4);
}

/** 같은 종결어미가 2문장 연속이면 반복으로 봅니다. */
export function detectRepeatedEndings(text: string): string[] {
  const sentences = splitSentences(text);
  const repeats: string[] = [];
  for (let i = 1; i < sentences.length; i++) {
    const prev = endingKey(sentences[i - 1]);
    const curr = endingKey(sentences[i]);
    if (prev && curr && prev === curr) {
      repeats.push(`${sentences[i - 1]} / ${sentences[i]}`);
    }
  }
  return repeats;
}

const PRICE_RE = /(\d{1,3}(?:,\d{3})+|\d+)\s*(원|만원)/g;

export function detectUnconfirmedPrices(
  text: string,
  analysis: PhotoVisionAnalysis | null | undefined,
  profileText: string
): string[] {
  const allowed = `${profileText || ''}\n${(analysis?.pricesOrRates || []).join('\n')}`.replace(/\s+/g, '');
  const hits: string[] = [];
  const matches = (text || '').match(PRICE_RE) || [];
  for (const raw of matches) {
    const compact = raw.replace(/\s+/g, '');
    if (!allowed.includes(compact) && !hits.includes(raw)) hits.push(raw);
  }
  return hits;
}

export function detectFakeReviews(text: string, industry?: string | null): string[] {
  const family = resolveIndustryFamily(industry);
  if (family !== 'clinic' && family !== 'law' && family !== 'estate' && family !== 'general') {
    return [];
  }
  const haystack = text || '';
  return FAKE_REVIEW_PATTERNS.filter((phrase) => haystack.includes(phrase));
}

export function detectUncertainLeak(
  text: string,
  analysis: PhotoVisionAnalysis | null | undefined
): string[] {
  if (!analysis?.uncertain?.length) return [];
  const haystack = text || '';
  return analysis.uncertain.filter((item) => item && item.length >= 2 && haystack.includes(item));
}

export interface StyleGuardReport {
  bannedPhrases: string[];
  sensitivePhrases: string[];
  repeatedEndings: string[];
  unconfirmedPrices: string[];
  uncertainLeaks: string[];
  fakeReviews: string[];
  needsConfirmation: string[];
  failed: boolean;
}

export function inspectContentGuards(params: {
  text: string;
  industry?: string | null;
  forbiddenWords?: string[];
  photoAnalysis?: PhotoVisionAnalysis | null;
  profileText?: string;
}): StyleGuardReport {
  const bannedPhrases = detectBannedPhrases(params.text);
  const sensitivePhrases = detectSensitivePhrases(params.text, params.industry, params.forbiddenWords || []);
  const repeatedEndings = detectRepeatedEndings(params.text);
  const unconfirmedPrices = detectUnconfirmedPrices(
    params.text,
    params.photoAnalysis,
    params.profileText || ''
  );
  const uncertainLeaks = detectUncertainLeak(params.text, params.photoAnalysis);
  const fakeReviews = detectFakeReviews(params.text, params.industry);
  const needsConfirmation = Array.from(
    new Set([...(params.photoAnalysis?.uncertain || []), ...sensitivePhrases, ...unconfirmedPrices])
  );

  const failed =
    bannedPhrases.length > 0 ||
    repeatedEndings.length >= 2 ||
    uncertainLeaks.length > 0 ||
    unconfirmedPrices.length > 0 ||
    fakeReviews.length > 0 ||
    sensitivePhrases.length > 0;

  return {
    bannedPhrases,
    sensitivePhrases,
    repeatedEndings,
    unconfirmedPrices,
    uncertainLeaks,
    fakeReviews,
    needsConfirmation,
    failed,
  };
}

export function formatGuardReport(report: StyleGuardReport): string {
  const lines: string[] = [];
  if (report.bannedPhrases.length) lines.push(`- 공통 금지어: [${report.bannedPhrases.join(', ')}]`);
  if (report.repeatedEndings.length) lines.push(`- 종결어미 연속 반복: ${report.repeatedEndings.length}건`);
  if (report.sensitivePhrases.length) lines.push(`- 업종 민감/금칙어 확인 대상: [${report.sensitivePhrases.join(', ')}]`);
  if (report.unconfirmedPrices.length) lines.push(`- 사진·프로필에 없는 가격/할인: [${report.unconfirmedPrices.join(', ')}]`);
  if (report.uncertainLeaks.length) lines.push(`- 확인 보류(uncertain) 항목이 본문에 반영됨: [${report.uncertainLeaks.join(', ')}]`);
  if (report.fakeReviews.length) lines.push(`- 실제 경험이 아닌 1인칭 후기: [${report.fakeReviews.join(', ')}]`);
  if (report.needsConfirmation.length) lines.push(`- 확인 플래그: [${report.needsConfirmation.join(', ')}]`);
  return lines.length ? lines.join('\n') : '- 공통 가드 사전 검사 통과';
}

export const COMMON_STYLE_PROMPT_RULES = `
15. **전 채널 공통 문체 가드 (블로그·카드뉴스·숏폼 동일 적용)**:
   - seo_content, naver_content, naver_cafe_content, threads_body, card_slides(title/description), short_script(narration/subtitle/caption/hook_variants) 모두 같은 규칙을 따르십시오.
   - 본문·카드·가이드 어디에도 https://example.com 같은 더미 링크를 넣지 마십시오. 실제 URL이 없으면 링크 블록을 생략하십시오.
   - 금지 표현: "~해줍니다", "~해 줍니다", "~주었습니다", "~해주었습니다", "~랍니다", "~되었답니다", "공유해 드립니다", "자아내기에 충분", "~어떨까요?", "힐링 요소", "매력 포인트", "~하셨나요?", "~적 있으신가요?", "잘 아실 겁니다", "~좋아요.", "~입니다." 남발, 안내 방송 톤.
   - 병원·클리닉·부동산·법률·세무에서는 실제 경험이 아닌 1인칭 후기("저 역시", "받고 나니", "한결 가벼워지는")와 확정 효능·가격·수익 표현을 쓰지 마십시오.
   - 같은 종결어미를 2문장 연속으로 반복하지 마십시오.
   - 친구나 팔로워에게 말하듯 구어체("~죠?", "~거든요", "~해요")를 쓰고, 숨 쉬는 지점에 쉼표(,)를 넣으십시오.
   - 업종과 무관하게 사진·프로필에 없는 효능, 보장, 가격, 할인, 조건을 새로 만들지 마십시오.
`;
