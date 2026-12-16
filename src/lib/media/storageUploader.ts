import { supabaseAdmin } from '../supabase/admin';

/**
 * 생성된 카드뉴스 PNG 버퍼 배열을 Supabase Storage 'card-news' 버킷에 순차적으로 업로드하고,
 * 각 파일들의 Public URL 배열을 반환합니다.
 * 
 * 경로 구성: '{workspace_id}/{post_id}/slide-{index}.png'
 */
export async function uploadCardNewsImages(
  workspaceId: string,
  postId: string,
  buffers: Buffer[]
): Promise<string[]> {
  // 0. 'card-news' 버킷이 존재하는지 확인하고, 존재하지 않는다면 자동 자가치유 생성
  try {
    const { data: bucketData, error: bucketError } = await supabaseAdmin.storage.getBucket('card-news');
    if (bucketError || !bucketData) {
      console.log('[STORAGE] "card-news" bucket not found in storage. Creating a public bucket...');
      const { error: createError } = await supabaseAdmin.storage.createBucket('card-news', {
        public: true,
        allowedMimeTypes: ['image/png', 'image/jpeg'],
      });
      if (createError) {
        console.warn('[STORAGE] Non-fatal error while creating bucket:', createError.message);
      } else {
        console.log('[STORAGE] "card-news" public bucket created successfully.');
      }
    }
  } catch (err: any) {
    console.warn('[STORAGE] Non-fatal bucket pre-check error:', err.message || String(err));
  }

  const publicUrls: string[] = [];

  for (let i = 0; i < buffers.length; i++) {
    const buffer = buffers[i];
    const index = i + 1;
    const storagePath = `${workspaceId}/${postId}/slide-${index}.png`;

    // Supabase Storage 업로드
    const { error: uploadError } = await supabaseAdmin.storage
      .from('card-news')
      .upload(storagePath, buffer, {
        contentType: 'image/png',
        cacheControl: '3600',
        upsert: true, // 기존 파일이 있을 경우 덮어쓰기 허용
      });

    if (uploadError) {
      throw new Error(`[STORAGE UPLOAD ERROR] Failed to upload slide ${index}: ${uploadError.message}`);
    }

    // Public URL 획득
    const { data: publicUrlData } = supabaseAdmin.storage
      .from('card-news')
      .getPublicUrl(storagePath);

    if (!publicUrlData || !publicUrlData.publicUrl) {
      throw new Error(`[STORAGE URL ERROR] Failed to get public URL for slide ${index}`);
    }

    publicUrls.push(publicUrlData.publicUrl);
  }

  return publicUrls;
}

/**
 * 사용자가 올린 Base64 이미지 데이터 URL 배열을 Supabase Storage 'card-news' 버킷에 업로드하고,
 * 각 이미지의 Public URL 배열을 반환합니다.
 */
export async function uploadUserImages(
  workspaceId: string,
  postId: string,
  base64Images: string[]
): Promise<string[]> {
  const publicUrls: string[] = [];

  for (let i = 0; i < base64Images.length; i++) {
    const base64Str = base64Images[i];
    if (!base64Str) continue;

    const base64Data = base64Str.split(',')[1];
    const mimeType = base64Str.split(';')[0].split(':')[1] || 'image/jpeg';
    const ext = mimeType.split('/')[1] || 'jpg';
    
    const binaryStr = Buffer.from(base64Data, 'base64');
    const storagePath = `${workspaceId}/user-uploaded/${postId}-${i + 1}.${ext}`;

    const { error: uploadError } = await supabaseAdmin.storage
      .from('card-news')
      .upload(storagePath, binaryStr, {
        contentType: mimeType,
        cacheControl: '3600',
        upsert: true,
      });

    if (uploadError) {
      throw new Error(`[STORAGE USER UPLOAD ERROR] Failed to upload user image ${i + 1}: ${uploadError.message}`);
    }

    const { data: publicUrlData } = supabaseAdmin.storage
      .from('card-news')
      .getPublicUrl(storagePath);

    if (!publicUrlData || !publicUrlData.publicUrl) {
      throw new Error(`[STORAGE USER URL ERROR] Failed to get public URL for user image ${i + 1}`);
    }

    publicUrls.push(publicUrlData.publicUrl);
  }

  return publicUrls;
}
