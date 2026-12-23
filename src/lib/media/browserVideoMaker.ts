import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { formatCoverHeadline } from './coverHeadline';
import { toSubtitleDisplayText, toTtsSpeechText } from './ttsPronunciation';
import { BGM_FADE_OUT_SEC, BGM_MIX_GAIN, resolveBgmSrc } from './bgmPresets';
import { isUserUploadedImageUrl, photorealFallbackPool } from './sceneImageFallbacks';

/**
 * 브라우저 자체 숏폼 영상 합성 엔진 (Browser-Side Short Video Maker with TTS Sync)
 * - WebCodecs (H.264 + AAC) + mp4-muxer 로 인스타/유튜브/틱톡 호환 표준 MP4를 생성합니다.
 * - WebCodecs 미지원 환경에서만 MediaRecorder (video/mp4 우선) 로 폴백합니다.
 * - OpenAI TTS 오디오를 씬 타임라인에 맞춰 믹싱하고, Ken Burns·자막과 동기화합니다.
 */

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
  const { cardImageUrls = [], scenes = [], brandName, theme = 'modern_dark', onProgress, ttsAudios, cardSlides, hookTitle, valueLine, industry } = options;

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
  const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  let recorder: MediaRecorder | null = null;
  let videoEncoder: VideoEncoder | null = null;
  let audioEncoder: AudioEncoder | null = null;
  let bgmSource: AudioBufferSourceNode | null = null;
  let bgmGain: GainNode | null = null;
  const loadedVideos: (HTMLVideoElement | null)[] = [];

  try {
    // AudioContext 즉시 활성화 시도 (크롬/사파리 미디어 보호 우회)
    try {
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
    } catch (e) {
      console.warn('[BROWSER VIDEO MAKER] Failed to auto-resume AudioContext:', e);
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

    // 4. 가상 캔버스 엘리먼트 생성
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D Context를 초기화할 수 없습니다.');
    }

    // 5. 카드뉴스 이미지 및 씬별 비디오 클립 로드
    const loadedImages: (HTMLImageElement | null)[] = [];
    onProgress?.('리소스 이미지·영상을 로드하는 중...');

    const photorealFlags: boolean[] = scenes.map(() => false);
    const fallbackPool = photorealFallbackPool(industry);

    for (let i = 0; i < scenes.length; i++) {
      const photorealUrl = (scenes[i].imageUrl || '').trim();
      const cardUrl = cardImageUrls.length > 0 ? cardImageUrls[i % cardImageUrls.length] : undefined;
      let loaded: HTMLImageElement | null = null;
      let usedPhotoreal = false;

      if (photorealUrl) {
        try {
          loaded = await loadImageWithTimeout(
            photorealUrl,
            photorealUrl.startsWith('data:') ? 15000 : 8000
          );
          usedPhotoreal = true;
        } catch (err: any) {
          console.warn(`[BROWSER VIDEO MAKER] Failed to load photoreal image ${i + 1}:`, err.message);
        }
      }
      if (!loaded && cardUrl) {
        try {
          loaded = await loadImageWithTimeout(cardUrl, 3000);
        } catch (err: any) {
          console.warn(`[BROWSER VIDEO MAKER] Failed to load slide image ${i + 1}:`, err.message);
        }
      }

      loadedImages.push(loaded);
      photorealFlags[i] = usedPhotoreal && !!loaded;

      const videoUrl = scenes[i]?.videoUrl;
      if (videoUrl) {
        try {
          const vid = await loadVideoWithTimeout(videoUrl, 8000);
          loadedVideos.push(vid);
          console.log(`[BROWSER VIDEO MAKER] Loaded scene video ${i + 1}.`);
        } catch (err: any) {
          console.warn(`[BROWSER VIDEO MAKER] Failed to load scene video ${i + 1}:`, err.message);
          loadedVideos.push(null);
        }
      } else {
        loadedVideos.push(null);
      }
    }

    // 후반 컷 이미지 누락 방어: 업종 실사 풀 순환 → 이전(또는 다른) 정상 컷 재사용
    for (let i = 0; i < scenes.length; i++) {
      if (loadedImages[i] || loadedVideos[i]) continue;

      for (let offset = 0; offset < fallbackPool.length; offset++) {
        const fallbackUrl = fallbackPool[(i + offset) % fallbackPool.length];
        try {
          const fallbackImg = await loadImageWithTimeout(fallbackUrl, 6000);
          loadedImages[i] = fallbackImg;
          photorealFlags[i] = true;
          console.warn(`[BROWSER VIDEO MAKER] Scene ${i + 1} filled from industry photoreal fallback pool.`);
          break;
        } catch (err: any) {
          console.warn(`[BROWSER VIDEO MAKER] Fallback image failed for scene ${i + 1}:`, err.message);
        }
      }

      if (!loadedImages[i]) {
        const reused = findReusableSceneImage(loadedImages, i);
        if (reused) {
          loadedImages[i] = reused;
          photorealFlags[i] = true;
          console.warn(`[BROWSER VIDEO MAKER] Scene ${i + 1} reused a previous valid scene image.`);
        }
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
      const canvasStream = canvas.captureStream(fps);
      const combinedStream = new MediaStream();
      canvasStream.getVideoTracks().forEach((track) => combinedStream.addTrack(track));
      audioDest.stream.getAudioTracks().forEach((track) => combinedStream.addTrack(track));

      const mimeType = pickMediaRecorderMp4Mime();
      console.log(`[BROWSER VIDEO MAKER] WebCodecs unavailable — MediaRecorder fallback: ${mimeType || '(browser default)'}`);

      const chunks: Blob[] = [];
      recorder = new MediaRecorder(
        combinedStream,
        mimeType && MediaRecorder.isTypeSupported(mimeType) ? { mimeType } : undefined
      );
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      recordingPromise = new Promise<Blob>((resolve, reject) => {
        if (!recorder) return reject(new Error('MediaRecorder가 초기화되지 않았습니다.'));
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: 'video/mp4' }));
        };
        recorder.onerror = (err) => reject(err);
      });
    }

    // 7. 타임라인 매핑 — WebCodecs는 가상 시계(0초 시작), MediaRecorder는 AudioContext 절대 시각
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }
    if (recorder && recorder.state !== 'recording') {
      recorder.start();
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

    let lastTriggeredSceneIdx = -1;

    // 상단 고정 후킹 헤드라인 (영상 전체 주제) — 흰/노랑 2줄 쇼츠 룩
    const overallTitle = (
      hookTitle ||
      scenes[0]?.subtitle ||
      (cardSlides && cardSlides[0]?.title) ||
      `${brandName} 마케팅 가이드`
    ).trim();
    const headlineLines = splitHookHeadline(overallTitle);

    // 장면별 쇼츠 자막 청크 사전 계산 (성우 호흡에 맞춰 12~15자 단위)
    const sceneSubtitleChunks: string[][] = scenes.map((s, idx) => {
      const fallback = cardSlides?.[idx]?.description || `${brandName}과 함께 성장하세요`;
      const narration = toSubtitleDisplayText((s.narration || '').trim() || fallback);
      return getShortSubtitleChunks(narration);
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

      const scene = scenes[currentSceneIdx];
      const image = loadedImages[currentSceneIdx];
      const videoEl = loadedVideos[currentSceneIdx];
      const prevImage = currentSceneIdx > 0 ? loadedImages[currentSceneIdx - 1] : null;
      const prevVideo = currentSceneIdx > 0 ? loadedVideos[currentSceneIdx - 1] : null;
      const sceneRange = sceneTimeRanges[currentSceneIdx];
      
      // 현재 활성화된 장면에 진입한 이후 흐른 시간 및 진행율 계산
      const timeInScene = Math.max(0, nowClock - sceneRange.startTime);
      const progressInScene = Math.min(1.0, timeInScene / sceneRange.duration);

      // 진척도 백분율 피드백
      const percent = Math.floor((frameIndex / totalFrames) * 100);
      onProgress?.(`장면 ${currentSceneIdx + 1}/${scenes.length} 영상 렌더링 중... (${percent}%)`);

      // fallback 브라우저 speechSynthesis 작동 제어 (음성 파일이 존재하지 않는 로컬 폴백 모드인 경우)
      if (!ttsAudios && currentSceneIdx !== lastTriggeredSceneIdx) {
        lastTriggeredSceneIdx = currentSceneIdx;
        if (typeof window !== 'undefined' && window.speechSynthesis) {
          try {
            window.speechSynthesis.cancel();
            const text = toTtsSpeechText(scene.narration || scene.subtitle);
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = 'ko-KR';
            utterance.rate = 1.0;
            window.speechSynthesis.speak(utterance);
          } catch (synthErr) {
            console.warn('[SPEECH SYNTHESIS ERROR]', synthErr);
          }
        }
      }

      const FADE_SEC = 0.35;
      const fadeLinear = Math.min(1, timeInScene / FADE_SEC);
      const fadeEase = 1 - Math.pow(1 - fadeLinear, 3); // ease-out
      const textSlideY = (1 - fadeEase) * 36;

      if (useWebCodecs) {
        const activeVid = loadedVideos[currentSceneIdx];
        if (activeVid && activeVid.duration && Number.isFinite(activeVid.duration) && activeVid.duration > 0) {
          await seekVideoElement(activeVid, timeInScene % activeVid.duration);
        }
      } else {
        syncSceneVideo(loadedVideos, currentSceneIdx, timeInScene);
      }

      // 레이아웃 영역 고정: 상단 배너 / 중앙 카드 / 하단 자막 완전 분리
      const CARD_SIZE = 900;
      const CARD_X = (width - CARD_SIZE) / 2;
      const CARD_Y = 420;
      const HEAD_Y1 = 210;
      const HEAD_Y2 = 285;
      const SUB_Y = 1550;
      const BRAND_BADGE_Y = 95;

      ctx.clearRect(0, 0, width, height);

      const isPhotoreal = photorealFlags[currentSceneIdx];
      const fullBleed = !!(videoEl || (isPhotoreal && image));
      const isLastScene = currentSceneIdx === scenes.length - 1;
      const sceneCopyLines = splitHookHeadline(
        (scene.subtitle || scene.narration || overallTitle).trim()
      );
      const lastSlideTitle = cardSlides?.[scenes.length - 1]?.title || '';
      const lastCopyLines = splitHookHeadline(
        lastSceneHeadline(scene, brandName, valueLine, lastSlideTitle)
      );

      const blurSrc = videoEl || image;
      if (fullBleed && (videoEl || image)) {
        ctx.save();
        const kenScale = videoEl ? 1.02 : 1.0 + progressInScene * 0.10;
        const panX = videoEl ? 0 : Math.sin(progressInScene * Math.PI) * 28;
        ctx.translate(width / 2 + panX, height / 2);
        ctx.scale(kenScale, kenScale);
        const cropAlign = !videoEl && isUserUploadedImageUrl(scenes[currentSceneIdx]?.imageUrl) ? 'center' : 'lower';
        drawMediaCover(ctx, (videoEl || image) as CanvasImageSource, 0, 0, width, height, cropAlign);
        ctx.restore();
      } else if (blurSrc) {
        ctx.save();
        ctx.filter = 'blur(28px) brightness(0.45)';
        drawMediaCover(ctx, blurSrc, width / 2, height / 2, width * 1.12, height * 1.12, isLastScene ? 'bottom' : 'center');
        ctx.restore();
      } else {
        drawThemeGradient(ctx, width, height, theme);
      }

      const overlayGrad = ctx.createLinearGradient(0, 0, 0, height);
      overlayGrad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
      overlayGrad.addColorStop(0.18, 'rgba(0, 0, 0, 0.15)');
      overlayGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.05)');
      overlayGrad.addColorStop(0.78, 'rgba(0, 0, 0, 0.35)');
      overlayGrad.addColorStop(1, 'rgba(0, 0, 0, 0.72)');
      ctx.fillStyle = overlayGrad;
      ctx.fillRect(0, 0, width, height);

      // ── 2층: 풀블리드가 아니면 중앙 카드 (마지막 장은 하단 CTA가 잘리지 않게 bottom 정렬) ──
      if (!fullBleed) {
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 48;
        ctx.shadowOffsetY = 18;
        ctx.fillStyle = '#0B1120';
        drawRoundRect(ctx, CARD_X, CARD_Y, CARD_SIZE, CARD_SIZE, 32);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        drawRoundRect(ctx, CARD_X, CARD_Y, CARD_SIZE, CARD_SIZE, 32);
        ctx.clip();

        if (fadeLinear < 1 && (prevVideo || prevImage)) {
          ctx.save();
          ctx.globalAlpha = 1 - fadeEase;
          drawSceneCardMedia(ctx, prevVideo, prevImage, CARD_X, CARD_Y, CARD_SIZE, 1, 0, isLastScene);
          ctx.restore();
        }

        ctx.save();
        ctx.globalAlpha = fadeEase;
        const kenScale = videoEl ? 1 : 1.0 + progressInScene * 0.10;
        const panX = videoEl ? 0 : Math.sin(progressInScene * Math.PI) * 22;
        drawSceneCardMedia(ctx, videoEl, image, CARD_X, CARD_Y, CARD_SIZE, kenScale, panX, isLastScene);
        ctx.restore();
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 3;
        drawRoundRect(ctx, CARD_X, CARD_Y, CARD_SIZE, CARD_SIZE, 32);
        ctx.stroke();
        ctx.restore();
      }

      // ── 최상단 고정 브랜드 배지 (줌인 영향 없음) ──
      if (brandName && brandName.trim()) {
        ctx.save();
        ctx.font = '800 38px "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
        const badgeLabel = brandName.trim();
        const badgePadX = 36;
        const badgeW = Math.min(width - 80, ctx.measureText(badgeLabel).width + badgePadX * 2);
        const badgeH = 64;
        const badgeX = (width - badgeW) / 2;
        const badgeY = BRAND_BADGE_Y - badgeH / 2;

        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 6;
        ctx.fillStyle = '#FFD600';
        drawRoundRect(ctx, badgeX, badgeY, badgeW, badgeH, badgeH / 2);
        ctx.fill();

        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        ctx.strokeStyle = '#1A1500';
        ctx.lineWidth = 3;
        drawRoundRect(ctx, badgeX, badgeY, badgeW, badgeH, badgeH / 2);
        ctx.stroke();

        ctx.fillStyle = '#111111';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeLabel, width / 2, BRAND_BADGE_Y);
        ctx.restore();
      }

      // ── 상단 헤드라인: 고정 좌표 + 등장 시 아래에서 위로 ease-out ──
      ctx.save();
      ctx.globalAlpha = fadeEase;
      ctx.translate(0, textSlideY);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetX = 3;
      ctx.shadowOffsetY = 4;

      const HEAD_MAX_W = 960;
      const fontFamily = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
      const copyLines = isLastScene ? lastCopyLines : fullBleed ? sceneCopyLines : headlineLines;
      copyLines.forEach((line, idx) => {
        const y = idx === 0 ? HEAD_Y1 : HEAD_Y2;
        let fontSize = 52;
        ctx.font = `900 ${fontSize}px ${fontFamily}`;
        while (fontSize > 44 && ctx.measureText(line).width > HEAD_MAX_W) {
          fontSize -= 1;
          ctx.font = `900 ${fontSize}px ${fontFamily}`;
        }
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 10;
        ctx.strokeText(line, width / 2, y);
        ctx.fillStyle = idx === 0 ? '#FFFFFF' : '#FFD600';
        ctx.fillText(line, width / 2, y);
      });
      ctx.restore();

      // ── 하단 자막: 첫 어절 골드, 나머지 흰색 ──
      const subChunks = sceneSubtitleChunks[currentSceneIdx] || [''];
      const chunkIdx = Math.min(
        subChunks.length - 1,
        Math.max(0, Math.floor(progressInScene * subChunks.length))
      );
      const activeText = subChunks[chunkIdx] || '';

      if (activeText) {
        ctx.save();
        ctx.globalAlpha = fadeEase;
        ctx.translate(0, textSlideY);
        drawHighlightedSubtitle(ctx, activeText, width / 2, SUB_Y, width);
        ctx.restore();
      }

      // 얇은 하단 진행 바
      ctx.save();
      const progressX = 120;
      const progressY = 1860;
      const progressW = 840;
      const progressH = 6;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      drawRoundRect(ctx, progressX, progressY, progressW, progressH, 3);
      ctx.fill();
      const filledWidth = ((frameIndex + 1) / totalFrames) * progressW;
      ctx.fillStyle = '#FFFFFF';
      drawRoundRect(ctx, progressX, progressY, filledWidth, progressH, 3);
      ctx.fill();
      ctx.restore();

      if (useWebCodecs && videoEncoder && videoEncoder.state === 'configured') {
        while (videoEncoder.encodeQueueSize > 8) {
          await new Promise<void>((resolve) => {
            videoEncoder!.ondequeue = () => resolve();
          });
        }
        const timestamp = frameIndex * frameDurationUs;
        const frame = new VideoFrame(canvas, {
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
    
    if (!ttsAudios && typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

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
        recorder.stop();
      }
      if (!recordingPromise) {
        throw new Error('영상 인코더를 초기화하지 못했습니다.');
      }
      finalVideoBlob = await recordingPromise;
      if (finalVideoBlob.type !== 'video/mp4') {
        finalVideoBlob = new Blob([finalVideoBlob], { type: 'video/mp4' });
      }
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
      loadedVideos.forEach((v) => {
        if (!v) return;
        try {
          v.pause();
          v.removeAttribute('src');
          v.load();
        } catch (_) {}
      });
    } catch (_) {}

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
      if (audioCtx && audioCtx.state !== 'closed') {
        await audioCtx.close();
      }
    } catch (closeErr) {
      console.warn('[AUDIO CONTEXT CLOSE ERROR IN FINALLY]', closeErr);
    }
  }
}

/**
 * CORS 오류 대비 타임아웃 적용 이미지 로더
 */
function loadVideoWithTimeout(url: string, timeoutMs: number): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';
    video.preload = 'auto';
    video.setAttribute('playsinline', 'true');

    const timer = setTimeout(() => {
      video.src = '';
      reject(new Error('Video loading timed out.'));
    }, timeoutMs);

    video.onloadeddata = () => {
      clearTimeout(timer);
      resolve(video);
    };
    video.onerror = () => {
      clearTimeout(timer);
      reject(new Error('Video failed to load.'));
    };
    video.src = url;
    video.load();
  });
}

function drawMediaCover(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  cx: number,
  cy: number,
  boxW: number,
  boxH: number,
  alignY: 'center' | 'bottom' | 'lower' = 'center'
) {
  const sw = (source as HTMLVideoElement).videoWidth || (source as HTMLImageElement).width || boxW;
  const sh = (source as HTMLVideoElement).videoHeight || (source as HTMLImageElement).height || boxH;
  const r = sw / Math.max(1, sh);
  const boxR = boxW / boxH;
  let dw = boxW;
  let dh = boxH;
  if (r > boxR) {
    dw = boxH * r;
    dh = boxH;
  } else {
    dw = boxW;
    dh = boxW / r;
  }
  const dx = cx - dw / 2;
  let dy = cy - dh / 2;
  if (alignY === 'bottom') {
    dy = cy + boxH / 2 - dh;
  } else if (alignY === 'lower') {
    const overflow = Math.max(0, dh - boxH);
    dy = cy - dh / 2 + overflow * 0.28;
  }
  ctx.drawImage(source, dx, dy, dw, dh);
}

function drawSceneCardMedia(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement | null,
  image: HTMLImageElement | null,
  cardX: number,
  cardY: number,
  cardSize: number,
  scale: number,
  panX: number,
  alignBottom = false
) {
  const source = video || image;
  if (!source) return;
  ctx.translate(cardX + cardSize / 2 + panX, cardY + cardSize / 2);
  ctx.scale(scale, scale);
  drawMediaCover(ctx, source, 0, 0, cardSize, cardSize, alignBottom ? 'bottom' : 'center');
}

function syncSceneVideo(
  videos: (HTMLVideoElement | null)[],
  activeIdx: number,
  timeInScene: number
) {
  videos.forEach((v, idx) => {
    if (!v) return;
    if (idx === activeIdx) {
      if (v.paused) {
        v.play().catch(() => {});
      }
      if (v.duration && Number.isFinite(v.duration) && v.duration > 0) {
        const target = timeInScene % v.duration;
        if (Math.abs(v.currentTime - target) > 0.35) {
          try { v.currentTime = target; } catch (_) {}
        }
      }
    } else if (!v.paused) {
      v.pause();
    }
  });
}

function drawHighlightedSubtitle(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  canvasWidth: number
) {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return;

  const fontFamily = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  const maxW = canvasWidth * 0.86;
  let fontSize = 58;

  const applyFont = () => {
    ctx.font = `900 ${fontSize}px ${fontFamily}`;
  };
  const gapFor = () => Math.max(10, fontSize * 0.28);
  const measureLine = (ws: string[]) => {
    applyFont();
    if (ws.length === 0) return 0;
    const gap = gapFor();
    return ws.reduce((sum, w) => sum + ctx.measureText(w).width, 0) + gap * (ws.length - 1);
  };

  applyFont();
  while (fontSize > 40 && measureLine(words) > maxW) {
    fontSize -= 2;
  }

  let lines: string[][] = [words];
  if (measureLine(words) > maxW && words.length >= 2) {
    let splitAt = Math.ceil(words.length / 2);
    for (let i = 1; i < words.length; i++) {
      const left = words.slice(0, i);
      const right = words.slice(i);
      if (measureLine(left) <= maxW && measureLine(right) <= maxW) {
        splitAt = i;
        break;
      }
    }
    lines = [words.slice(0, splitAt), words.slice(splitAt)].filter((l) => l.length > 0);
    while (fontSize > 32 && lines.some((l) => measureLine(l) > maxW)) {
      fontSize -= 2;
    }
  }

  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 5;
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = Math.max(8, Math.round(fontSize * 0.17));
  ctx.textAlign = 'left';

  const lineGap = fontSize + 16;
  const startY = lines.length === 1 ? y : y - lineGap / 2;

  lines.forEach((ws, lineIdx) => {
    applyFont();
    const gap = gapFor();
    const widths = ws.map((w) => ctx.measureText(w).width);
    const total = widths.reduce((a, b) => a + b, 0) + gap * (ws.length - 1);
    let x = centerX - total / 2;
    const ly = startY + lineIdx * lineGap;
    ws.forEach((word, i) => {
      ctx.strokeText(word, x, ly);
      ctx.fillStyle = lineIdx === 0 && i === 0 ? '#FFD600' : '#FFFFFF';
      ctx.fillText(word, x, ly);
      x += widths[i] + gap;
    });
  });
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

function findReusableSceneImage(
  images: (HTMLImageElement | null)[],
  currentIdx: number
): HTMLImageElement | null {
  for (let i = currentIdx - 1; i >= 0; i--) {
    if (images[i]) return images[i];
  }
  for (let i = currentIdx + 1; i < images.length; i++) {
    if (images[i]) return images[i];
  }
  return null;
}

function loadImageWithTimeout(url: string, timeoutMs: number): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous'; // CORS 우회용 설정 필수
    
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

/**
 * 테마 그라데이션 배경 생성기 (폴백 작동 시 수려함 제공)
 */
function drawThemeGradient(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  theme: string
) {
  let grad = ctx.createLinearGradient(0, 0, 0, height);
  
  if (theme === 'clean_light') {
    grad.addColorStop(0, '#f8fafc');
    grad.addColorStop(0.5, '#e0f2fe');
    grad.addColorStop(1, '#f1f5f9');
  } else if (theme === 'emerald_pro') {
    grad.addColorStop(0, '#022c22');
    grad.addColorStop(0.5, '#064e3b');
    grad.addColorStop(1, '#020617');
  } else if (theme === 'warm_editorial') {
    grad.addColorStop(0, '#271c19');
    grad.addColorStop(0.5, '#1e1310');
    grad.addColorStop(1, '#120b09');
  } else {
    // modern_dark (default)
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.5, '#1e1b4b');
    grad.addColorStop(1, '#020617');
  }
  
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

/**
 * 둥근 사각형 그리기 헬퍼
 */
function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * 상단 후킹 헤드라인을 쇼츠용 2줄(흰/노랑)로 어절 단위 분할 — 글자 중간 자르기 없음
 */
function splitHookHeadline(title: string): string[] {
  const clean = title.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return ['지금 바로 확인하세요'];

  const bySep = clean.split(/\s*[|/·•]\s*/).map((s) => s.trim()).filter(Boolean);
  if (bySep.length >= 2) {
    return [bySep[0], bySep.slice(1).join(' ')];
  }

  const words = clean.split(' ').filter(Boolean);
  if (words.length === 1) {
    if (clean.length <= 16) return [clean, '지금 바로 확인하세요'];
    return [clean];
  }

  const target = Math.max(10, Math.ceil(clean.length / 2));
  let line1 = words[0];
  let i = 1;
  while (i < words.length - 1 && `${line1} ${words[i]}`.length <= target) {
    line1 = `${line1} ${words[i]}`;
    i++;
  }
  const line2 = words.slice(i).join(' ').trim();
  if (!line2) return [line1, '지금 바로 확인하세요'];
  return [line1, line2];
}

/**
 * 성우 대사를 공백 어절 단위로 묶어 한 프레임 10~18자, 최소 2어절로 분할.
 * "수 있거든요."처럼 짧은 꼬리는 앞 프레임에 병합한다.
 */
function getShortSubtitleChunks(text: string): string[] {
  const clean = text.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return [''];

  const words = clean.split(' ').filter(Boolean);
  const chunks: string[] = [];
  let current = '';

  const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    const nextWords = wordCount(next);
    // 한 프레임 10~18자, 최소 2어절을 채울 때까지 이어 붙임
    if (next.length <= 18 && (next.length < 10 || nextWords < 2 || next.length <= 16)) {
      current = next;
      continue;
    }
    if (next.length <= 18) {
      current = next;
      continue;
    }
    if (current && wordCount(current) >= 2 && current.length >= 10) {
      chunks.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) chunks.push(current);

  // 짧은 꼬리("수 있거든요.")는 앞 프레임에 병합
  for (let i = chunks.length - 1; i >= 1; i--) {
    const w = wordCount(chunks[i]);
    const tooShort = w < 2 || chunks[i].length < 10;
    if (!tooShort) continue;
    chunks[i - 1] = `${chunks[i - 1]} ${chunks[i]}`;
    chunks.splice(i, 1);
  }

  return chunks.length > 0 ? chunks : [clean];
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

function pickMediaRecorderMp4Mime(): string | undefined {
  const candidates = [
    'video/mp4;codecs=avc1.4d002a,mp4a.40.2',
    'video/mp4;codecs=avc1.42001f,mp4a.40.2',
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4',
  ];
  for (const mime of candidates) {
    try {
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
        return mime;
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

function seekVideoElement(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      video.removeEventListener('seeked', finish);
      resolve();
    };

    if (!Number.isFinite(time)) {
      finish();
      return;
    }

    const maxT = Number.isFinite(video.duration) && video.duration > 0 ? video.duration - 0.001 : time;
    const clamped = Math.max(0, Math.min(time, maxT));
    if (Math.abs(video.currentTime - clamped) < 0.025) {
      finish();
      return;
    }

    const timer = window.setTimeout(finish, 160);
    video.addEventListener('seeked', () => {
      window.clearTimeout(timer);
      finish();
    });
    try {
      video.pause();
      video.currentTime = clamped;
    } catch (_) {
      window.clearTimeout(timer);
      finish();
    }
  });
}
