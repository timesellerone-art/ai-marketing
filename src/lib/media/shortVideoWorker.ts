import type { ShortScript } from '../marketing/types';

/**
 * 워크스페이스의 plan_tier가 'pro'일 경우,
 * 카드뉴스 이미지 Public URL 배열과 숏폼 스크립트를 외부 FFmpeg/TTS 워커 웹훅으로 전송하여
 * 표준 MP4 (H.264 + AAC, fast-start moov) 비동기 동영상 합성을 요청합니다.
 * 
 * SHORT_VIDEO_WORKER_URL 환경변수가 설정되어 있지 않거나 요청 중 오류 발생 시, 
 * 파이프라인 흐름 전체를 중단시키지 않고 안전하게 스킵 및 로그만 기록하도록 구성되어 있습니다.
 */
export async function requestShortVideoGeneration(params: {
  workspaceId: string;
  postId: string;
  cardImageUrls: string[];
  shortScript: ShortScript;
}): Promise<void> {
  const { workspaceId, postId, cardImageUrls, shortScript } = params;
  
  const workerUrl = process.env.SHORT_VIDEO_WORKER_URL;

  if (!workerUrl) {
    console.log(
      `[SHORT VIDEO WORKER] SHORT_VIDEO_WORKER_URL is not configured. Skipping video generation request for post ID: ${postId}.`
    );
    return;
  }

  try {
    console.log(`[SHORT VIDEO WORKER] Dispatching asynchronous short video generation request for post ID: ${postId}...`);

    const response = await fetch(workerUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        workspace_id: workspaceId,
        post_id: postId,
        image_urls: cardImageUrls,
        script: shortScript,
        output_format: 'mp4',
        video_codec: 'h264',
        audio_codec: 'aac',
        mime_type: 'video/mp4',
        fast_start: true,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(
        `[SHORT VIDEO WORKER ERROR] Failed request to external worker. Status: ${response.status}, Details: ${errorText}`
      );
      return;
    }

    console.log(`[SHORT VIDEO WORKER SUCCESS] Asynchronous short video synthesis requested successfully for post ID: ${postId}.`);
  } catch (error: any) {
    console.error(
      `[SHORT VIDEO WORKER EXCEPTION] Network or unexpected error occurred: ${error.message || String(error)}`
    );
    // 에러를 던지지 않고 안전하게 마감하여 카드뉴스 발행 흐름이 깨지지 않도록 처리합니다.
  }
}
export type { ShortScript };
