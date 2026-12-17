import fs from 'fs';
import path from 'path';
import type { VoicePersonaId } from './ttsVoices';
import { VOICE_PERSONAS, VOICE_PREVIEW_CACHE_VERSION } from './ttsVoices';

const memoryCache = new Map<string, Buffer>();
const inflight = new Map<string, Promise<Buffer>>();

function cacheKey(personaId: VoicePersonaId): string {
  return `${VOICE_PREVIEW_CACHE_VERSION}:${personaId}`;
}

export function isValidVoicePersonaId(id: string): id is VoicePersonaId {
  return VOICE_PERSONAS.some((p) => p.id === id);
}

export function publicVoicePath(personaId: VoicePersonaId): string {
  return path.join(process.cwd(), 'public', 'voices', VOICE_PREVIEW_CACHE_VERSION, `${personaId}.mp3`);
}

export function tmpVoicePath(personaId: VoicePersonaId): string {
  return path.join('/tmp', 'ai-marketing-voices', VOICE_PREVIEW_CACHE_VERSION, `${personaId}.mp3`);
}

export function staticVoiceUrl(personaId: VoicePersonaId): string {
  return `/voices/${VOICE_PREVIEW_CACHE_VERSION}/${personaId}.mp3`;
}

/** 정적 파일 → tmp → 메모리 순으로 조회 (비용 0) */
export function readCachedPreviewMp3(personaId: VoicePersonaId): Buffer | null {
  const mem = memoryCache.get(cacheKey(personaId));
  if (mem?.length) return mem;

  for (const filePath of [publicVoicePath(personaId), tmpVoicePath(personaId)]) {
    try {
      if (fs.existsSync(/*turbopackIgnore: true*/ filePath)) {
        const buf = fs.readFileSync(/*turbopackIgnore: true*/ filePath);
        if (buf.length > 0) {
          memoryCache.set(cacheKey(personaId), buf);
          return buf;
        }
      }
    } catch {
      // read-only / missing
    }
  }
  return null;
}

export function writeCachedPreviewMp3(personaId: VoicePersonaId, buffer: Buffer): {
  savedTo: 'public' | 'tmp' | 'memory';
} {
  memoryCache.set(cacheKey(personaId), buffer);

  try {
    const publicPath = publicVoicePath(personaId);
    fs.mkdirSync(path.dirname(publicPath), { recursive: true });
    fs.writeFileSync(publicPath, buffer);
    return { savedTo: 'public' };
  } catch (err: any) {
    console.warn('[TTS PREVIEW] public/voices write skipped:', err?.message || err);
  }

  try {
    const tmpPath = tmpVoicePath(personaId);
    fs.mkdirSync(path.dirname(tmpPath), { recursive: true });
    fs.writeFileSync(tmpPath, buffer);
    return { savedTo: 'tmp' };
  } catch (err: any) {
    console.warn('[TTS PREVIEW] /tmp write skipped:', err?.message || err);
  }

  return { savedTo: 'memory' };
}

/** 동일 페르소나 동시 요청 시 TTS를 1번만 호출 */
export async function getOrCreatePreviewMp3(
  personaId: VoicePersonaId,
  create: () => Promise<Buffer>
): Promise<{ buffer: Buffer; fromCache: boolean; savedTo?: string }> {
  const cached = readCachedPreviewMp3(personaId);
  if (cached) {
    return { buffer: cached, fromCache: true };
  }

  const key = cacheKey(personaId);
  const existing = inflight.get(key);
  if (existing) {
    const buffer = await existing;
    return { buffer, fromCache: true };
  }

  const job = (async () => {
    const buffer = await create();
    writeCachedPreviewMp3(personaId, buffer);
    return buffer;
  })();

  inflight.set(key, job);
  try {
    const buffer = await job;
    const again = readCachedPreviewMp3(personaId);
    return {
      buffer: again || buffer,
      fromCache: false,
      savedTo: again ? 'cache' : 'memory',
    };
  } finally {
    inflight.delete(key);
  }
}
