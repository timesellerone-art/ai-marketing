import { supabaseAdmin } from '../supabase/admin';

/**
 * Meta Threads Graph API 퍼블리셔
 * 
 * 1. workspaces와 연계된 'threads' 소셜 계정 토큰을 조회합니다.
 * 2. Threads Graph API를 활용해 메인 본문(threadsBody)을 업로드하고 컨테이너를 게시합니다.
 * 3. 게시 성공 시 발급받은 Threads Post ID를 기반으로, 대댓글 형태의 첫 댓글(threadsFirstComment)을 연동 발행합니다.
 */
export async function publishToThreads(params: {
  workspaceId: string;
  threadsBody: string;
  threadsFirstComment: string;
}): Promise<string | undefined> {
  const { workspaceId, threadsBody, threadsFirstComment } = params;

  // 1. 소셜 계정 조회
  const { data: socialAccount, error } = await supabaseAdmin
    .from('social_accounts')
    .select('*')
    .eq('workspace_id', workspaceId)
    .eq('platform', 'threads')
    .eq('is_connected', true)
    .maybeSingle();

  if (error || !socialAccount) {
    console.warn(`[THREADS PUBLISHER] No connected Threads account found for workspace ${workspaceId}. Skipping Threads.`);
    return undefined;
  }

  const { access_token, platform_user_id, account_name } = socialAccount;

  // Mock / 개발 환경 가드
  if (access_token.startsWith('mock_')) {
    console.log(`[THREADS PUBLISHER] Mock publication triggered for Threads: "${threadsBody.substring(0, 30)}..."`);
    // 댓글 발행 시연 시뮬레이션 로그
    console.log(`[THREADS PUBLISHER] Mock first comment published: "${threadsFirstComment.substring(0, 30)}..."`);
    return `https://www.threads.net/@mock_user/post/mock_threads_id`;
  }

  try {
    console.log(`[THREADS] Creating text post container for Threads user ${platform_user_id}...`);
    
    // 2.1 메인 포스트 미디어 컨테이너 생성
    const mainContainerRes = await fetch(`https://graph.threads.net/v1.0/${platform_user_id}/threads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        media_type: 'TEXT',
        text: threadsBody,
        access_token,
      }),
    });

    if (!mainContainerRes.ok) {
      throw new Error(`Threads main container creation failed: ${await mainContainerRes.text()}`);
    }

    const { id: mainContainerId } = await mainContainerRes.json();

    // 2.2 메인 포스트 컨테이너 게시 (Publish)
    console.log(`[THREADS] Publishing main container ${mainContainerId}...`);
    const publishMainRes = await fetch(`https://graph.threads.net/v1.0/${platform_user_id}/threads_publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        creation_id: mainContainerId,
        access_token,
      }),
    });

    if (!publishMainRes.ok) {
      throw new Error(`Threads main post publish failed: ${await publishMainRes.text()}`);
    }

    const { id: mainPostId } = await publishMainRes.json();
    const threadsPostUrl = `https://www.threads.net/t/${mainPostId}`;
    console.log(`[THREADS SUCCESS] Main post published: ${threadsPostUrl}`);

    // 3. 첫 댓글( threadsFirstComment )을 해당 메인 포스트의 댓글 컨테이너로 등록 및 발행
    if (threadsFirstComment) {
      console.log(`[THREADS] Creating reply/comment container for post ${mainPostId}...`);

      const commentContainerRes = await fetch(`https://graph.threads.net/v1.0/${platform_user_id}/threads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          media_type: 'TEXT',
          text: threadsFirstComment,
          reply_to_id: mainPostId, // 메인 포스트 아래 댓글로 매핑
          access_token,
        }),
      });

      if (!commentContainerRes.ok) {
        console.error(`[THREADS WARNING] Reply container creation failed: ${await commentContainerRes.text()}`);
      } else {
        const { id: commentContainerId } = await commentContainerRes.json();

        console.log(`[THREADS] Publishing reply container ${commentContainerId}...`);
        const publishCommentRes = await fetch(`https://graph.threads.net/v1.0/${platform_user_id}/threads_publish`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            creation_id: commentContainerId,
            access_token,
          }),
        });

        if (!publishCommentRes.ok) {
          console.error(`[THREADS WARNING] Reply publish failed: ${await publishCommentRes.text()}`);
        } else {
          console.log(`[THREADS SUCCESS] First comment/reply published successfully under post ${mainPostId}`);
        }
      }
    }

    return threadsPostUrl;
  } catch (err: any) {
    console.error(`[THREADS PUBLISHER EXCEPTION] ${err.message || err}`);
    throw err;
  }
}
