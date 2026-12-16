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

export const VOICE_PREVIEW_TEXT = '안녕하세요, 고객님의 비즈니스를 돋보이게 만드는 AI 성우입니다.';

/** tts-1 호환 보이스: alloy, echo, fable, onyx, nova, shimmer */
export const VOICE_PERSONAS: {
  id: VoicePersonaId;
  label: string;
  desc: string;
  voice: string;
  tts1Voice: string;
  instructions: string;
}[] = [
  {
    id: 'female_20s_bright',
    label: '👩 20대 여성 · 밝고 경쾌한 톤',
    desc: '카페·맛집·뷰티 추천',
    voice: 'shimmer',
    tts1Voice: 'shimmer',
    instructions: '밝고 활기찬 20대 한국 여성 쇼호스트 톤',
  },
  {
    id: 'female_20s_trendy',
    label: '👩‍🎤 20대 여성 · 통통 튀는 트렌디 톤',
    desc: '핫플·이벤트·쇼츠 훅 추천',
    voice: 'coral',
    tts1Voice: 'shimmer',
    instructions: '경쾌하고 트렌디한 20대 한국 여성 크리에이터 톤',
  },
  {
    id: 'female_30s_pro',
    label: '👩‍💼 30대 여성 · 차분한 아나운서 톤',
    desc: '부동산·병원·학원 추천',
    voice: 'nova',
    tts1Voice: 'nova',
    instructions: '차분하고 신뢰감 있는 30대 한국 여성 아나운서 톤',
  },
  {
    id: 'female_40s_warm',
    label: '👩‍🏫 40대 여성 · 따뜻하고 설득력 있는 톤',
    desc: '교육·건강·상담 추천',
    voice: 'sage',
    tts1Voice: 'nova',
    instructions: '따뜻하고 설득력 있는 40대 한국 여성 전문가 톤',
  },
  {
    id: 'male_20s_clean',
    label: '👨 20대 남성 · 깔끔하고 담백한 톤',
    desc: 'IT·정보·리뷰 추천',
    voice: 'echo',
    tts1Voice: 'echo',
    instructions: '군더더기 없이 깔끔하고 담백한 20대 한국 남성 내레이터 톤',
  },
  {
    id: 'male_20s_friendly',
    label: '🧑 20대 남성 · 부드럽고 친근한 톤',
    desc: '생활 꿀팁·로컬 매장 추천',
    voice: 'ash',
    tts1Voice: 'echo',
    instructions: '부드럽고 친근하게 설명하는 20대 한국 남성 톤',
  },
  {
    id: 'male_30s_expert',
    label: '👨‍💼 30대 남성 · 중저음 전문가 톤',
    desc: '변호사·세무·컨설팅 추천',
    voice: 'onyx',
    tts1Voice: 'onyx',
    instructions: '중저음의 진중하고 무게감 있는 30대 한국 남성 전문가 톤',
  },
  {
    id: 'male_40s_deep',
    label: '🧔 40대 남성 · 중후하고 묵직한 톤',
    desc: '인테리어·금융·프리미엄 추천',
    voice: 'ballad',
    tts1Voice: 'onyx',
    instructions: '중후하고 깊이 있는 40대 한국 남성 다큐 내레이터 톤',
  },
];

export function resolveVoicePersona(id?: string | null) {
  return VOICE_PERSONAS.find((p) => p.id === id) || VOICE_PERSONAS.find((p) => p.id === DEFAULT_VOICE_PERSONA)!;
}

export function supportsTtsInstructions(model: string): boolean {
  return /gpt-4o.*tts/i.test(model) || /gpt-4o-mini-tts/i.test(model);
}

export function voiceForModel(persona: ReturnType<typeof resolveVoicePersona>, model: string): string {
  return supportsTtsInstructions(model) ? persona.voice : persona.tts1Voice;
}

/** 정적 미리듣기 경로 (추가 비용 0원) */
export function voicePreviewStaticUrl(personaId: VoicePersonaId): string {
  return `/voices/${personaId}.mp3`;
}
