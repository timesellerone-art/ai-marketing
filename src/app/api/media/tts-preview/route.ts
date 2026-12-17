import { NextRequest, NextResponse } from 'next/server';
import { synthesizeOpenAiSpeech } from '../../../../lib/media/openaiTts';
import {
  getOrCreatePreviewMp3,
  isValidVoicePersonaId,
  readCachedPreviewMp3,
  staticVoiceUrl,
} from '../../../../lib/media/ttsPreviewCache';
import { DEFAULT_VOICE_PERSONA, previewTextForPersona, type VoicePersonaId } from '../../../../lib/media/ttsVoices';
import { toTtsSpeechText } from '../../../../lib/media/ttsPronunciation';

export async function GET(req: NextRequest) {
  const personaParam = req.nextUrl.searchParams.get('voicePersona') || DEFAULT_VOICE_PERSONA;
  if (!isValidVoicePersonaId(personaParam)) {
    return NextResponse.json({ error: 'Invalid voicePersona' }, { status: 400 });
  }
  const personaId = personaParam as VoicePersonaId;

  try {
    const cached = readCachedPreviewMp3(personaId);
    if (cached) {
      return new NextResponse(new Uint8Array(cached), {
        status: 200,
        headers: {
          'Content-Type': 'audio/mpeg',
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Voice-Cache': 'hit',
          'X-Voice-Static-Url': staticVoiceUrl(personaId),
        },
      });
    }

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        { error: '미리듣기 파일이 없고 OPENAI_API_KEY가 없습니다.', staticUrl: staticVoiceUrl(personaId) },
        { status: 404 }
      );
    }

    const result = await getOrCreatePreviewMp3(personaId, async () => {
      const { buffer } = await synthesizeOpenAiSpeech(
        toTtsSpeechText(previewTextForPersona(personaId)),
        personaId
      );
      return buffer;
    });

    return new NextResponse(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': result.fromCache
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=86400',
        'X-Voice-Cache': result.fromCache ? 'hit' : 'miss-generated',
        'X-Voice-Static-Url': staticVoiceUrl(personaId),
      },
    });
  } catch (error: any) {
    console.error('[TTS PREVIEW]', error?.message || error);
    return NextResponse.json(
      { error: error?.message || '미리듣기 생성 실패', staticUrl: staticVoiceUrl(personaId) },
      { status: 500 }
    );
  }
}

export async function HEAD(req: NextRequest) {
  const personaParam = req.nextUrl.searchParams.get('voicePersona') || DEFAULT_VOICE_PERSONA;
  if (!isValidVoicePersonaId(personaParam)) {
    return new NextResponse(null, { status: 400 });
  }
  const cached = readCachedPreviewMp3(personaParam);
  if (cached) {
    return new NextResponse(null, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': String(cached.length),
        'X-Voice-Cache': 'hit',
      },
    });
  }
  return new NextResponse(null, { status: 404 });
}
