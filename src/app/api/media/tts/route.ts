import { NextRequest, NextResponse } from 'next/server';
import { SHORTFORM_TTS_MODEL, synthesizeOpenAiSpeech } from '../../../../lib/media/openaiTts';
import { forceTtsPronunciation, TTS_SPEECH_SPEED } from '../../../../lib/media/ttsPronunciation';
import { resolveVoicePersona } from '../../../../lib/media/ttsVoices';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { scenes, voicePersona } = body as {
      scenes: { text: string; caption: string }[];
      voicePersona?: string;
    };

    if (!scenes || !Array.isArray(scenes)) {
      return NextResponse.json(
        { error: 'Invalid body format. Expected array of scenes.' },
        { status: 400 }
      );
    }

    if (!process.env.OPENAI_API_KEY) {
      console.warn('[TTS API] OPENAI_API_KEY is not configured. Browser speechSynthesis fallback is blocked.');
      return NextResponse.json(
        { success: false, error: 'OPENAI_API_KEY is not configured', reason: 'NO_OPENAI_KEY' },
        { status: 503 }
      );
    }

    const persona = resolveVoicePersona(voicePersona);

    const audios = await Promise.all(
      scenes.map(async (scene) => {
        // 자막 caption은 원문을 유지하고, TTS 호출 직전에 발음 맵을 강제 적용합니다.
        const textToSpeak = forceTtsPronunciation(scene.text || scene.caption || '');
        if (!textToSpeak) {
          return { dataUrl: '', duration: 0 };
        }

        const { buffer } = await synthesizeOpenAiSpeech(textToSpeak, persona.id);
        const dataUrl = `data:audio/mp3;base64,${buffer.toString('base64')}`;
        const duration = Math.max(2.0, textToSpeak.length * 0.22 + 0.6);
        return { dataUrl, duration };
      })
    );

    return NextResponse.json({
      success: true,
      audios,
      voicePersona: persona.id,
      model: SHORTFORM_TTS_MODEL,
      voice: persona.voice,
      speed: TTS_SPEECH_SPEED,
    });
  } catch (error: any) {
    console.error('[TTS API ERROR] Failed to generate TTS:', error.message || error);
    return NextResponse.json(
      { success: false, error: error.message, reason: 'API_CALL_FAILED' },
      { status: 502 }
    );
  }
}
