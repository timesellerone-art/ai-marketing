import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { formatCoverHeadline } from './coverHeadline';
import { toSubtitleDisplayText } from './ttsPronunciation';
import { BGM_FADE_OUT_SEC, BGM_MIX_GAIN, resolveBgmSrc } from './bgmPresets';
import { isPixabayImageUrl, pixabayProxyUrl } from './pixabayImages';

/**
 * 브라우저 자체 숏폼 영상 합성 엔진 (Browser-Side Short Video Maker with TTS Sync)
 * - WebCodecs (H.264 + AAC) + mp4-muxer 로 인스타/유튜브/틱톡 호환 표준 MP4를 생성합니다.
 * - WebCodecs 미지원 환경에서는 MediaRecorder로 녹화하며, video/mp4를 우선하고 미지원 시 video/webm으로 폴백합니다.
 * - OpenAI TTS 오디오를 씬 타임라인에 맞춰 믹싱하고, Pixabay 켄 번즈 배경·1줄 카피·1줄 자막만 합성합니다.
 */

let sharedAudioCtx: AudioContext | null = null;

function createAudioContext(): AudioContext {
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  return new Ctor();
}

/** 사용자 탭 제스처 안에서 호출해 모바일 AudioContext를 깨웁니다. */
export async function unlockShortformAudio(): Promise<AudioContext> {
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = createAudioContext();
  }
  if (sharedAudioCtx.state === 'suspended') {
    await sharedAudioCtx.resume();
  }
  try {
    const silent = sharedAudioCtx.createBuffer(1, 1, sharedAudioCtx.sampleRate || 22050);
    const source = sharedAudioCtx.createBufferSource();
    source.buffer = silent;
    source.connect(sharedAudioCtx.destination);
    source.start(0);
  } catch (_) {}
  return sharedAudioCtx;
}

export function shortformFileExtension(blob: Blob): '.mp4' | '.webm' {
  return /webm/i.test(blob.type || '') ? '.webm' : '.mp4';
}

/** 모바일은 공유 시트로 저장하고, 그 외 환경은 다운로드합니다. */
export async function saveShortformVideo(blob: Blob, filename: string): Promise<void> {
  const type = blob.type || (filename.endsWith('.webm') ? 'video/webm' : 'video/mp4');
  const file = new File([blob], filename, { type });
  const nav = navigator as Navigator & { canShare?: (data?: ShareData) => boolean };
  if (typeof nav.share === 'function' && typeof nav.canShare === 'function') {
    try {
      if (nav.canShare({ files: [file] })) {
        await nav.share({ files: [file], title: filename });
        return;
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  const isIos =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIos) {
    window.open(url, '_blank', 'noopener');
  }
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export interface VideoMakerScene {
  timeframe?: string;
  narration: string;
  subtitle: string;
  visual?: string;
  videoUrl?: string;
  imageUrl?: string; // 숏폼 전용 AI 실사 배경 (카드뉴스 PNG와 별개)
}

export interface VideoMakerOptions {
  cardImageUrls?: string[];
  scenes: VideoMakerScene[];
  brandName: string;
  theme?: 'modern_dark' | 'clean_light' | 'emerald_pro' | 'warm_editorial';
  onProgress?: (progress: string) => void;
  ttsAudios?: { dataUrl: string; duration: number }[]; // OpenAI TTS 오디오 데이터 주입용 옵션
  cardSlides?: { title: string; description: string }[]; // 슬라이드 텍스트 폴백용 옵션 추가
  hookTitle?: string; // 상단 고정 후킹 헤드라인 (쇼츠 시선 고정용)
  valueLine?: string; // 마지막 씬 상단용 핵심 서비스 가치 (상호명 대신)
  industry?: string; // 업종별 BGM·실사 폴백 이미지 매핑
}

export async function generateBrowserShortVideo(options: VideoMakerOptions): Promise<Blob> {
  const { brandName, theme = 'modern_dark', onProgress, ttsAudios, hookTitle, valueLine, industry } = options;
  const cardImageUrls = (options.cardImageUrls || []).filter(Boolean).slice(0, 4);
  const cardSlides = (options.cardSlides || []).slice(0, 4);
  const rawScenes = options.scenes || [];
  const sceneLimit = cardImageUrls.length > 0 ? Math.min(cardImageUrls.length, 4) : 4;
  const scenes = rawScenes.slice(0, sceneLimit);
  while (scenes.length < sceneLimit) {
    const prev = scenes[scenes.length - 1];
    scenes.push({
      timeframe: prev?.timeframe || `${scenes.length * 7}~${(scenes.length + 1) * 7}초`,
      narration: prev?.narration || '',
      subtitle: prev?.subtitle || '',
      visual: prev?.visual || '',
    });
  }

  console.log('[BROWSER VIDEO MAKER] Initializing client-side short video generation with TTS Sync...', {
    slidesCount: cardImageUrls.length,
    scenesCount: scenes.length,
    brandName,
    theme,
    hasTtsAudios: !!ttsAudios && ttsAudios.length > 0
  });

  const width = 1080;
  const height = 1920;
  const fps = 30;

  // 1. Web Audio API 초기화 및 MediaStreamDestination 생성 (오디오-비디오 병합 목적)
  const audioCtx = await unlockShortformAudio();
  let recorder: MediaRecorder | null = null;
  let videoEncoder: VideoEncoder | null = null;
  let audioEncoder: AudioEncoder | null = null;
  let bgmSource: AudioBufferSourceNode | null = null;
  let bgmGain: GainNode | null = null;
  let canvas: HTMLCanvasElement | null = null;

  try {
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }

    // 업종별 BGM 로드. 실패해도 TTS만으로 렌더링을 계속합니다.
    let bgmBuffer: AudioBuffer | null = null;
    const bgmSrc = resolveBgmSrc(industry);
    try {
      onProgress?.('BGM 배경음악 확인 중...');
      const bgmRes = await fetch(bgmSrc, { cache: 'force-cache' });
      const contentType = bgmRes.headers.get('content-type') || '';
      if (bgmRes.ok && (!contentType || /audio|mpeg|mp3|octet-stream/i.test(contentType))) {
        const bgmArrBuf = await bgmRes.arrayBuffer();
        if (bgmArrBuf.byteLength > 1024) {
          bgmBuffer = await audioCtx.decodeAudioData(bgmArrBuf.slice(0));
          console.log(`[BROWSER VIDEO MAKER] Successfully loaded industry BGM: ${bgmSrc}`);
        }
      }
    } catch (bgmErr) {
      console.warn(`[BROWSER VIDEO MAKER] BGM load failed (${bgmSrc}) — continuing without BGM:`, bgmErr);
      bgmBuffer = null;
    }

    const audioDest = audioCtx.createMediaStreamDestination();
    const audioBuffers: (AudioBuffer | null)[] = [];

    // 2. OpenAI TTS Base64 데이터 브라우저 디코딩 실행 (있는 경우)
    if (ttsAudios && ttsAudios.length > 0) {
      onProgress?.('AI 성우 목소리 디코딩 중...');
      for (let i = 0; i < scenes.length; i++) {
        const audio = ttsAudios[i];
        if (audio && audio.dataUrl) {
          try {
            // fetch와 response.arrayBuffer()를 사용하여 브라우저 호환성을 극대화하여 오디오 해독
            const res = await fetch(audio.dataUrl);
            const arrayBuffer = await res.arrayBuffer();
            const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
            audioBuffers.push(audioBuffer);
            console.log(`[BROWSER VIDEO MAKER] Decoded TTS audio for scene ${i + 1}. Exact Duration: ${audioBuffer.duration.toFixed(2)}s`);
          } catch (err: any) {
            console.error(`[BROWSER VIDEO MAKER] Failed to decode TTS audio for scene ${i + 1}:`, err.message);
            audioBuffers.push(null);
          }
        } else {
          audioBuffers.push(null);
        }
      }
    }

    // 3. 각 장면별 재생 시간 구간 계산 (프레임 누적 및 총 시간 계산)
    const sceneDurations: number[] = [];
    let totalRelativeDuration = 0;

    for (let i = 0; i < scenes.length; i++) {
      const audioBuffer = audioBuffers[i];
      
      // 성우 음성 실제 플레이 길이 (폴백 디폴트는 장면당 5.2초로 설정)
      const duration = audioBuffer 
        ? audioBuffer.duration 
        : (ttsAudios && ttsAudios[i] ? ttsAudios[i].duration : 5.2);
      
      // 각 장면별 0.2초 마진 포함 시간
      const sceneDur = duration + 0.2;
      sceneDurations.push(sceneDur);
      totalRelativeDuration += sceneDur;
    }

    const totalDuration = totalRelativeDuration;
    const totalFrames = Math.ceil(totalDuration * fps);

    console.log('[BROWSER VIDEO MAKER] Initial total duration calculation:', {
      totalDuration: totalDuration.toFixed(2) + 's',
      totalFrames
    });

    // 4. 가상 캔버스 엘리먼트 생성. iOS captureStream은 DOM에 붙은 캔버스를 더 안정적으로 기록합니다.
    canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.setAttribute('playsinline', 'true');
    canvas.style.cssText =
      'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;';
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D Context를 초기화할 수 없습니다.');
    }
    const drawCanvas = canvas;

    // 5. Pixabay 이미지 조회 후 씬별 켄 번즈 배경을 준비합니다.
    onProgress?.('Pixabay 장면 이미지 확인 중...');
    const pixabayUrls = await fetchPixabaySceneUrls({
      industry,
      queries: scenes.map((scene) => scene.visual || scene.subtitle || scene.narration || brandName),
    });
    const loadedImages: (HTMLImageElement | null)[] = [];
    for (let i = 0; i < scenes.length; i++) {
      const sourceUrl = pixabayUrls[i] || '';
      if (!sourceUrl) {
        loadedImages.push(null);
        continue;
      }
      try {
        loadedImages.push(await loadImageWithTimeout(pixabayProxyUrl(sourceUrl), 8000));
      } catch (err: any) {
        console.warn(`[BROWSER VIDEO MAKER] Pixabay image ${i + 1} failed, using bright gradient:`, err?.message || err);
        loadedImages.push(null);
      }
    }

    // 6. WebCodecs H.264+AAC MP4 우선, 미지원 시에만 MediaRecorder(video/mp4) 폴백
    const webCodecsConfig = await probeWebCodecsMp4(width, height, fps);
    let useWebCodecs = !!webCodecsConfig;

    let muxer: Muxer<ArrayBufferTarget> | null = null;
    let recordingPromise: Promise<Blob> | null = null;
    const frameDurationUs = Math.round(1e6 / fps);

    if (useWebCodecs && webCodecsConfig) {
      try {
        onProgress?.('H.264 / AAC MP4 인코더 초기화 중...');
        const target = new ArrayBufferTarget();
        muxer = new Muxer({
          target,
          video: {
            codec: 'avc',
            width,
            height,
            frameRate: fps,
          },
          audio: {
            codec: 'aac',
            numberOfChannels: 2,
            sampleRate: webCodecsConfig.sampleRate,
          },
          fastStart: 'in-memory',
          firstTimestampBehavior: 'offset',
        });

        videoEncoder = new VideoEncoder({
          output: (chunk, meta) => muxer!.addVideoChunk(chunk, meta),
          error: (err) => console.error('[BROWSER VIDEO MAKER] VideoEncoder error:', err),
        });
        videoEncoder.configure(webCodecsConfig.videoConfig);

        audioEncoder = new AudioEncoder({
          output: (chunk, meta) => muxer!.addAudioChunk(chunk, meta),
          error: (err) => console.error('[BROWSER VIDEO MAKER] AudioEncoder error:', err),
        });
        audioEncoder.configure(webCodecsConfig.audioConfig);

        onProgress?.('TTS·BGM 오디오 트랙 믹싱 중...');
        let mixedAudio: AudioBuffer;
        try {
          mixedAudio = await mixScenesToAudioBuffer(
            webCodecsConfig.sampleRate,
            totalDuration,
            sceneDurations,
            audioBuffers,
            bgmBuffer
          );
        } catch (bgmMixErr) {
          console.warn('[BROWSER VIDEO MAKER] BGM mix failed — mixing TTS only:', bgmMixErr);
          mixedAudio = await mixScenesToAudioBuffer(
            webCodecsConfig.sampleRate,
            totalDuration,
            sceneDurations,
            audioBuffers,
            null
          );
        }
        await encodeAudioBufferAac(audioEncoder, mixedAudio);
        console.log('[BROWSER VIDEO MAKER] WebCodecs MP4 session ready', {
          videoCodec: webCodecsConfig.videoConfig.codec,
          sampleRate: webCodecsConfig.sampleRate,
        });
      } catch (webCodecsErr) {
        console.warn('[BROWSER VIDEO MAKER] WebCodecs init failed, falling back to MediaRecorder:', webCodecsErr);
        useWebCodecs = false;
        try { videoEncoder?.close(); } catch (_) {}
        try { audioEncoder?.close(); } catch (_) {}
        videoEncoder = null;
        audioEncoder = null;
        muxer = null;
      }
    }

    if (!useWebCodecs) {
      if (typeof MediaRecorder === 'undefined' || typeof drawCanvas.captureStream !== 'function') {
        throw new Error('이 브라우저는 숏폼 영상 녹화를 지원하지 않습니다.');
      }
      const canvasStream = drawCanvas.captureStream(fps);
      const combinedStream = new MediaStream();
      canvasStream.getVideoTracks().forEach((track) => combinedStream.addTrack(track));
      audioDest.stream.getAudioTracks().forEach((track) => combinedStream.addTrack(track));

      const picked = pickMediaRecorderMime();
      const mimeType = picked?.mimeType;
      console.log(`[BROWSER VIDEO MAKER] WebCodecs unavailable — MediaRecorder: ${mimeType || '(browser default)'}`);

      const chunks: Blob[] = [];
      recorder = mimeType
        ? new MediaRecorder(combinedStream, { mimeType })
        : new MediaRecorder(combinedStream);
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      const recordedType = (mimeType || recorder.mimeType || 'video/webm').split(';')[0] || 'video/webm';
      recordingPromise = new Promise<Blob>((resolve, reject) => {
        if (!recorder) return reject(new Error('MediaRecorder가 초기화되지 않았습니다.'));
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: recordedType }));
        };
        recorder.onerror = (err) => reject(err);
      });
    }

    // 7. 타임라인 매핑 — WebCodecs는 가상 시계(0초 시작), MediaRecorder는 AudioContext 절대 시각
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }
    if (recorder && recorder.state !== 'recording') {
      // timeslice를 주면 iOS Safari에서 긴 MP4 녹화가 중간에 멈추는 현상을 줄입니다.
      recorder.start(1000);
    }

    const sceneTimeRanges: { startTime: number; endTime: number; duration: number }[] = [];
    const baseScheduledTime = useWebCodecs ? 0 : audioCtx.currentTime + 0.05;
    let accumulatedTime = baseScheduledTime;

    for (let i = 0; i < scenes.length; i++) {
      const sceneDur = sceneDurations[i];
      const startTime = accumulatedTime;
      const endTime = startTime + sceneDur;

      sceneTimeRanges.push({
        startTime,
        endTime,
        duration: sceneDur
      });

      if (!useWebCodecs) {
        const buffer = audioBuffers[i];
        if (buffer) {
          const source = audioCtx.createBufferSource();
          source.buffer = buffer;
          source.connect(audioDest);
          source.connect(audioCtx.destination);
          source.start(startTime);
        }
      }

      accumulatedTime = endTime;
    }

    console.log('[BROWSER VIDEO MAKER] Scheduled timeline ranges:', {
      useWebCodecs,
      baseScheduledTime,
      sceneTimeRanges
    });

    if (!useWebCodecs && bgmBuffer) {
      try {
        bgmGain = audioCtx.createGain();
        bgmGain.gain.setValueAtTime(BGM_MIX_GAIN, audioCtx.currentTime);
        bgmGain.connect(audioDest);
        bgmGain.connect(audioCtx.destination);

        bgmSource = audioCtx.createBufferSource();
        bgmSource.buffer = bgmBuffer;
        bgmSource.loop = true;
        bgmSource.connect(bgmGain);
        bgmSource.start(baseScheduledTime);
        console.log(`[BROWSER VIDEO MAKER] Mixing industry BGM at gain ${BGM_MIX_GAIN}`);

        const fadeOutStart = baseScheduledTime + totalDuration - BGM_FADE_OUT_SEC;
        if (fadeOutStart > baseScheduledTime) {
          bgmGain.gain.setValueAtTime(BGM_MIX_GAIN, fadeOutStart);
          bgmGain.gain.linearRampToValueAtTime(0, baseScheduledTime + totalDuration);
        }
      } catch (bgmPlayErr) {
        console.warn('[BROWSER VIDEO MAKER] BGM playback failed — continuing with TTS only:', bgmPlayErr);
        bgmSource = null;
        bgmGain = null;
      }
    }

    // 9:16 전용: 장면마다 큰 1줄 카피 + 하단 자막 1줄
    const overallTitle = (
      hookTitle ||
      scenes[0]?.subtitle ||
      (cardSlides && cardSlides[0]?.title) ||
      `${brandName} 마케팅 가이드`
    ).trim();
    const sceneCopyLines = scenes.map((s, idx) => {
      const lastSlideTitle = cardSlides?.[Math.max(0, (cardSlides?.length || 1) - 1)]?.title || '';
      if (idx === scenes.length - 1) {
        return lastSceneHeadline(s, brandName, valueLine, lastSlideTitle);
      }
      return toSubtitleDisplayText((s.subtitle || s.narration || overallTitle).trim());
    });
    const sceneSubtitleLines = scenes.map((s, idx) => {
      const fallback = cardSlides?.[idx]?.description || `${brandName} 방문 전 안내`;
      return toSubtitleDisplayText((s.subtitle || s.narration || fallback).trim());
    });

    // 8. 프레임별 정밀 타임라인 동기화 렌더링 루프 실행
    const startTime = performance.now();

    for (let frameIndex = 0; frameIndex < totalFrames; frameIndex++) {
      const targetTime = (frameIndex / fps) * 1000; // 밀리초 단위 목표 시간

      if (!useWebCodecs) {
        while (performance.now() - startTime < targetTime) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
        }
      }

      const nowClock = useWebCodecs ? frameIndex / fps : audioCtx.currentTime;

      // 현재 경과 시간에 부합하는 씬 탐색
      let currentSceneIdx = 0;
      for (let i = 0; i < sceneTimeRanges.length; i++) {
        if (nowClock >= sceneTimeRanges[i].startTime && nowClock < sceneTimeRanges[i].endTime) {
          currentSceneIdx = i;
          break;
        }
      }
      if (nowClock >= sceneTimeRanges[sceneTimeRanges.length - 1].endTime) {
        currentSceneIdx = scenes.length - 1;
      }

      const sceneRange = sceneTimeRanges[currentSceneIdx];
      
      // 현재 활성화된 장면에 진입한 이후 흐른 시간 및 진행율 계산
      const timeInScene = Math.max(0, nowClock - sceneRange.startTime);
      const progressInScene = Math.min(1.0, timeInScene / Math.max(sceneRange.duration, 0.001));

      // 진척도 백분율 피드백
      const percent = Math.floor((frameIndex / totalFrames) * 100);
      onProgress?.(`장면 ${currentSceneIdx + 1}/${scenes.length} 영상 렌더링 중... (${percent}%)`);

      const FADE_SEC = 0.35;
      const fadeLinear = Math.min(1, timeInScene / FADE_SEC);
      const fadeEase = 1 - Math.pow(1 - fadeLinear, 3); // ease-out
      const textSlideY = (1 - fadeEase) * 36;

      // 9:16 전용 레이아웃: Pixabay 켄 번즈 또는 밝은 그라데이션 + 큰 1줄 카피 + 하단 자막 1줄
      const COPY_Y = 860;
      const SUB_Y = 1620;
      const COPY_MAX_W = 920;
      const SUB_MAX_W = 920;
      const fontFamily = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';

      ctx.clearRect(0, 0, width, height);
      const sceneImage = loadedImages[currentSceneIdx];
      if (sceneImage) {
        drawKenBurnsCover(ctx, sceneImage, width, height, progressInScene, currentSceneIdx);
      } else {
        drawBrightGradient(ctx, width, height);
      }

      ctx.save();
      ctx.globalAlpha = fadeEase;
      ctx.translate(0, textSlideY);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;

      const copyFit = fitOneLineText(
        ctx,
        sceneCopyLines[currentSceneIdx] || overallTitle,
        COPY_MAX_W,
        '900',
        78,
        44,
        fontFamily
      );
      ctx.font = `900 ${copyFit.size}px ${fontFamily}`;
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 12;
      ctx.strokeText(copyFit.line, width / 2, COPY_Y);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(copyFit.line, width / 2, COPY_Y);
      ctx.restore();

      const subtitleRaw = sceneSubtitleLines[currentSceneIdx] || '';
      if (subtitleRaw) {
        ctx.save();
        ctx.globalAlpha = fadeEase;
        ctx.translate(0, textSlideY);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 2;
        const subFit = fitOneLineText(ctx, subtitleRaw, SUB_MAX_W, '800', 42, 28, fontFamily);
        ctx.font = `800 ${subFit.size}px ${fontFamily}`;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 8;
        ctx.strokeText(subFit.line, width / 2, SUB_Y);
        ctx.fillStyle = '#FFD600';
        ctx.fillText(subFit.line, width / 2, SUB_Y);
        ctx.restore();
      }

      if (useWebCodecs && videoEncoder && videoEncoder.state === 'configured') {
        while (videoEncoder.encodeQueueSize > 8) {
          await new Promise<void>((resolve) => {
            videoEncoder!.ondequeue = () => resolve();
          });
        }
        const timestamp = frameIndex * frameDurationUs;
        const frame = new VideoFrame(drawCanvas, {
          timestamp,
          duration: frameDurationUs,
          alpha: 'discard',
        });
        videoEncoder.encode(frame, { keyFrame: frameIndex % (fps * 2) === 0 });
        frame.close();
      } else {
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
    }

    // 9. MP4 패키징 완료
    onProgress?.('숏폼 동영상 합성 완료 및 MP4 패키징 중...');

    let finalVideoBlob: Blob;
    if (useWebCodecs && muxer && videoEncoder && audioEncoder) {
      await videoEncoder.flush();
      await audioEncoder.flush();
      muxer.finalize();
      const buffer = muxer.target.buffer;
      if (!buffer) {
        throw new Error('MP4 muxer가 버퍼를 생성하지 못했습니다.');
      }
      finalVideoBlob = new Blob([buffer], { type: 'video/mp4' });
      try { videoEncoder.close(); } catch (_) {}
      try { audioEncoder.close(); } catch (_) {}
      videoEncoder = null;
      audioEncoder = null;
    } else {
      if (recorder && recorder.state !== 'inactive') {
        try { recorder.requestData(); } catch (_) {}
        recorder.stop();
      }
      if (!recordingPromise) {
        throw new Error('영상 인코더를 초기화하지 못했습니다.');
      }
      finalVideoBlob = await recordingPromise;
    }
    onProgress?.('100%');
    return finalVideoBlob;

  } catch (error) {
    console.error('[BROWSER VIDEO MAKER CRITICAL ERROR]', error);
    throw error;
  } finally {
    // 모든 리소스 정리 (AudioContext / BGM / MediaRecorder)
    try {
      if (bgmSource) bgmSource.stop();
    } catch (bgmStopErr) {
      console.warn('[BGM CLEANUP ERROR]', bgmStopErr);
    }
    try {
      if (recorder && recorder.state !== 'inactive') {
        recorder.stop();
      }
    } catch (e) {}

    try {
      if (videoEncoder && videoEncoder.state !== 'closed') videoEncoder.close();
    } catch (_) {}
    try {
      if (audioEncoder && audioEncoder.state !== 'closed') audioEncoder.close();
    } catch (_) {}

    try {
      if (canvas?.parentNode) {
        canvas.parentNode.removeChild(canvas);
      }
    } catch (_) {}

    try {
      if (audioCtx && audioCtx.state !== 'closed') {
        await audioCtx.close();
      }
      if (sharedAudioCtx === audioCtx) {
        sharedAudioCtx = null;
      }
    } catch (closeErr) {
      console.warn('[AUDIO CONTEXT CLOSE ERROR IN FINALLY]', closeErr);
    }
  }
}


async function fetchPixabaySceneUrls(params: {
  industry?: string;
  queries: string[];
}): Promise<string[]> {
  try {
    const res = await fetch('/api/media/pixabay-images', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        industry: params.industry || '',
        queries: params.queries,
      }),
    });
    if (!res.ok) return params.queries.map(() => '');
    const data = await res.json();
    const urls = Array.isArray(data?.urls) ? data.urls : [];
    return params.queries.map((_, idx) => {
      const url = String(urls[idx] || '').trim();
      return isPixabayImageUrl(url) ? url : '';
    });
  } catch (error: any) {
    console.warn('[BROWSER VIDEO MAKER] Pixabay lookup failed:', error?.message || error);
    return params.queries.map(() => '');
  }
}

function loadImageWithTimeout(url: string, timeoutMs: number): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    const timer = setTimeout(() => {
      img.src = '';
      reject(new Error('Image loading timed out.'));
    }, timeoutMs);

    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };

    img.onerror = () => {
      clearTimeout(timer);
      reject(new Error('Image failed to load.'));
    };

    img.src = url;
  });
}

function drawKenBurnsCover(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  width: number,
  height: number,
  progress: number,
  sceneIdx: number
) {
  const zoom = 1 + 0.12 * progress;
  const panX = Math.sin(progress * Math.PI) * 28 * (sceneIdx % 2 === 0 ? 1 : -1);
  const panY = (progress - 0.5) * 36;
  const sw = image.naturalWidth || image.width || width;
  const sh = image.naturalHeight || image.height || height;
  const cover = Math.max(width / Math.max(sw, 1), height / Math.max(sh, 1));
  const dw = sw * cover * zoom;
  const dh = sh * cover * zoom;
  const dx = (width - dw) / 2 + panX;
  const dy = (height - dh) / 2 + panY;
  ctx.drawImage(image, dx, dy, dw, dh);
}

function drawBrightGradient(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#f8fafc');
  grad.addColorStop(0.5, '#e0f2fe');
  grad.addColorStop(1, '#fef3c7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

function fitOneLineText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number,
  fontWeight: string,
  startSize: number,
  minSize: number,
  fontFamily: string
): { line: string; size: number } {
  let line = (text || '').replace(/\s+/g, ' ').trim();
  let size = startSize;
  ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
  while (size > minSize && ctx.measureText(line).width > maxW) {
    size -= 2;
    ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
  }
  if (line && ctx.measureText(line).width > maxW) {
    while (line.length > 1 && ctx.measureText(`${line}…`).width > maxW) {
      line = line.slice(0, -1);
    }
    line = `${line}…`;
  }
  return { line, size };
}

function stripBrandName(text: string, brandName: string): string {
  if (!text) return '';
  let out = text;
  const brand = (brandName || '').trim();
  if (brand) {
    const escaped = brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(escaped, 'gi'), ' ');
  }
  return out.replace(/\s+/g, ' ').replace(/^(에서|으로|의|과|와)\s+/g, '').trim();
}

function lastSceneHeadline(
  scene: VideoMakerScene,
  brandName: string,
  valueLine: string | undefined,
  lastSlideTitle: string
): string {
  const brand = (brandName || '').trim();
  const withoutBrand = (raw: string) => {
    const stripped = stripBrandName(raw, brand);
    if (!stripped) return '';
    if (brand && stripped.includes(brand)) return '';
    return stripped;
  };

  const candidates = [
    withoutBrand(lastSlideTitle),
    withoutBrand(scene.subtitle || ''),
    withoutBrand(scene.narration || ''),
    formatCoverHeadline(valueLine || '').text.replace(/\n/g, ' '),
  ].filter((s) => s.replace(/\s/g, '').length >= 4);

  return candidates[0] || '지금 바로 확인해 보세요';
}


type WebCodecsMp4Config = {
  videoConfig: VideoEncoderConfig;
  audioConfig: AudioEncoderConfig;
  sampleRate: number;
};

function isWebCodecsAvailable(): boolean {
  return (
    typeof VideoEncoder !== 'undefined' &&
    typeof AudioEncoder !== 'undefined' &&
    typeof VideoFrame !== 'undefined' &&
    typeof AudioData !== 'undefined' &&
    typeof VideoEncoder.isConfigSupported === 'function' &&
    typeof AudioEncoder.isConfigSupported === 'function'
  );
}

async function probeWebCodecsMp4(
  width: number,
  height: number,
  fps: number
): Promise<WebCodecsMp4Config | null> {
  if (!isWebCodecsAvailable()) return null;

  const videoCodecs = ['avc1.4d002a', 'avc1.42001f', 'avc1.4d0028', 'avc1.640028'];
  const hwModes: Array<VideoEncoderConfig['hardwareAcceleration'] | undefined> = [
    'prefer-hardware',
    'prefer-software',
    undefined,
  ];
  const sampleRates = [48000, 44100];

  let audioConfig: AudioEncoderConfig | null = null;
  let sampleRate = 48000;
  for (const rate of sampleRates) {
    const cfg: AudioEncoderConfig = {
      codec: 'mp4a.40.2',
      numberOfChannels: 2,
      sampleRate: rate,
      bitrate: 128000,
    };
    try {
      const support = await AudioEncoder.isConfigSupported(cfg);
      if (support.supported) {
        audioConfig = (support.config as AudioEncoderConfig) || cfg;
        sampleRate = audioConfig.sampleRate || rate;
        break;
      }
    } catch (_) {}
  }
  if (!audioConfig) return null;

  for (const codec of videoCodecs) {
    for (const hw of hwModes) {
      const cfg: VideoEncoderConfig = {
        codec,
        width,
        height,
        bitrate: 5_000_000,
        framerate: fps,
        latencyMode: 'quality',
        avc: { format: 'avc' },
        ...(hw ? { hardwareAcceleration: hw } : {}),
      };
      try {
        const support = await VideoEncoder.isConfigSupported(cfg);
        if (support.supported) {
          return {
            videoConfig: (support.config as VideoEncoderConfig) || cfg,
            audioConfig,
            sampleRate,
          };
        }
      } catch (_) {}
    }
  }
  return null;
}

function pickMediaRecorderMime(): { mimeType: string; extension: '.mp4' | '.webm' } | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const mp4Candidates = [
    'video/mp4;codecs=avc1.4d002a,mp4a.40.2',
    'video/mp4;codecs=avc1.42001f,mp4a.40.2',
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4',
  ];
  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const mime of mp4Candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) {
        return { mimeType: mime, extension: '.mp4' };
      }
    } catch (_) {}
  }
  for (const mime of webmCandidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) {
        return { mimeType: mime, extension: '.webm' };
      }
    } catch (_) {}
  }
  return undefined;
}

async function mixScenesToAudioBuffer(
  sampleRate: number,
  totalDuration: number,
  sceneDurations: number[],
  audioBuffers: (AudioBuffer | null)[],
  bgmBuffer: AudioBuffer | null
): Promise<AudioBuffer> {
  const length = Math.max(1, Math.ceil(sampleRate * Math.max(totalDuration, 0.1)));
  const offline = new OfflineAudioContext(2, length, sampleRate);

  let t = 0;
  for (let i = 0; i < sceneDurations.length; i++) {
    const buf = audioBuffers[i];
    if (buf) {
      const src = offline.createBufferSource();
      src.buffer = buf;
      src.connect(offline.destination);
      src.start(t);
    }
    t += sceneDurations[i];
  }

  if (bgmBuffer) {
    const bgmGain = offline.createGain();
    bgmGain.gain.setValueAtTime(BGM_MIX_GAIN, 0);
    const fadeStart = Math.max(0, totalDuration - BGM_FADE_OUT_SEC);
    bgmGain.gain.setValueAtTime(BGM_MIX_GAIN, fadeStart);
    bgmGain.gain.linearRampToValueAtTime(0, Math.max(totalDuration, 0.05));
    bgmGain.connect(offline.destination);

    const src = offline.createBufferSource();
    src.buffer = bgmBuffer;
    src.loop = true;
    src.connect(bgmGain);
    src.start(0);
    src.stop(Math.max(totalDuration, 0.05));
  }

  return offline.startRendering();
}

async function encodeAudioBufferAac(encoder: AudioEncoder, buffer: AudioBuffer): Promise<void> {
  const channels = Math.min(2, Math.max(1, buffer.numberOfChannels));
  const sampleRate = buffer.sampleRate;
  const frameCount = buffer.length;
  const chunkFrames = 1024;
  const chData: Float32Array[] = [];
  for (let c = 0; c < channels; c++) {
    chData.push(buffer.getChannelData(Math.min(c, buffer.numberOfChannels - 1)));
  }
  if (channels === 2 && buffer.numberOfChannels === 1) {
    chData[1] = chData[0];
  }

  for (let offset = 0; offset < frameCount; offset += chunkFrames) {
    while (encoder.encodeQueueSize > 8) {
      await new Promise<void>((resolve) => {
        encoder.ondequeue = () => resolve();
      });
    }
    const frames = Math.min(chunkFrames, frameCount - offset);
    const planar = new Float32Array(frames * channels);
    for (let c = 0; c < channels; c++) {
      planar.set(chData[c].subarray(offset, offset + frames), c * frames);
    }
    const audioData = new AudioData({
      format: 'f32-planar',
      sampleRate,
      numberOfFrames: frames,
      numberOfChannels: channels,
      timestamp: Math.round((offset / sampleRate) * 1e6),
      data: planar,
    });
    encoder.encode(audioData);
    audioData.close();
  }
}