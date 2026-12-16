import {
  resolveVoicePersona,
  supportsTtsInstructions,
  voiceForModel,
  type VoicePersonaId,
} from './ttsVoices';

export async function synthesizeOpenAiSpeech(
  text: string,
  voicePersona?: string | null
): Promise<{ buffer: Buffer; personaId: VoicePersonaId }> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not configured');
  }

  const persona = resolveVoicePersona(voicePersona);
  const preferredModel = process.env.OPENAI_TTS_MODEL || 'gpt-4o-mini-tts';
  const models = Array.from(new Set([preferredModel, 'gpt-4o-mini-tts', 'tts-1'].filter(Boolean)));
  let lastError = 'Unknown TTS error';

  for (const model of models) {
    const voice = voiceForModel(persona, model);
    const payload: Record<string, string> = {
      model,
      voice,
      input: text,
      response_format: 'mp3',
    };
    if (supportsTtsInstructions(model)) {
      payload.instructions = persona.instructions;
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
    console.warn(`[TTS] model=${model} voice=${voice} failed:`, lastError);
  }

  throw new Error(`OpenAI Speech API returned error: ${lastError}`);
}
