import { GoogleGenAI } from '@google/genai';
import { supabaseAdmin } from '../supabase/admin';
import { CopywriterGeminiSchema } from '../marketing/types';
import type { CopywriterOutput, MarketingPost } from '../marketing/types';
import { clampCoverTitle } from '../media/coverHeadline';
import { dropDefaultExcludedSlides, normalizeEditorialCardDeck } from '../media/cardDisplay';
import { formatPhotoVisionForPrompt, type PhotoVisionAnalysis } from '../media/photoVision';
import { COMMON_STYLE_PROMPT_RULES, resolveIndustryFamily } from './styleGuards';
import {
  BLOG_FEW_SHOT_EXAMPLES,
  BLOG_STRUCTURE_PROMPT_RULES,
  blogStyleWarning,
  inspectBlogBodies,
  isSponsorshipExplicitlyTrue,
  finalizeBlogBody,
  countCharsNoSpace,
  GUIDE_MIN_CHARS,
} from './blogPipeline';
import { resolvePublicUrl, stripPlaceholderUrls } from '../media/placeholderUrl';

/**
 * 카피라이터 에이전트 2 (Copywriter)
 * 
 * 주어진 주제(topic), 톤앤매너(tone_type) 및 브랜드 정보에 기반하여
 * ① 가이드 블로그 원고(SEO) ② 스레드 원고 ③ 카드뉴스 내용 ④ 숏폼 대본 ⑤ 네이버 블로그/카페 원고를 JSON 구조로 동시 생성합니다.
 * 비평가 에이전트(Critic)의 재작성 피드백이 존재하는 경우, 이를 철저히 반영하여 원고를 리팩토링합니다.
 */
export async function runCopywriter(params: {
  workspaceId: string;
  topic: string;
  toneType: '사례경고형' | '체크리스트형' | 'Q&A형' | '실제후기형';
  criticFeedback?: string;
  previousDraft?: Partial<MarketingPost>;
  photoAnalysis?: PhotoVisionAnalysis | null;
}): Promise<CopywriterOutput & { blog_style_warning?: string }> {
  const { workspaceId, topic, toneType, criticFeedback, previousDraft, photoAnalysis } = params;

  // 1. 브랜드 가이드라인 및 타겟 정보 조회
  const { data: workspace, error: workspaceError } = await supabaseAdmin
    .from('workspaces')
    .select('*')
    .eq('id', workspaceId)
    .single();

  if (workspaceError || !workspace) {
    throw new Error(`Workspace not found or failed to fetch: ${workspaceError?.message || 'Unknown error'}`);
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not defined in environment variables.');
  }

  const ai = new GoogleGenAI({ apiKey });
  // 숏폼 대본/장면 요약 생성을 수행하는 카피라이팅 에이전트는 최저가 경량 모델인 gemini-3.5-flash-lite로 고정합니다.
  const modelName = 'gemini-3.5-flash-lite';

  const sponsored = isSponsorshipExplicitlyTrue(workspace as Record<string, unknown>);

  // 2. 톤앤매너별 가이드라인 매핑 (카드·숏폼·스레드 전용. 블로그/가이드는 고정 구조)
  let toneGuideline = '';
  switch (toneType) {
    case '사례경고형':
      toneGuideline = `
- **사례경고형 스타일 (카드·숏폼·스레드만):** 실제 발생하기 쉬운 실수나 오해를 짧게 짚으십시오. 프로필에 없는 실패 사례를 지어내지 마십시오.
- seo_content, naver_content, naver_cafe_content에는 이 톤의 경고 도입을 쓰지 말고, 채널별 고정 구조를 따르십시오.
`;
      break;
    case '체크리스트형':
      toneGuideline = `
- **체크리스트형 스타일 (카드·숏폼·스레드만):** 프로필에 있는 확인 포인트를 짧은 항목으로 정리할 수 있습니다.
- seo_content는 가이드 필수 H2 구조를 따르고, naver_content와 naver_cafe_content는 각 채널 분량·톤을 따르십시오.
`;
      break;
    case 'Q&A형':
      toneGuideline = `
- **Q&A형 스타일 (카드·숏폼·스레드만):** 타겟이 물을 법한 질문에 프로필 사실로만 답하십시오.
- seo_content만 FAQ Q/A를 쓰고, 도입은 질문으로 시작하지 마십시오. 카페 원고는 커뮤니티 질문형 톤을 허용합니다.
`;
      break;
    case '실제후기형':
      toneGuideline = `
- **실제후기형 스타일 (카드·숏폼·스레드만):** 프로필과 사진 facts에 있는 특징만 담백하게 전하십시오. 가상 후기나 전후 대비를 만들지 마십시오.
- seo_content, naver_content, naver_cafe_content에도 같은 사실만 쓰고, 채널별 구조를 따르십시오.
`;
      break;
  }

  // 3. 금칙어 및 AI 말투 감점 요소 정의
  const forbiddenList = workspace.forbidden_words || [];
  const systemInstruction = `
당신은 1인 기업과 소상공인 브랜드의 성공을 지원하기 위해 배정된 수석 AI 카피라이팅 에이전트입니다.
사용자가 설정한 고유 브랜드 환경 정보와 타겟층의 니즈를 정밀 분석하여, 마케팅 자동화에 적합한 최상의 고품질 홍보 콘텐츠를 제작합니다.

### [필독] 절대 엄수할 카피라이팅 규칙 및 문체 설정:

1. **하드코딩된 B2B 마케팅 템플릿 완전 배제 및 삭제**:
   - 기존의 B2B 스타트업 마케팅 전용 페르소나나 "광고비 가성비 마케팅", "유기적 마케팅(Organic Marketing)", "자율형 AI 에이전트 마케터", "10배 트래픽 폭발", "스마트 시대가 열렸습니다" 같은 상투적이고 하드코딩된 로봇 같은 문구는 **모두 완전히 삭제하고 단 한 번도 삽입하지 마십시오**.
   - 오직 사용자가 입력한 브랜드 데이터(브랜드명: ${workspace.name}, 업종: ${workspace.industry}, 타겟 고객: ${workspace.target_audience}, 가치 제안: ${workspace.value_proposition})에 입각하여 해당 타겟 독자가 실제로 흥미를 가질 만한 실생활 주제와 관점으로만 글을 집필하십시오.

2. **채널별 원고 구조**:
${BLOG_STRUCTURE_PROMPT_RULES}
${BLOG_FEW_SHOT_EXAMPLES}

3. **분량**:
   - \`seo_content\`는 공백 제외 1,200~1,800자.
   - \`naver_content\`는 공백 제외 1,000~1,800자.
   - \`naver_cafe_content\`는 공백 제외 400~800자이며 블로그 본문을 복사하지 마십시오.
   - 프로필에 없는 효능·가격·완치·후기로 분량을 채우지 마십시오.
   - 공식 URL이 없으면 링크 문장 자체를 쓰지 마십시오. 현재 공식 URL: ${resolvePublicUrl(workspace.target_url) || '(없음)'}.
${resolveIndustryFamily(workspace.industry) === 'clinic' ? `   - 의료·재활(${workspace.name}) 원고는 가이드 1,200자 이상, 블로그 1,000자 이상, 카페 400자 이상을 반드시 채우십시오.
   - 분량은 꼬리말 반복 없이 FAQ, 내원 전 체크리스트, 내원 준비물, 진료 절차로 채우십시오.
   - 완치, 즉시 호전, 확실한 효과, 최고, 100%처럼 과장·단정 표현은 쓰지 마십시오.` : ''}

4. **번역투 및 AI 클리셰 완전 금지**:
   - 절대 사용하지 말아야 할 부자연스러운 문구: "~하는 시대가 열렸습니다", "~를 권장해 드립니다", "~의 비밀을 누설해 드립니다", "~첫걸음으로", "革新(혁신)", "압도적", "완벽한 솔루션", "마법 같은", "혁신적인", "획기적인", "비약적인" 등.
   - 이러한 수식어 대신 사실(Fact)과 정량적인 유용함 위주로 담담하고 세련되게 이야기해 주십시오.

5. **자연스러운 구어체·호흡 (전 채널 공통)**:
   - 블로그, 카드뉴스, 숏폼, 스레드, 네이버 원고 모두 친구나 팔로워에게 말하듯 구어체(\`~해요\`, \`~거든요\`, \`~죠?\`)를 쓰고, 숨 쉬는 지점에 쉼표(,)를 넣으십시오.
   - "~해줍니다", "~주었습니다", "~랍니다", "공유해 드립니다", "자아내기에 충분", "힐링 요소", "매력 포인트", "~하셨나요?", "~적 있으신가요?", "잘 아실 겁니다", "~좋아요." 같은 AI·문어체 표현은 쓰지 마십시오.

6. **철저한 금칙어 마스킹 (100% 무조건 회피)**:
   - 사용자 설정 금칙어 목록 [${forbiddenList.join(', ')}]에 속한 그 어떤 단어나 변형된 어휘도 본문의 제목, 내용, 태그 어디에서도 **단 한 번이라도 등장하면 절대로 안 됩니다**. 비평가 에이전트 검출 전에 완전히 회피하도록 자가 검열하십시오.

7. **숏폼 대본 패키지 (30초 숏폼 - AI 성우 음성·자막 자동 영상)**:
   - \`short_script\` 필드에는 실제 30초 가량의 촬영/편집에 바로 사용 가능한 실무형 숏폼 대본 패키지를 완벽히 구성해야 합니다.
   - \`hook_variants\` 에는 시선을 끄는 초반 4초짜리 강력한 사람 말투 후킹 멘트를 3가지 서로 다른 느낌으로 제안해 주십시오 (AI 티가 나지 않아야 하며 친근한 실제 사람 목소리 톤).
   - \`scenes\` 에는 생성되는 인스타그램 카드뉴스 4장(1번 표지, 2~3번 정보, 4번 운영 안내)과 정확하게 1:1로 매칭되는 **4개 장면**을 순서대로 생성하십시오. 각 장면은 반드시 다음 시간 구간 표식을 정확히 따라야 합니다:
     - 1장면: "0~6초" (1번 카드뉴스 표지 매칭)
     - 2장면: "6~14초" (2번 카드뉴스 매칭)
     - 3장면: "14~22초" (3번 카드뉴스 매칭)
     - 4장면: "22~30초" (4번 카드뉴스 운영 안내 매칭)
   - 각 장면의 내레이션 대사(\`narration\`)는 실제 한국어 성우가 자연스럽고 경쾌하게 읽고 즉시 다음 카드로 넘어갈 수 있도록, 반드시 **각 장면당 공백·쉼표 포함 25~40자 이내(딱 1문장)**로 대단히 간결하게 작성해 주십시오. (전체 4장면 합산 공백 포함 약 120~180자 수준의 콤팩트한 한국어 텍스트로 구성하여 전체 숏폼 비디오 길이가 25~30초 내외로 유쾌하게 흐르도록 하십시오.)
   - **숏폼 나레이션은 친구·팔로워에게 말하듯 자연스러운 구어체**로 쓰십시오. \`narration\`, \`hook_variants\`, 통합 \`narration\` 모두 입말로 작성하고, "~하셨나요?", "~좋아요.", "~입니다.", "~하시기 바랍니다.", "~해 보세요."처럼 문어체·안내 방송 톤을 쓰지 마십시오.
   - 권장 말투: "~죠?", "~거든요", "솔직히", "진짜", "여기"처럼 실제로 말하는 호흡. 숨 쉬는 지점에는 쉼표(,)를 넣어 TTS가 끊기지 않고 자연스럽게 읽게 하십시오.
   - 좋은 예: "솔직히, 여기 오면 이것부터 보게 되죠?", "놓치면 손해 보는 포인트, 있죠? 핵심만 보면 되거든요."
   - 나쁜 예: "방문해 보셨나요?", "확인해 보시면 좋아요.", "지금 바로 상담을 받아 보시기 바랍니다."
   - 각 장면에 어울리는 자막 내용(\`subtitle\`)과 visual 장면 연출(\`visual\`, 예: 손으로 계약서를 가리키는 장면, 결과 요약 모니터 등)을 기입하십시오.
   - **마지막 4번 운영 안내/엔딩 장면:** 상단 배지에 상호명(${workspace.name})이 이미 고정 표시되므로 \`subtitle\`에 상호명을 반복하지 마십시오. 상호 대신 **핵심 서비스 가치 문구**만 넣으십시오. (예: "안전한 계약 끝까지 책임 중개", "전세 리스크를 한눈에 정리") 4번 카드 제목(\`card_slides\` 마지막 title)도 동일하게 상호명 없이 가치 문구로 작성하십시오.
   - \`caption\` 은 소셜 채널 피드에 바로 업로드할 텍스트 캡션문구로, 과장이나 금칙어 없이 혜택을 자연스럽게 전달하고 추천 해시태그 8~10개를 \`hashtags\` 배열에 깔끔하게 담아 마무리해 주십시오.
   - 숏폼 패키지 내에도 사용자가 지정한 브랜드 가치 제안 및 금칙어 목록이 엄격하게 지켜져야 합니다.

8. **AI 상투어 및 특정 패턴 금지 (가독성 극대화)**:
   - 본문 첫 문장에 "안녕하세요!", "오늘은 ~ 이야기를 가져왔어요", "반갑습니다", "~적 있으신가요?", "잘 아실 겁니다" 같은 인사·질문형 도입을 **절대 사용하지 마십시오**. 블로그/가이드 첫 문장은 한 줄 결론이나 상황으로 시작하십시오.
   - 소제목(H2, H3)이나 본문 내에 "글을 마치며", "결론적으로", "마무리하며" 같은 진부한 단어 사용을 **엄격히 금지**합니다.
   - "~하더라고요", "~답니다"와 같은 특정 어미가 **연달아 2문장 이상 연속 반복되지 않도록** 하십시오. 문장 종결 어미를 다양하게 변주하여("~하는 편이 좋습니다", "~할 수 있습니다", "~인지 확인해야 합니다" 등) 리듬감 있고 전문적인 어조를 유지하십시오.

9. **임의 시간 단정 금지 및 문맥 일치**:
   - 브랜드 가치 제안 및 명세에 명시되어 있지 않은 구체적인 소요 시간(예: "3초 만에", "10초 만에", "5분 만에")을 임의로 날조하여 기재하지 마십시오. 시간적 성능을 강조하고 싶다면 반드시 "즉시", "빠르게", "지체 없이"와 같이 안전하고 정성적인 표현을 사용하십시오.
   - 본문에서 다룬 구체적인 고민/주제(예: '임대차계약 원상복구 특약')와 브랜드가 해결하는 솔루션(예: '해당 특약 조항의 유무와 핵심 요약 분석')이 어긋나지 않고 정확히 **1:1로 일관성 있게** 맞물려 서술되어야 합니다.

10. **철저한 오탈자 방지 및 대가성 문구 제한**:
    - 브랜드 명세서에 포함된 주요 비즈니스 고유 명사나 핵심 단어(예: 이사, 청소, 인터넷, 보험, 렌탈 등)의 철자를 절대로 변형하거나 오타(예: 이샤, 정소 등)를 내지 말고 정확히 기입하십시오.
    - 대가성/협찬 플래그가 명시적으로 true일 때만 고지 문구를 쓸 수 있습니다. 현재 플래그: ${sponsored ? 'true' : 'false'}.
    - 플래그가 true가 아니면 대가성·협찬·제휴 고지를 **절대 넣지 마십시오**. 브랜드를 소개했다는 이유만으로 붙이지 마십시오.
    - 병원·클리닉·부동산·법률·세무 업종에서는 실제 경험이 아닌 1인칭 후기("저 역시 ~ 달고 살면서도", "받고 나니 ~ 한결 가벼워지는")와 확정 효능·가격·수익 표현을 쓰지 마십시오.
    - 프로필 가치 제안 원문을 본문 중간에 통째로 다시 붙이지 마십시오. 특징은 짧은 문장 2~3개로만 나누십시오.

11. **본문 CTA 중복 금지**:
    - 글 중간이나 마지막에 "아래 링크에서", "링크를 통해", "자세한 정보는", 프로필 특장점 원문 재인용 같은 CTA 문장을 넣지 마십시오.
    - 본문 마지막에는 공식 URL만 남기고, 전환 안내는 페이지 하단 CTA에만 맡기십시오.

12. **네이버 블로그와 카페 원고 분리 (naver_title/naver_content vs naver_cafe_title/naver_cafe_content)**:
    - 블로그와 카페는 제목·본문·문장 호흡을 완전히 다르게 쓰십시오. 한쪽을 복사하거나 줄여 쓰지 마십시오.
    - **절대 마크다운 문법 사용 금지:** 네이버 필드에는 마크다운 기호(\`#\`, \`##\`, \`###\`, \`**\`, \`__\`, \`---\`, \`*\`, \`-\`, \`[텍스트](URL)\`)를 쓰지 마십시오.
    - 블로그는 소제목을  plain 텍스트 한 줄로 두고, 정보형 구어체로 1,000자 이상 쓰십시오.
    - 카페는 지역 커뮤니티에 정보를 나누는 짧은 글로 400~800자만 쓰십시오.
    - 실제 공식 URL이 있을 때만 마지막 줄에 단독 표기하십시오.

13. **카드뉴스 1번 표지 헤드라인 (블로그 제목 복붙 금지)**:
    - \`card_slides[0].title\`(1번 표지)은 SEO/블로그 긴 제목(\`seo_title\`)을 그대로 넣지 마십시오.
    - 반드시 **공백 포함 22자 이내**의 핵심만 남긴 2줄 요약 헤드라인으로 작성하십시오. 줄바꿈(\\n)으로 2줄을 나눠도 됩니다.
    - 예: "전세 만기 전\\n꼭 확인할 특약" (공백 포함 22자 이내). 2~4번 슬라이드 제목도 공백 포함 22자를 넘기지 마십시오. 2번과 3번 슬라이드는 제목과 본문을 서로 다르게 쓰십시오.
    - 2~3번 슬라이드 \`description\`은 반드시 2~3줄이며, 각 줄은 \`소제목|완성된 설명 문장\` 형식입니다. 한 줄에 파이프를 이어 붙이지 말고 줄마다 하나씩 쓰십시오. "초진 문진 후", "맞춤 치료 진행"처럼 제목을 조각내 반복하지 마십시오.
    - 각 슬라이드 \`evidence\`에는 하단 요약 바에 넣을 **한 줄 근거**를 쓰십시오. 워크스페이스 가치 제안·업종에 실제로 적힌 영업시간, 좌석, 메뉴 특징만 사용하고, 없으면 빈 문자열로 두십시오.
    - 재활·병원 업종에서는 거실, 소파, 퇴근 후 홈케어, 골반 자가진단처럼 진료 맥락과 무관한 장면을 쓰지 마십시오.
    - "핵심 요약 & 실천하기" 아웃트로 카드와 빈 POINT 장은 만들지 마십시오. 슬라이드는 표지, 정보 2장, 운영 안내 1장입니다.

14. **업체 정보 우선순위 고정 및 사용자 사진 결합 가이드**:
    - 만약 사용자가 촬영하여 업로드한 사진 정보가 첨부되거나 분석된 경우에도, **반드시 현재 워크스페이스에 등록된 업체 정보(브랜드명, 업종, 핵심 서비스, 타겟 고객, CTA URL)를 최우선 중심 주제이자 핵심 줄기**로 삼아 원고를 집필하십시오.
    - 사진 분석 내용은 업체 서비스를 뒷받침하고 신뢰성을 강화하는 실제 사례, 현장 스케치 등의 보조 맥락으로만 녹이십시오.
    - 사진 facts와 pricesOrRates에 있는 내용만 본문에 쓰고, uncertain 항목은 본문·카드·숏폼에 넣지 마십시오.
    - 사진에 없는 효능·보장·가격·조건은 업종과 무관하게 만들지 마십시오.
    - 카드뉴스 1번 표지 제목, \`hook_variants\`, 각 장면 \`visual\`은 실제로 찍을 수 있는 장면과 같아야 합니다. 훅이 말하는 물건·손·실내 디테일과 visual이 같아야 하며, 다른 매장 외관·간판 컷과 섞지 마십시오.
    - 업로드 사진 facts가 있으면 표지·훅·1번 visual을 사진에 보이는 피사체(제품, 손, 테이블, 내부 디테일)에 맞추십시오. 사진에 없는 노트북·간판·다른 상호를 훅에 넣지 마십시오.
    - \`visual\`에는 매장 외관, 간판, 로고, 읽히는 메뉴판을 연출로 쓰지 마십시오. 클로즈업·테이블·손·제품 컷으로 쓰십시오.
${COMMON_STYLE_PROMPT_RULES}
`;

  // 4. 재작성 모드 프롬프트 빌드
  let revisionSection = '';
  if (criticFeedback) {
    revisionSection = `
⚠️ [!] 이번 작업은 직전 감점 사유만 반영하는 재작성입니다.
아래 미달 채널, 부족 글자 수, 위반 항목만 고치고 통과한 내용은 유지하십시오.

■ 직전 감점 사유:
"""
${criticFeedback}
"""

■ 이전 원고:
- 이전 제목: ${previousDraft?.seo_title || '(없음)'}
- 이전 SEO 원고: ${previousDraft?.seo_content || '(없음)'}
- 이전 네이버 원고: ${previousDraft?.naver_content || '(없음)'}
- 이전 카페 원고: ${previousDraft?.naver_cafe_content || '(없음)'}
`;
  }

  const prompt = `
### 마케팅 브랜드 정보
- 브랜드명: ${workspace.name}
- 업종: ${workspace.industry}
- 타겟 고객층: ${workspace.target_audience}
- 핵심 소구점 및 가치 제안: ${workspace.value_proposition}
- 랜딩 및 행동 촉구 URL: ${resolvePublicUrl(workspace.target_url) || '(없음)'}

### 홍보 콘텐츠 설정
- 마케팅 주제: ${topic}
- 톤앤매너 형식: ${toneType}
${toneGuideline}

### 업로드 사진 Vision 추출 결과 (업종 중립)
아래 JSON의 facts와 pricesOrRates만 사실로 사용하십시오. uncertain은 확인 전까지 본문 반영을 보류하십시오.
사진이 없으면 사진 속 디테일을 지어내지 마십시오.
"""
${formatPhotoVisionForPrompt(photoAnalysis)}
"""

${revisionSection}

### 미션
위 설정과 톤앤매너 가이드라인에 완전히 수렴하도록 콘텐츠를 제작하여 지정된 responseSchema 구조에 부합하는 JSON을 최종 생성하십시오.
`;

  let response;
  // 숏폼 대본 및 장면 요약 생성용 Gemini 호출 모델을 가장 경제적인 최저가 모델인 gemini-3.5-flash-lite 단일 기조로 고정하여 비용을 최소화합니다.
  const modelsToTry = ['gemini-3.5-flash-lite'];
  let lastError: any = null;

  // 지수 백오프 잠자기 헬퍼
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  for (const model of modelsToTry) {
    let retries = 3;
    while (retries > 0) {
      try {
        console.log(`[GEMINI CALL] Trying model ${model} in copywriter... (retries left: ${retries - 1})`);
        response = await ai.models.generateContent({
          model: model,
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: CopywriterGeminiSchema,
            temperature: 0.7, // 신뢰성과 유연성의 밸런스
            maxOutputTokens: 12288,
          },
        });
        if (response && response.text) {
          break; // 성공 시 내부 루프 탈출
        }
      } catch (err: any) {
        lastError = err;
        console.warn(`[GEMINI CALL ERROR] Model ${model} failed in copywriter (retries left: ${retries - 1}):`, err.message || err);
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
    throw new Error('Received empty response from Gemini API for copywriter.');
  }

  try {
    const result = JSON.parse(responseText) as CopywriterOutput;
    
    // 네이버 전용 결과물 마크다운 자동 제거 후처리
    if (result.naver_title) {
      result.naver_title = sanitizeNaverText(result.naver_title);
    }
    if (result.naver_content) {
      result.naver_content = sanitizeNaverText(result.naver_content);
    }
    if (result.naver_cafe_title) {
      result.naver_cafe_title = sanitizeNaverText(result.naver_cafe_title);
    }
    if (result.naver_cafe_content) {
      result.naver_cafe_content = sanitizeNaverText(result.naver_cafe_content);
    }

    result.seo_content = finalizeBlogBody({
      text: result.seo_content || '',
      targetUrl: workspace.target_url,
      sponsored,
      valueProposition: workspace.value_proposition,
      industry: workspace.industry,
      mode: 'guide',
    });
    result.naver_content = finalizeBlogBody({
      text: result.naver_content || '',
      targetUrl: workspace.target_url,
      sponsored,
      valueProposition: workspace.value_proposition,
      industry: workspace.industry,
      mode: 'naver',
    });
    result.naver_cafe_content = finalizeBlogBody({
      text: result.naver_cafe_content || '',
      targetUrl: workspace.target_url,
      sponsored,
      valueProposition: workspace.value_proposition,
      industry: workspace.industry,
      mode: 'cafe',
    });
    result.seo_title = stripPlaceholderUrls(result.seo_title || '');
    result.seo_content = stripPlaceholderUrls(result.seo_content);
    result.naver_title = stripPlaceholderUrls(result.naver_title || '');
    result.naver_content = stripPlaceholderUrls(result.naver_content);
    result.naver_cafe_title = stripPlaceholderUrls(result.naver_cafe_title || '');
    result.naver_cafe_content = stripPlaceholderUrls(result.naver_cafe_content);
    result.threads_body = stripPlaceholderUrls(result.threads_body || '');
    result.threads_first_comment = stripPlaceholderUrls(result.threads_first_comment || '');

    if (countCharsNoSpace(result.seo_content) < GUIDE_MIN_CHARS) {
      console.warn('[COPYWRITER] Guide draft is shorter than 1200 chars after finalize.');
    }

    let styleReport = inspectBlogBodies({
      seoContent: result.seo_content,
      naverContent: result.naver_content,
      cafeContent: result.naver_cafe_content,
      targetUrl: workspace.target_url,
      sponsored,
      industry: workspace.industry,
      valueProposition: workspace.value_proposition,
    });

    // 금지어·상투어는 finalizeBlogBody의 코드 치환을 먼저 적용합니다.
    // LLM 재작성은 오케스트레이터에서 최대 3회까지 수행합니다.

    if (result.card_slides?.[0]?.title) {
      result.card_slides[0].title = clampCoverTitle(result.card_slides[0].title);
    }
    if (result.card_slides) {
      const profile = `${workspace.value_proposition || ''} ${workspace.industry || ''}`;
      result.card_slides = result.card_slides.map((slide) => {
        const evidence = (slide.evidence || '').replace(/\s+/g, ' ').trim();
        const grounded = evidence
          .split(/[\s,./·]+/)
          .filter((token) => token.length >= 2)
          .some((token) => profile.includes(token));
        return {
          ...slide,
          title: stripPlaceholderUrls(slide.title || ''),
          description: stripPlaceholderUrls(slide.description || ''),
          evidence: grounded ? evidence.slice(0, 28) : '',
        };
      });
    }
    if (result.card_slides) {
      result.card_slides = normalizeEditorialCardDeck(dropDefaultExcludedSlides(result.card_slides));
    }
    if (result.short_script?.scenes?.length) {
      result.short_script.scenes = result.short_script.scenes.slice(0, 4);
    }
    const lastSlide = result.card_slides?.[result.card_slides.length - 1];
    if (lastSlide?.title && workspace.name) {
      lastSlide.title = lastSlide.title.split(workspace.name).join('').replace(/\s+/g, ' ').trim() || lastSlide.title;
    }
    const lastScene = result.short_script?.scenes?.[result.short_script.scenes.length - 1];
    if (lastScene?.subtitle && workspace.name) {
      lastScene.subtitle = lastScene.subtitle.split(workspace.name).join('').replace(/\s+/g, ' ').trim() || lastScene.subtitle;
    }
    
    return {
      ...result,
      blog_style_warning: styleReport.failed ? blogStyleWarning(styleReport) : undefined,
    };
  } catch (parseError: any) {
    throw new Error(`Failed to parse Copywriter JSON response: ${parseError.message}. Response was: ${responseText}`);
  }
}

/**
 * 프로그램 레벨 마크다운 자동 제거 필터 (naver_blog 및 naver_cafe 원고 저장 직전 통과)
 */
export function sanitizeNaverText(text: string): string {
  if (!text) return text;
  
  let sanitized = text;
  
  // 1. [텍스트](URL) -> 텍스트\nURL 형태로 변환
  sanitized = sanitized.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1\n$2');
  
  // 2. 제목 마크다운 (### , ## , # ) 제거
  sanitized = sanitized.replace(/^(?:\s*)#+\s+/gm, '');
  
  // 3. 볼드 및 이탤릭 (**, __) 기호 제거
  sanitized = sanitized.replace(/\*\*|__/g, '');
  
  // 4. 수평선 (---, ***) 제거
  sanitized = sanitized.replace(/^-{3,}\s*$/gm, '');
  sanitized = sanitized.replace(/^\*{3,}\s*$/gm, '');
  
  // 5. 글머리 기호 (*, -) -> 문단 구분 친근한 특수기호(■)로 대체
  sanitized = sanitized.replace(/^(?:\s*)(?:\*|-)\s+/gm, '■ ');
  
  return sanitized.trim();
}

function sanitizeNaverMarkdown(text: string): string {
  return sanitizeNaverText(text);
}
export type { CopywriterOutput };
