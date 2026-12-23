import { GoogleGenAI } from '@google/genai';
import { supabaseAdmin } from '../supabase/admin';
import { CriticGeminiSchema } from '../marketing/types';
import type { CriticOutput, MarketingPost } from '../marketing/types';
import { formatPhotoVisionForPrompt, type PhotoVisionAnalysis } from '../media/photoVision';
import { formatGuardReport, inspectContentGuards } from './styleGuards';
import {
  formatBlogStyleReport,
  inspectBlogBodies,
  isSponsorshipExplicitlyTrue,
  applySponsorshipDisclosure,
} from './blogPipeline';
import { unpackNaverChannels } from './naverChannels';
import { resolvePublicUrl, textHasPlaceholderUrl } from '../media/placeholderUrl';

/**
 * 비평가 검수 에이전트 3 (Critic)
 * 
 * 카피라이터 에이전트가 작성한 원고 초안을 브랜드 가이드라인 및 검수 원칙에 맞춰 채점(100점 만점)합니다.
 * - 금칙어 검출 (워크스페이스별 forbidden_words)
 * - AI 기계적 말투 배제 ("~에 대해 알아보겠습니다", "첫째, 둘째" 등)
 * - 순수 정보 비율 검증 (독자에게 가치 있는 순수 정보가 80% 이상인지 확인)
 * 
 * 80점 미만일 시 감점 사유(critic_feedback) 및 구체적인 수정 지시사항을 리턴하여 재작성 루프를 동작시킵니다.
 */
export async function runCriticAgent(
  workspaceId: string,
  postDraft: Partial<MarketingPost>,
  options?: { photoAnalysis?: PhotoVisionAnalysis | null }
): Promise<CriticOutput> {
  const photoAnalysis = options?.photoAnalysis || null;

  // 1. 워크스페이스 정보 조회 (금칙어 확인용)
  const { data: workspace, error: workspaceError } = await supabaseAdmin
    .from('workspaces')
    .select('*')
    .eq('id', workspaceId)
    .single();

  if (workspaceError || !workspace) {
    throw new Error(`Workspace not found or failed to fetch: ${workspaceError?.message || 'Unknown error'}`);
  }

  const forbiddenWords = workspace.forbidden_words || [];
  const sponsored = isSponsorshipExplicitlyTrue(workspace as Record<string, unknown>);
  const seoContent = applySponsorshipDisclosure(postDraft.seo_content || '', sponsored);
  const unpacked = unpackNaverChannels(postDraft);
  const naverContent = applySponsorshipDisclosure(unpacked.blogBody || postDraft.naver_content || '', sponsored);
  const cafeContent = applySponsorshipDisclosure(postDraft.naver_cafe_content || unpacked.cafeBody || '', sponsored);

  // 2. 고밀도 데이터 검사를 위한 문자열 병합 (대소문자 구분 없음)
  const contentSnapshot = [
    postDraft.seo_title || '',
    seoContent,
    postDraft.threads_body || '',
    postDraft.threads_first_comment || '',
    postDraft.naver_title || '',
    naverContent,
    postDraft.naver_cafe_title || unpacked.cafeTitle,
    cafeContent,
    JSON.stringify(postDraft.card_slides || {}),
    JSON.stringify(postDraft.short_script || {}),
  ].join('\n');

  // 프로그램적으로 즉각적인 금칙어 하드 매칭 수행 (LLM 오판 방어)
  const violatedForbiddenWords: string[] = [];
  for (const word of forbiddenWords) {
    if (word && contentSnapshot.toLowerCase().includes(word.toLowerCase())) {
      violatedForbiddenWords.push(word);
    }
  }

  // 3. AI 말투 자가 검증 리스트 (LLM에 프롬프트 힌트로 주입)
  const aiCliches = [
    '알아보겠습니다',
    '첫걸음',
    '혁신적',
    '획기적',
    '마법 같은',
    '첫째로',
    '마지막으로',
    '결론적으로',
    '살펴보겠습니다',
    '해줍니다',
    '주었습니다',
    '힐링 요소',
    '매력 포인트',
    '랍니다',
    '공유해 드립니다',
    '자아내기에 충분',
    '적 있으신가요',
    '잘 아실 겁니다',
  ];
  const detectedCliches: string[] = [];
  for (const cliche of aiCliches) {
    if (contentSnapshot.includes(cliche)) {
      detectedCliches.push(cliche);
    }
  }

  const guardReport = inspectContentGuards({
    text: contentSnapshot,
    industry: workspace.industry,
    forbiddenWords,
    photoAnalysis,
    profileText: `${workspace.value_proposition || ''} ${workspace.name || ''}`,
  });
  const blogStyleReport = inspectBlogBodies({
    seoContent,
    naverContent,
    cafeContent,
    targetUrl: resolvePublicUrl(workspace.target_url),
    sponsored,
    industry: workspace.industry,
    valueProposition: workspace.value_proposition,
  });

  // 4. Gemini 호출 설정
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not defined in environment variables.');
  }

  const ai = new GoogleGenAI({ apiKey });
  const modelName = process.env.GEMINI_MODEL || 'gemini-3.5-flash';

  const systemInstruction = `
당신은 엄격하고 냉철한 시각을 가진 최고의 콘텐츠 에디터이자 마케팅 텍스트 비평가(Critic) 에이전트입니다.
브랜드 이미지와 마케팅 가치 훼손을 방지하기 위해 생성된 원고가 브랜드 가이드라인과 퀄리티 표준을 준수하는지 검수하여 100점 만점으로 평가합니다.

### 평가 원칙 및 감점 가이드라인:
1. **허위 과장 및 환각 주장 검출 (-30점 / 발견 시):** 고객사의 업종, 타겟 고객층, 가치 제안 및 핵심 소구점(${workspace.value_proposition}) 등의 기초 브랜드 환경 정보에서 밝히지 않은 허위 기능, 가짜 수치(과장된 매출 상승율 등), 지어낸 성공 스토리, 가상의 후기, 꾸며낸 가격 할인 정보 등의 허위 주장(환각 현상)이 발견될 경우, 즉시 -30점을 대폭 감점 처리하십시오.
2. **금칙어 사용 (-20점 / 발견 건당):** 브랜드 금칙어(${forbiddenWords.join(', ')})가 원고 내에 포함되어 있으면 예외 없이 무조건 대폭 감점하십시오.
3. **AI 상투적인 어휘 및 기계적 구조 (-10점 / 발견 건당):** 독자의 흥미를 떨어뜨리는 AI 클리셰 말투(예: "~에 대해 알아보겠습니다", "첫째로, 둘째로", "혁신적인", "비약적인", "첫걸음" 등)나 천편일률적인 서술 구조는 감점의 핵심 요인입니다.
   - **첫 문장 인사·질문 금지:** 본문 첫 문장에 "안녕하세요!", "반갑습니다!", "오늘은 ~ 이야기를 가져왔어요", "~적 있으신가요?", "잘 아실 겁니다" 등이 기재된 경우 무조건 감점하십시오. 블로그/가이드는 한 줄 결론이나 상황으로 시작해야 합니다.
   - **소제목 결론 표현 금지:** 소제목(H2, H3)이나 본문 내에 "글을 마치며", "결론적으로", "마무리하며" 같은 뻔하고 진부한 표현이 들어간 경우 즉시 감점하십시오.
   - **문미 어미 중복 금지:** 동일한 문장 끝맺음 어미가 연달아 2문장 연속 똑같이 끝날 경우 다양성 결여로 감점하십시오. 블로그·카드뉴스·숏폼 모두 동일합니다.
   - **공통 금지어:** "~해줍니다", "~주었습니다", "~랍니다", "공유해 드립니다", "자아내기에 충분", "힐링 요소", "매력 포인트"가 어느 채널에든 있으면 감점하고 불합격 처리하십시오.
   - **SEO 가이드:** seo_content는 공백 제외 1,200자 이상이며 도입, 증상/고민 체크, 진행 절차, 방문 전 확인사항, FAQ 3개 H2가 있어야 합니다.
   - **네이버 블로그:** naver_content는 공백 제외 1,000자 이상 정보형 구어체이며 카페 원고와 달라야 합니다.
   - **네이버 카페:** naver_cafe_content는 400~800자 커뮤니티 정보공유형이어야 하며 블로그 본문 복사는 불합격입니다.
   - 플레이스홀더 링크, 완치·치료 보장, 불필요한 원고료 문구가 있으면 불합격입니다.
   - **사진 일치:** 업로드 사진 facts/pricesOrRates에 없는 효능·보장·가격·조건을 단정하면 감점하십시오. uncertain 항목을 본문에 단정하면 확인 플래그로 올리고 불합격 처리하십시오.
   - **배경·훅 정합:** 카드 표지·hook_variants·1번 visual이 서로 다른 장면을 말하면 감점하십시오. 훅이 말하는 물건·손·실내 디테일과 visual이 다르거나, visual이 매장 간판·외관이면 불합격입니다. visual에 간판·로고·다른 상호 노출을 요구하면 감점하십시오.
   - **업종 민감 표현:** 의료·법률·부동산·가격/할인 표현은 프로필 금칙어 및 확인 플래그와 함께 검수하십시오.
4. **임의 시간 단정 및 문맥 불일치 검출 (-15점 / 발견 시):**
   - 브랜드 명세에 없는 구체적인 소요 시간(예: "3초 만에", "10초 만에" 등)을 임의로 날조했거나, 본문 주제(예: 원상복구 특약)와 브랜드 해결책(예: 특약 핵심 요약 및 조항 검토)이 어긋나서 1:1로 일관성 있게 일치하지 않는 경우 감점하십시오.
5. **오탈자 및 제휴 고지 누락 검수 (-10점 / 발견 시):**
   - 브랜드 고유 단어(이사, 청소, 인터넷, 보험, 렌탈 등)의 철자가 한 글자라도 틀렸거나 변형된 경우(예: 이샤, 정소, 인테넷 등) 감점하십시오.
   - 대가성/협찬 플래그가 명시적으로 true가 아닌데 대가성 고지 문구가 있으면 감점하고 불합격 처리하십시오. 플래그가 true가 아니면 고지 문구 누락으로 감점하지 마십시오. 현재 플래그: ${sponsored ? 'true' : 'false'}.
   - 병원·클리닉·부동산·법률·세무에서 실제 경험이 아닌 1인칭 후기나 확정 효능·가격·수익 표현이 있으면 불합격 처리하십시오.
6. **고전환 CTA 앵커 텍스트 검수 (-10점 / 발견 시):**
   - 마지막에 위치한 행동 촉구(CTA) 마크다운 링크의 앵커 텍스트가 단순히 \`[브랜드명 바로가기]\` 나 \`[링크]\` 등으로 건조하고 상투적으로 쓰여진 경우 감점하십시오. 구체적인 혜택과 행동을 담은 매혹적인 문구여야 합니다.
7. **네이버 채널 마크다운 기호 사용 검출 (-25점 / 발견 시):**
   - 네이버 블로그·카페 원고에 마크다운 기호가 있으면 감점하십시오. 링크는 실제 URL이 있을 때만 생(Raw) URL 한 줄로 두십시오.
8. **순수 정보 비율 검증 (독자 가치 만족도):** 블로그/가이드는 프로필에 있는 실제 특징이 본문의 중심인지 보십시오. 가이드 분량은 FAQ, 내원 전 체크리스트, 내원 준비물처럼 확인 가능한 안내로 채울 수 있습니다. 이론 나열·가상 후기·같은 꼬리말 반복으로 분량을 늘리면 불합격입니다. 광고 미사여구만 있고 확인 가능한 특징이 없으면 불합격(80점 미만) 처리하십시오.
   - **의료·재활:** 가이드 1,200자 이상, 블로그 1,000자 이상, 카페 400자 이상이어야 하며 완치·즉시 호전·확실한 효과 같은 과장·단정 표현이 있으면 불합격입니다.
9. **수정 지시사항 기술:** 점수가 80점 미만으로 불합격된 경우, 카피라이터가 해당 내용을 고쳐 합격선에 오를 수 있도록 감점 항목과 "이렇게 수정하라"는 명확한 수정 가이드라인(suggested_modifications)을 항목별로 꼼꼼하게 도출해 주십시오.
`;

  const prompt = `
### 브랜드 환경 정보
- 브랜드명: ${workspace.name}
- 업종: ${workspace.industry || '(없음)'}
- 타겟 고객층: ${workspace.target_audience}
- 브랜드 가치 제안: ${workspace.value_proposition}
- 설정된 금칙어 목록: [${forbiddenWords.join(', ')}]

### 프로그램 사전 검사 결과 (참고용)
${violatedForbiddenWords.length > 0 
  ? `- [경고] 금칙어 위반 검출: [${violatedForbiddenWords.join(', ')}] (반드시 감점 반영 요망)` 
  : '- 금칙어 검출 없음'
}
${detectedCliches.length > 0 
  ? `- [주의] 검출된 기계식 말투 의심 단어: [${detectedCliches.join(', ')}] (자연스러운 문장 검토 요망)` 
  : '- 기계식 상투 단어 검출 없음'
}
${formatGuardReport(guardReport)}
${formatBlogStyleReport(blogStyleReport)}

### 업로드 사진 Vision 추출 (facts만 사실, uncertain은 확인 보류)
"""
${formatPhotoVisionForPrompt(photoAnalysis)}
"""

### 검수 대상 원고 스냅샷
- 블로그 제목: ${postDraft.seo_title || '(비어있음)'}
- 블로그 본문 (SEO):
"""
${seoContent || '(비어있음)'}
"""
- 스레드 본문: ${postDraft.threads_body || '(비어있음)'}
- 스레드 첫 댓글: ${postDraft.threads_first_comment || '(비어있음)'}
- 카드뉴스 슬라이드 내용:
${JSON.stringify(postDraft.card_slides || {}, null, 2)}
- 숏폼 대본 내용:
${JSON.stringify(postDraft.short_script || {}, null, 2)}
- 네이버 포스트 제목: ${postDraft.naver_title || '(비어있음)'}
- 네이버 블로그 본문:
"""
${naverContent || '(비어있음)'}
"""
- 네이버 카페 제목: ${postDraft.naver_cafe_title || unpacked.cafeTitle || '(비어있음)'}
- 네이버 카페 본문:
"""
${cafeContent || '(비어있음)'}
"""

### 미션
위 검수 기준에 부합하도록 엄격하고 현실적인 채점(critic_score) 및 정성 비평 피드백을 수립하고, 정해진 responseSchema JSON 형태로 응답해 주십시오.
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
        console.log(`[GEMINI CALL] Trying model ${model} in critic... (retries left: ${retries - 1})`);
        response = await ai.models.generateContent({
          model: model,
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: CriticGeminiSchema,
            temperature: 0.2, // 비평은 일관되고 냉정해야 하므로 온도 낮게 설정
          },
        });
        if (response && response.text) {
          break; // 성공 시 내부 루프 탈출
        }
      } catch (err: any) {
        lastError = err;
        console.warn(`[GEMINI CALL ERROR] Model ${model} failed in critic (retries left: ${retries - 1}):`, err.message || err);
        retries--;
        if (retries > 0) {
          await sleep((3 - retries) * 1000); // 점진적 대기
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
    throw new Error('Received empty response from Gemini API for critic.');
  }

  try {
    const result = JSON.parse(responseText) as CriticOutput;
    const forbiddenHits = (forbiddenWords || []).filter((word: string) =>
      word && (contentSnapshot.toLowerCase().includes(word.toLowerCase()))
    );
    if (guardReport.failed || blogStyleReport.failed || forbiddenHits.length > 0 || textHasPlaceholderUrl(contentSnapshot)) {
      result.passed = false;
      result.score = Math.min(result.score ?? 0, 72);
      const extra = `${formatGuardReport(guardReport)}\n${formatBlogStyleReport(blogStyleReport)}`;
      result.feedback = `${result.feedback || ''}\n[공통 가드 검수]\n${extra}`.trim();
      result.suggested_modifications = `${result.suggested_modifications || ''}\n${extra}`.trim();
    }
    if ((result.score ?? 0) < 80) result.passed = false;
    return result;
  } catch (parseError: any) {
    throw new Error(`Failed to parse Critic JSON response: ${parseError.message}. Response was: ${responseText}`);
  }
}
export type { CriticOutput };
