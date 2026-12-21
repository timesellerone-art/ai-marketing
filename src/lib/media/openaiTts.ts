import {
  resolveVoicePersona,
  supportsTtsInstructions,
  voiceForModel,
  type VoicePersonaId,
} from './ttsVoices';

/** 숏폼 TTS: 한국인 크리에이터처럼 자연스럽게 말하도록 공통 지시 */
export const SHORTFORM_TTS_INSTRUCTION =
  '실제 한국인 크리에이터가 친구에게 추천하듯 자연스러운 숨소리와 억양, 부드러운 연음을 살려 매끄럽게 말하세요.';

const SHORTFORM_TTS_SPEED_MIN = 1.1;
const SHORTFORM_TTS_SPEED_MAX = 1.12;

function shortformTtsSpeed(personaSpeed: number): number {
  const n = Number.isFinite(personaSpeed) ? personaSpeed : 1.11;
  const clamped = Math.min(SHORTFORM_TTS_SPEED_MAX, Math.max(SHORTFORM_TTS_SPEED_MIN, n));
  return Math.round(clamped * 100) / 100;
}

function shortformTtsInstructions(personaInstructions: string): string {
  const base = (personaInstructions || '').trim();
  if (!base) return SHORTFORM_TTS_INSTRUCTION;
  if (base.includes(SHORTFORM_TTS_INSTRUCTION)) return base;
  return `${base} ${SHORTFORM_TTS_INSTRUCTION}`;
}

export async function synthesizeOpenAiSpeech(
  text: string,
  voicePersona?: string | null
): Promise<{ buffer: Buffer; personaId: VoicePersonaId }> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not configured');
  }

  const persona = resolveVoicePersona(voicePersona);
  const preferredModel = (process.env.OPENAI_TTS_MODEL || 'gpt-4o-mini-tts').trim();
  // gpt-4o-mini-tts 우선. 실패·미지원 시에만 tts-1. speed는 두 모델 모두 유지.
  const models = Array.from(new Set([preferredModel === 'tts-1' ? 'gpt-4o-mini-tts' : preferredModel, 'tts-1']));

  let lastError = 'Unknown TTS error';

  for (const model of models) {
    const voice = voiceForModel(persona, model);
    const speed = shortformTtsSpeed(persona.speed);
    const payload: Record<string, string | number> = {
      model,
      voice,
      input: text,
      response_format: 'mp3',
      speed,
    };
    if (supportsTtsInstructions(model)) {
      payload.instructions = shortformTtsInstructions(persona.instructions);
    }

    const response = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (response.ok) {
      const ab = await response.arrayBuffer();
      return { buffer: Buffer.from(ab), personaId: persona.id };
    }

    lastError = await response.text();
    console.warn(`[TTS] model=${model} voice=${voice} speed=${speed} failed:`, lastError);
  }

  throw new Error(`OpenAI Speech API returned error: ${lastError}`);
}
