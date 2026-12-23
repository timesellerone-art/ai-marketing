/** TTS 캐시 무효화용 발음 맵 버전. 맵을 바꾸면 함께 올립니다. */
export const TTS_PRONUNCIATION_VERSION = 'pron-v4';

/** 숏폼 TTS 속도. 자연스러운 1.0x로 고정합니다. */
export const TTS_SPEECH_SPEED = 1.0;

/** 자막 원문은 유지하고, TTS 입력만 발음이 흔들리는 지명·고유명사를 보정합니다. */
const PLACE_PRONUNCIATION: Array<[string, string]> = (
  [
    ['바른걸음재활의학과', '바른 걸음 재활 의학과'],
    ['바른걸음', '바른 걸음'],
    ['재활의학과', '재활 의학과'],
    ['배방역', '배방 역'],
    ['배방읍', '배방 읍'],
    ['아산시', '아산 시'],
    ['아산점', '아산 점'],
    ['퇴근 후', '퇴근 후에,'],
    ['퇴근후', '퇴근 후에,'],
  ] as Array<[string, string]>
).sort((a, b) => b[0].length - a[0].length);

/** 자막에는 영문 약자를 유지하고, TTS 입력만 한국어 발음으로 바꿉니다. */
const ACRONYM_KO: Record<string, string> = {
  HUG: '허그',
  HF: '에이치에프',
  LTV: '엘티브이',
  DSR: '디에스알',
  DTI: '디티아이',
  RTI: '알티아이',
  LH: '엘에이치',
  SGI: '에스지아이',
  KB: '케이비',
  NFT: '엔에프티',
  API: '에이피아이',
  CTA: '씨티에이',
  SEO: '에스이오',
  SNS: '에스엔에스',
  AI: '에이아이',
};

const LETTER_KO: Record<string, string> = {
  A: '에이',
  B: '비',
  C: '씨',
  D: '디',
  E: '이',
  F: '에프',
  G: '지',
  H: '에이치',
  I: '아이',
  J: '제이',
  K: '케이',
  L: '엘',
  M: '엠',
  N: '엔',
  O: '오',
  P: '피',
  Q: '큐',
  R: '알',
  S: '에스',
  T: '티',
  U: '유',
  V: '브이',
  W: '더블유',
  X: '엑스',
  Y: '와이',
  Z: '제트',
};

function spellKoreanAcronym(token: string): string {
  return token
    .split('')
    .map((ch) => LETTER_KO[ch] || ch)
    .join('');
}

export function toSubtitleDisplayText(text: string): string {
  return text || '';
}

export function toTtsSpeechText(text: string): string {
  if (!text) return text;
  let next = text;
  for (const [from, to] of PLACE_PRONUNCIATION) {
    next = next.split(from).join(to);
  }
  return next.replace(/\b[A-Z]{2,6}\b/g, (token) => ACRONYM_KO[token] || spellKoreanAcronym(token));
}

/** TTS 호출 직전에 발음 맵을 한 번 더 강제 적용합니다. */
export function forceTtsPronunciation(text: string): string {
  return toTtsSpeechText(text || '');
}
