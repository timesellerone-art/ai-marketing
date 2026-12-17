/**
 * 8종 한국어 AI 성우 미리듣기 MP3를 public/voices/ 에 새로 생성해 덮어씁니다.
 *
 * 실행:
 *   npx --yes tsx scripts/regenerate-voices.ts
 *   npx --yes tsx scripts/regenerate-voices.ts female_40s_warm male_40s_deep
 * (--yes 는 tsx 설치 확인 프롬프트를 건너뜁니다. y 대신 ㅛ 를 누르면 취소됩니다.)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toTtsSpeechText } from '../src/lib/media/ttsPronunciation';
import { VOICE_PERSONAS, VOICE_PREVIEW_CACHE_VERSION } from '../src/lib/media/ttsVoices';

const MODEL = 'gpt-4o-mini-tts';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VOICES_DIR = path.join(ROOT, 'public', 'voices');
const VOICES_VERSION_DIR = path.join(VOICES_DIR, VOICE_PREVIEW_CACHE_VERSION);

function loadEnvLocal(): void {
  const envPath = path.join(ROOT, '.env.local');
  if (!fs.existsSync(envPath)) {
    throw new Error(`.env.local 이 없습니다: ${envPath}`);
  }

  const text = fs.readFileSync(envPath, 'utf8').replace(/^\uFEFF/, '');
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

async function synthesizePreview(params: {
  apiKey: string;
  voice: string;
  speed: number;
  instructions: string;
  input: string;
}): Promise<Buffer> {
  const payload = {
    model: MODEL,
    voice: params.voice,
    input: params.input,
    instructions: params.instructions,
    speed: params.speed,
    response_format: 'mp3' as const,
  };

  const response = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`HTTP ${response.status}: ${detail}`);
  }

  return Buffer.from(await response.arrayBuffer());
}

async function main(): Promise<void> {
  loadEnvLocal();
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('.env.local 에 OPENAI_API_KEY 가 없습니다.');
  }

  const requestedIds = process.argv.slice(2).filter((arg) => arg && !arg.startsWith('-'));
  const knownIds = new Set<string>(VOICE_PERSONAS.map((p) => p.id));
  const unknown = requestedIds.filter((id) => !knownIds.has(id));
  if (unknown.length) {
    throw new Error(
      `알 수 없는 성우 ID: ${unknown.join(', ')}\n사용 가능: ${[...knownIds].join(', ')}`
    );
  }

  const targets = requestedIds.length
    ? VOICE_PERSONAS.filter((p) => requestedIds.includes(p.id))
    : VOICE_PERSONAS;

  fs.mkdirSync(VOICES_DIR, { recursive: true });
  fs.mkdirSync(VOICES_VERSION_DIR, { recursive: true });

  console.log(`[voices] model=${MODEL} count=${targets.length}/${VOICE_PERSONAS.length}`);
  console.log(`[voices] out=${VOICES_DIR}`);

  const failures: string[] = [];

  for (const persona of targets) {
    const input = toTtsSpeechText(persona.previewText);
    process.stdout.write(
      `[voices] ${persona.id}  voice=${persona.voice}  speed=${persona.speed}  … `
    );

    try {
      const buffer = await synthesizePreview({
        apiKey,
        voice: persona.voice,
        speed: persona.speed,
        instructions: persona.instructions,
        input,
      });

      if (buffer.length < 1024) {
        throw new Error(`응답이 너무 작습니다 (${buffer.length} bytes)`);
      }

      const rootPath = path.join(VOICES_DIR, `${persona.id}.mp3`);
      const versionPath = path.join(VOICES_VERSION_DIR, `${persona.id}.mp3`);
      fs.writeFileSync(rootPath, buffer);
      fs.writeFileSync(versionPath, buffer);
      console.log(`${buffer.length} bytes`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      failures.push(`${persona.id}: ${message}`);
      console.log('FAILED');
      console.error(`  ${message}`);
    }
  }

  if (failures.length) {
    console.error(`[voices] ${failures.length}개 실패:\n- ${failures.join('\n- ')}`);
    process.exitCode = 1;
    return;
  }

  console.log(`[voices] ${targets.length}개 미리듣기 MP3를 덮어썼습니다.`);
}

main().catch((err) => {
  console.error('[voices] 중단:', err instanceof Error ? err.message : err);
  process.exit(1);
});
