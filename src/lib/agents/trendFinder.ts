import { GoogleGenAI } from '@google/genai';
import { supabaseAdmin } from '../supabase/admin';
import { TrendFinderGeminiSchema } from '../marketing/types';
import type { TrendFinderOutput, MarketingPost } from '../marketing/types';
import { resolvePublicUrl } from '../media/placeholderUrl';

/**
 * 트렌드 발굴 에이전트 1 (Trend Finder)
 * 
 * 특정 workspace_id의 브랜드 프로필(업종, 타겟층, 가치제안)과 최근 30개 발행 주제를 분석하여,
 * 중복되거나 지나치게 유사하지 않은 완전히 참신한 하나의 홍보 주제와 영문 슬러그를 도출합니다.
 */
export async function runTrendFinder(
  workspaceId: string,
  options: { insertIntoDb?: boolean } = { insertIntoDb: true }
): Promise<{
  topic: string;
  slug: string;
  reasoning: string;
  tone_type: '사례경고형' | '체크리스트형' | 'Q&A형' | '실제후기형';
  post?: MarketingPost;
}> {
  // 1. 브랜드 상세 정보 및 금칙어, 톤 로테이션 인덱스 조회
  const { data: workspace, error: workspaceError } = await supabaseAdmin
    .from('workspaces')
    .select('id, name, industry, target_audience, value_proposition, target_url, forbidden_words, tone_rotation_index')
    .eq('id', workspaceId)
    .single();

  if (workspaceError || !workspace) {
    throw new Error(`Workspace not found or failed to fetch: ${workspaceError?.message || 'Unknown error'}`);
  }

  // 2. 최근 30개 홍보글 주제 조회
  const { data: recentPosts, error: postsError } = await supabaseAdmin
    .from('marketing_posts')
    .select('topic, tone_type')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })
    .limit(30);

  if (postsError) {
    throw new Error(`Failed to fetch recent marketing posts: ${postsError.message}`);
  }

  const existingTopics = recentPosts?.map(p => p.topic) || [];

  // 3. 4가지 톤앤매너 로테이션 분석
  const rotation: Array<'사례경고형' | '체크리스트형' | 'Q&A형' | '실제후기형'> = [
    '사례경고형',
    '체크리스트형',
    'Q&A형',
    '실제후기형'
  ];
  
  // workspaces 테이블의 tone_rotation_index 필드 값을 기반으로 결정
  const toneIndex = workspace.tone_rotation_index || 0;
  const nextTone = rotation[toneIndex % rotation.length];

  // 4. Gemini API 설정 및 호출
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not defined in environment variables.');
  }

  const ai = new GoogleGenAI({ apiKey });
  const modelName = process.env.GEMINI_MODEL || 'gemini-3.5-flash';

  const systemInstruction = `
당신은 1인 기업 및 소상공인의 홍보 효율을 극대화하는 전문 AI 마케팅 리서처이자 트렌드 분석가 에이전트입니다.
브랜드의 업종, 타겟층, 핵심 소구점과 과거 다루었던 콘텐츠 주제들을 면밀히 분석하여, 브랜드의 아이덴티티와 방향성에 일치하면서도 완전히 새롭고 고객의 시선을 사로잡을 수 있는 '참신한 다음 홍보 주제(1개)'와 그에 대응하는 '영문 슬러그(slug)'를 발굴해 주십시오.

다음의 제약 사항을 반드시 엄수해 주십시오:
1. 이미 이전에 다루었던 주제(최근 30개 주제 목록)와 중복되거나 성격이 지나치게 유사한 주제는 엄격히 배제하십시오. 완전히 새로운 각도나 소재를 채택해야 합니다.
2. 브랜드가 금지한 단어(forbidden_words 목록)는 주제와 방향성 선정에서 연상되지 않도록 철저히 차단하십시오.
3. 생성된 영문 슬러그는 SEO 가이드 URL 경로(/guide/[workspaceSlug]/[postSlug])에 활용될 것이므로, 오직 '영문 소문자, 숫자, 하이픈(-)'의 조합이어야 합니다. 슬러그에 공백, 특수문자, 대문자, 한글이 섞여서는 안 됩니다.
4. 병원·재활·클리닉 업종이면 거실, 소파, 퇴근 후 홈케어, 골반 자가진단처럼 진료 현장과 무관한 주제를 고르지 마십시오. 내원 전 확인, 진료 절차, 운영 안내처럼 브랜드 업종에 맞는 주제만 고르십시오.
`;

  const prompt = `
### 브랜드 및 워크스페이스 정보
- 브랜드명: ${workspace.name}
- 업종: ${workspace.industry}
- 타겟 고객층: ${workspace.target_audience}
- 핵심 소구점 & 가치 제안:
"""
${workspace.value_proposition}
"""
- 홍보 대상 사이트: ${resolvePublicUrl(workspace.target_url) || '(없음)'}
- 배제해야 할 금칙어 목록: [${(workspace.forbidden_words || []).join(', ')}]

### 최근 발행된 30개 홍보 콘텐츠 주제 목록 (중복 절대 금지)
${existingTopics.length > 0 
  ? existingTopics.map((t, idx) => `${idx + 1}. ${t}`).join('\n') 
  : '- 이전 발행 내역 없음 (최초 발행)'
}

### 미션
위 정보를 바탕으로, 기존 주제들과 겹치지 않고 브랜드의 성장을 견인할 최적의 참신한 마케팅 주제 1개와 매력적인 영문 슬러그(slug)를 발굴해 정해진 responseSchema 형태로 응답하십시오.
`;

  let response;
  const modelsToTry = [modelName, 'gemini-1.5-flash', 'gemini-2.5-flash', 'gemini-3.5-flash-lite'];
  let lastError: any = null;

  // 지수 백오프 잠자기 헬퍼
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  for (const model of modelsToTry) {
    let retries = 3;
    while (retries > 0) {
      try {
        console.log(`[GEMINI CALL] Trying model ${model} in trendFinder... (retries left: ${retries - 1})`);
        response = await ai.models.generateContent({
          model: model,
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: TrendFinderGeminiSchema,
            temperature: 0.8,
          },
        });
        if (response && response.text) {
          break; // 성공 시 내부 루프 탈출
        }
      } catch (err: any) {
        lastError = err;
        console.warn(`[GEMINI CALL ERROR] Model ${model} failed in trendFinder (retries left: ${retries - 1}):`, err.message || err);
        retries--;
        if (retries > 0) {
          await sleep((3 - retries) * 1000); // 1초, 2초 점진적 대기
        }
      }
    }
    if (response && response.text) {
      break; // 성공 시 전체 탐색 루프 탈출
    }
  }

  if (!response || !response.text) {
    throw new Error(`모든 Gemini 모델 호출에 실패했습니다 (서버 부하 분산 적용 실패). 마지막 에러: ${lastError?.message || lastError}`);
  }

  const responseText = response.text;
  if (!responseText) {
    throw new Error('Received empty response from Gemini API.');
  }

  let result: TrendFinderOutput;
  try {
    result = JSON.parse(responseText) as TrendFinderOutput;
  } catch (parseError: any) {
    throw new Error(`Failed to parse Gemini JSON response: ${parseError.message}. Response was: ${responseText}`);
  }

  // 데이터 무결성 검증 및 소문자 정규화
  let cleanedSlug = result.slug.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-');
  if (cleanedSlug.startsWith('-')) cleanedSlug = cleanedSlug.substring(1);
  if (cleanedSlug.endsWith('-')) cleanedSlug = cleanedSlug.slice(0, -1);
  if (!cleanedSlug) {
    cleanedSlug = 'marketing-post';
  }

  // 5. 슬러그 고유성 검증 (동일 워크스페이스 내 슬러그 충돌 방지)
  let finalSlug = cleanedSlug;
  let isUnique = false;
  let attempts = 0;

  while (!isUnique && attempts < 5) {
    const { data: existingPost, error: checkError } = await supabaseAdmin
      .from('marketing_posts')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('slug', finalSlug)
      .maybeSingle();

    if (checkError) {
      throw new Error(`Database error while validating slug uniqueness: ${checkError.message}`);
    }

    if (!existingPost) {
      isUnique = true;
    } else {
      attempts++;
      const randomSuffix = Math.random().toString(36).substring(2, 6);
      finalSlug = `${cleanedSlug}-${randomSuffix}`;
    }
  }

  let post: MarketingPost | undefined;

  // 6. DB 저장 (insertIntoDb가 true인 경우 pending 상태로 새 행 생성)
  if (options.insertIntoDb) {
    const { data: newPost, error: insertError } = await supabaseAdmin
      .from('marketing_posts')
      .insert({
        workspace_id: workspaceId,
        status: 'pending',
        topic: result.topic,
        slug: finalSlug,
        tone_type: nextTone,
        revision_count: 0,
      })
      .select('*')
      .single();

    if (insertError) {
      throw new Error(`Failed to insert pending marketing post into database: ${insertError.message}`);
    }

    post = newPost as MarketingPost;
  }

  return {
    topic: result.topic,
    slug: finalSlug,
    reasoning: result.reasoning,
    tone_type: nextTone,
    post,
  };
}
export type { TrendFinderOutput };
