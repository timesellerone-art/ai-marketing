export type VoicePersonaId =
  | 'female_20s_bright'
  | 'female_20s_trendy'
  | 'female_30s_pro'
  | 'female_40s_warm'
  | 'male_20s_clean'
  | 'male_20s_friendly'
  | 'male_30s_expert'
  | 'male_40s_deep';

export const DEFAULT_VOICE_PERSONA: VoicePersonaId = 'female_30s_pro';

/** 캐릭터 분리가 반영된 미리듣기 캐시 버전 — 구 파일과 섞이지 않게 함 */
export const VOICE_PREVIEW_CACHE_VERSION = 'v2';

export const VOICE_PREVIEW_TEXT = '안녕하세요, 고객님의 비즈니스를 돋보이게 만드는 AI 성우입니다.';

/** tts-1 호환 보이스: alloy, echo, fable, onyx, nova, shimmer */
export const VOICE_PERSONAS: {
  id: VoicePersonaId;
  label: string;
  desc: string;
  voice: string;
  tts1Voice: string;
  speed: number;
  instructions: string;
  previewText: string;
}[] = [
  {
    id: 'female_20s_bright',
    label: '👩 서연 · 20대 밝은 톤',
    desc: '카페·맛집·뷰티 추천',
    voice: 'nova',
    tts1Voice: 'nova',
    speed: 1.12,
    instructions:
      '에너지 넘치고 통통 튀는 20대 초반 쇼호스트/유튜버 톤. 높은 음역대, 환하게 웃는 표정이 들릴 만큼 경쾌하게 말하세요. 실제 한국인 크리에이터가 친구에게 추천하듯 자연스러운 숨소리와 억양, 부드러운 연음을 살려 매끄럽게 말하세요.',
    previewText: '안녕하세요! 오늘 진짜 꿀팁만 쏙쏙 뽑아서 빠르게 알려드릴게요!',
  },
  {
    id: 'female_20s_trendy',
    label: '👩‍🎤 지민 · 20대 트렌디',
    desc: '핫플·이벤트·쇼츠 훅 추천',
    voice: 'shimmer',
    tts1Voice: 'shimmer',
    speed: 1.12,
    instructions:
      '세련되고 쿨한 MZ 인플루언서 톤. 가볍고 리듬감 있으며 톡톡 쏘는 트렌디한 억양으로 말하세요. 실제 한국인 크리에이터가 친구에게 추천하듯 자연스러운 숨소리와 억양, 부드러운 연음을 살려 매끄럽게 말하세요.',
    previewText: '이거 진짜 요즘 핫한 포인트만 짧게 짚어볼게요. 스킵하면 아쉽거든요?',
  },
  {
    id: 'female_30s_pro',
    label: '👩‍💼 하은 · 30대 아나운서',
    desc: '부동산·병원·학원 추천',
    voice: 'coral',
    tts1Voice: 'nova',
    speed: 1.1,
    instructions:
      '뉴스 앵커처럼 또박또박하고 군더더기 없는 30대 프로 아나운서 톤. 정확하고 깔끔한 딕션, 안정적이고 지적인 호흡으로 말하세요. 실제 한국인 크리에이터가 친구에게 추천하듯 자연스러운 숨소리와 억양, 부드러운 연음을 살려 매끄럽게 말하세요.',
    previewText: '핵심만 정확하게 전달드리겠습니다. 오늘 확인하실 포인트는 세 가지입니다.',
  },
  {
    id: 'female_40s_warm',
    label: '👩‍🏫 수진 · 40대 여성 앵커',
    desc: '교육·건강·상담 추천',
    voice: 'coral',
    tts1Voice: 'nova',
    speed: 1.11,
    instructions:
      '오후 9시 메인 뉴스를 진행하는 베테랑 여성 아나운서 톤. 감정 기복 없이 깔끔하고 단호하며, 자음과 모음을 매우 정확하고 또렷하게 끊어 읽으세요. 경쾌하고 지적인 템포로 문장 끝을 명확하게 맺으세요. 실제 한국인 크리에이터가 친구에게 추천하듯 자연스러운 숨소리와 억양, 부드러운 연음을 살려 매끄럽게 말하세요.',
    previewText: '괜찮아요, 천천히 가셔도 됩니다. 지금 이 한 가지만 마음에 담아 두세요.',
  },
  {
    id: 'male_20s_clean',
    label: '👨 도윤 · 20대 깔끔한 청년',
    desc: 'IT·정보·리뷰 추천',
    voice: 'verse',
    tts1Voice: 'echo',
    speed: 1.12,
    instructions:
      '맑고 산뜻한 20대 남성 테크 리뷰어 톤. 경쾌하고 밝은 에너지, 군더더기 없이 시원시원하게 말하세요. 실제 한국인 크리에이터가 친구에게 추천하듯 자연스러운 숨소리와 억양, 부드러운 연음을 살려 매끄럽게 말하세요.',
    previewText: '자, 스펙은 이쪽입니다. 복잡한 건 건너뛰고 바로 결론부터 갈게요.',
  },
  {
    id: 'male_20s_friendly',
    label: '🧑 민재 · 20대 친근한 친구',
    desc: '생활 꿀팁·로컬 매장 추천',
    voice: 'fable',
    tts1Voice: 'fable',
    speed: 1.1,
    instructions:
      '친한 형/오빠처럼 장난기 있고 호감 가는 20대 수다 톤. 감탄사를 살려 생동감 있고 편하게 말하세요. 실제 한국인 크리에이터가 친구에게 추천하듯 자연스러운 숨소리와 억양, 부드러운 연음을 살려 매끄럽게 말하세요.',
    previewText: '야, 이거 진짜 대박인데? 친구한테 바로 공유하고 싶은 이야기예요.',
  },
  {
    id: 'male_30s_expert',
    label: '👨‍💼 지훈 · 30대 신뢰감 전문가',
    desc: '변호사·세무·컨설팅 추천',
    voice: 'echo',
    tts1Voice: 'echo',
    speed: 1.1,
    instructions:
      '명쾌하고 설득력 있는 30대 전략 컨설턴트/변호사 톤. 단호하고 힘 있는 발성, 핵심 단어에 확실한 강세를 주어 말하세요. 실제 한국인 크리에이터가 친구에게 추천하듯 자연스러운 숨소리와 억양, 부드러운 연음을 살려 매끄럽게 말하세요.',
    previewText: '판단 기준은 명확합니다. 리스크를 먼저 걷어내고, 그다음 실행하면 됩니다.',
  },
  {
    id: 'male_40s_deep',
    label: '🧔 현우 · 40대 남성 앵커',
    desc: '인테리어·금융·프리미엄 추천',
    voice: 'ash',
    tts1Voice: 'echo',
    speed: 1.12,
    instructions:
      '경제·시사 뉴스를 진행하는 40대 남성 메인 앵커 톤. 울림이나 여운 없이 깔끔하고 직선적인 발성, 단호하고 빠른 판단력이 느껴지는 정확하고 힘 있는 딕션으로 읽으세요. 실제 한국인 크리에이터가 친구에게 추천하듯 자연스러운 숨소리와 억양, 부드러운 연음을 살려 매끄럽게 말하세요.',
    previewText: '본질을 꿰뚫는 단 하나의 기준. 지금부터 차분히 짚어드립니다.',
  },
];

export function resolveVoicePersona(id?: string | null) {
  return VOICE_PERSONAS.find((p) => p.id === id) || VOICE_PERSONAS.find((p) => p.id === DEFAULT_VOICE_PERSONA)!;
}

export function previewTextForPersona(id?: string | null): string {
  return resolveVoicePersona(id).previewText || VOICE_PREVIEW_TEXT;
}

export function supportsTtsInstructions(model: string): boolean {
  return /gpt-4o.*tts/i.test(model) || /gpt-4o-mini-tts/i.test(model);
}

export function voiceForModel(persona: ReturnType<typeof resolveVoicePersona>, model: string): string {
  return supportsTtsInstructions(model) ? persona.voice : persona.tts1Voice;
}

/** 정적 미리듣기 경로 (추가 비용 0원) */
export function voicePreviewStaticUrl(personaId: VoicePersonaId): string {
  return `/voices/${VOICE_PREVIEW_CACHE_VERSION}/${personaId}.mp3`;
}
