import { GoogleGenAI } from '@google/genai';
import { supabaseAdmin } from '../supabase/admin';
import { CopywriterGeminiSchema } from '../marketing/types';
import type { CopywriterOutput, MarketingPost } from '../marketing/types';
import { clampCoverTitle } from '../media/coverHeadline';
import { formatPhotoVisionForPrompt, type PhotoVisionAnalysis } from '../media/photoVision';
import { COMMON_STYLE_PROMPT_RULES } from './styleGuards';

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
}): Promise<CopywriterOutput> {
  const { workspaceId, topic, toneType, criticFeedback, previousDraft, photoAnalysis } = params;

  // 1. 브랜드 가이드라인 및 타겟 정보 조회
  const { data: workspace, error: workspaceError } = await supabaseAdmin
    .from('workspaces')
    .select('id, name, industry, target_audience, target_url, value_proposition, forbidden_words')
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

  // 2. 톤앤매너별 가이드라인 매핑
  let toneGuideline = '';
  switch (toneType) {
    case '사례경고형':
      toneGuideline = `
- **사례경고형 스타일:** 독자가 경각심을 가질 수 있도록 실제 발생하기 쉬운 실패 사례, 오해, 실수 혹은 가상의 리얼한 사례로 원고를 시작하십시오.
- "이런 실수를 하면 왜 손해를 보는지" 경고한 뒤, 브랜드가 제시하는 스마트한 솔루션을 자연스럽게 연결하십시오.
- 감정에만 호소하지 않고 객관적인 문제 상황을 정확히 꼬집어야 합니다.
`;
      break;
    case '체크리스트형':
      toneGuideline = `
- **체크리스트형 스타일:** 독자가 자신의 상태를 스스로 진단하거나 업무에 바로 써먹을 수 있는 구체적인 가이드 체크리스트(3~5개 문항) 형태로 내용을 기획하십시오.
- 각 체크 항목은 구체적이고 실천 지향적이어야 하며, 독자가 진단 후 자연스럽게 자가 결핍을 느끼고 우리의 서비스를 찾도록 유도하십시오.
`;
      break;
    case 'Q&A형':
      toneGuideline = `
- **Q&A형 스타일:** 타겟 고객층이 일상이나 업무에서 실제로 가질 법한 가장 가려운 질문(Q)을 던지고, 이에 대해 직관적이고 명쾌한 정답 및 인사이트(A)를 주는 문답 형식으로 작성하십시오.
- 단순 정보 나열이 아니라, "왜 그렇게 해야 하는지" 원리를 명쾌히 이해시켜 신뢰도를 높여야 합니다.
`;
      break;
    case '실제후기형':
      toneGuideline = `
- **실제후기형 스타일:** 가상의 사용자가 서비스를 직접 이용해 보고 느낀 리얼한 성공 체험담, 전후 대비 효과(Before & After) 형식으로 작성하십시오.
- "처음엔 반신반의했지만 이것을 도입한 후 이렇게 변했다"는 식의 스토리라인을 구어체로 풀어내 친근함과 몰입도를 극대화하십시오. AI 말투를 엄격하게 배제해야 합니다.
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

2. **사람이 직접 쓴 것 같은 실생활 정보형 5단계 구조**:
   모든 블로그/네이버 원고(\`seo_content\`, \`naver_content\`)는 반드시 다음 **5단계 흐름**을 명확히 따르며 자연스럽게 읽히도록 하십시오:
   - **① 도입부 (공감대 형성)**: 딱딱한 정의나 설명 대신, 타겟 고객층(${workspace.target_audience})이 일상에서 실제로 마주하는 매우 구체적이고 현실감 있는 상황, 고민, 문제상황으로 차분하게 공감하며 시작합니다. (예: "전세 만기 3개월 전 집주인에게서 연락이 오면 어떻게 해야 할까?", "새로운 상품을 기획하고 있는데 상세페이지 문구 하나도 안 떠오를 때의 답답함" 등)
   - **② 핵심 정보/기준 정리**: 독자가 당장 알아야 할 실질적인 유용한 정보, 구체적 기준, 타임라인, 법규, 팁, 주의사항 등을 전문적이면서도 쉽게 설명하여 정보 가치를 극대화합니다.
   - **③ 실전 예시/자가 진단/체크리스트**: 독자가 자신의 실생활이나 업무에 즉시 복사해서 적용할 수 있는 구체적인 행동 양식 예시(실전 대화나 문자 템플릿, 점검 확인 항목 3~4가지 등)를 풍부하게 기획하십시오.
   - **④ 자연스러운 브랜드 및 서비스 소개**: 글의 마지막 20% 영역 이전에는 광고성 문구를 절대 섞지 마십시오. 세부 정보가 충분히 제공된 후, 독자가 겪은 위 고민을 담백하게 해결할 수 있는 스마트한 도구로서 [${workspace.name}]을 소개하십시오. 이때, 과도한 미사여구(과장 광고)는 전면 배제하고, "무료로 3초 만에 완료", "소셜 계정 없이 즉시 확인", "직관적이고 간편한 설계" 등 실제 사용 시 대표적인 장점 위주로 솔직담백하게 서술하십시오.
   - **⑤ 마무리**: 부담 없는 한 줄 요약 정리 및 행동 촉구 링크(CTA 마크다운 링크 포맷: [텍스트](${workspace.target_url}))를 기입해 자연스럽게 가치 전달을 마칩니다.

3. **최소 분량 규칙 및 풍부함 강제 (공백 포함 1,500자 ~ 2,200자 이상)**:
   - 블로그 콘텐츠(\`seo_content\`, \`naver_content\`)는 수박 겉핥기식의 4문단짜리 짧은 단답형 글 작성을 **절대 금지**합니다. 
   - 실질적 가치와 디테일이 풍부하게 묻어나도록 **공백 포함 최소 1,500자 이상에서 최대 2,200자 수준**으로 각 단락을 길고 내실 있게 확장해 서술하십시오.

4. **번역투 및 AI 클리셰 완전 금지**:
   - 절대 사용하지 말아야 할 부자연스러운 문구: "~하는 시대가 열렸습니다", "~를 권장해 드립니다", "~의 비밀을 누설해 드립니다", "~첫걸음으로", "革新(혁신)", "압도적", "완벽한 솔루션", "마법 같은", "혁신적인", "획기적인", "비약적인" 등.
   - 이러한 수식어 대신 사실(Fact)과 정량적인 유용함 위주로 담담하고 세련되게 이야기해 주십시오.

5. **자연스러운 구어체·호흡 (전 채널 공통)**:
   - 블로그, 카드뉴스, 숏폼, 스레드, 네이버 원고 모두 친구나 팔로워에게 말하듯 구어체(\`~해요\`, \`~거든요\`, \`~죠?\`)를 쓰고, 숨 쉬는 지점에 쉼표(,)를 넣으십시오.
   - "~해줍니다", "~주었습니다", "힐링 요소", "매력 포인트", "~하셨나요?", "~좋아요." 같은 AI·문어체 표현은 쓰지 마십시오.

6. **철저한 금칙어 마스킹 (100% 무조건 회피)**:
   - 사용자 설정 금칙어 목록 [${forbiddenList.join(', ')}]에 속한 그 어떤 단어나 변형된 어휘도 본문의 제목, 내용, 태그 어디에서도 **단 한 번이라도 등장하면 절대로 안 됩니다**. 비평가 에이전트 검출 전에 완전히 회피하도록 자가 검열하십시오.

7. **숏폼 대본 패키지 (30초 숏폼 - AI 성우 음성·자막 자동 영상)**:
   - \`short_script\` 필드에는 실제 30초 가량의 촬영/편집에 바로 사용 가능한 실무형 숏폼 대본 패키지를 완벽히 구성해야 합니다.
   - \`hook_variants\` 에는 시선을 끄는 초반 4초짜리 강력한 사람 말투 후킹 멘트를 3가지 서로 다른 느낌으로 제안해 주십시오 (AI 티가 나지 않아야 하며 친근한 실제 사람 목소리 톤).
   - \`scenes\` 에는 생성되는 인스타그램 카드뉴스 5장(1번 표지 ~ 5번 CTA 카드)과 정확하게 1:1로 매칭되는 **5개 장면**을 순서대로 생성하십시오. 각 장면은 반드시 다음 시간 구간 표식을 정확히 따라야 합니다:
     - 1장면: "0~4초" (1번 카드뉴스 표지 매칭)
     - 2장면: "4~11초" (2번 카드뉴스 매칭)
     - 3장면: "11~18초" (3번 카드뉴스 매칭)
     - 4장면: "18~25초" (4번 카드뉴스 매칭)
     - 5장면: "25~30초" (5번 카드뉴스 CTA 카드 매칭)
   - 각 장면의 내레이션 대사(\`narration\`)는 실제 한국어 성우가 자연스럽고 경쾌하게 읽고 즉시 다음 카드로 넘어갈 수 있도록, 반드시 **각 장면당 공백·쉼표 포함 25~40자 이내(딱 1문장)**로 대단히 간결하게 작성해 주십시오. (전체 5장면 합산 공백 포함 약 130~200자 수준의 콤팩트한 한국어 텍스트로 구성하여 전체 숏폼 비디오 길이가 25~30초 내외로 유쾌하게 흐르도록 하십시오.)
   - **숏폼 나레이션은 친구·팔로워에게 말하듯 자연스러운 구어체**로 쓰십시오. \`narration\`, \`hook_variants\`, 통합 \`narration\` 모두 입말로 작성하고, "~하셨나요?", "~좋아요.", "~입니다.", "~하시기 바랍니다.", "~해 보세요."처럼 문어체·안내 방송 톤을 쓰지 마십시오.
   - 권장 말투: "~죠?", "~거든요", "솔직히", "진짜", "여기"처럼 실제로 말하는 호흡. 숨 쉬는 지점에는 쉼표(,)를 넣어 TTS가 끊기지 않고 자연스럽게 읽게 하십시오.
   - 좋은 예: "솔직히, 여기 오면 이것부터 보게 되죠?", "놓치면 손해 보는 포인트, 있죠? 핵심만 보면 되거든요."
   - 나쁜 예: "방문해 보셨나요?", "확인해 보시면 좋아요.", "지금 바로 상담을 받아 보시기 바랍니다."
   - 각 장면에 어울리는 자막 내용(\`subtitle\`)과 visual 장면 연출(\`visual\`, 예: 손으로 계약서를 가리키는 장면, 결과 요약 모니터 등)을 기입하십시오.
   - **마지막 5번 CTA/엔딩 장면:** 상단 배지에 상호명(${workspace.name})이 이미 고정 표시되므로 \`subtitle\`에 상호명을 반복하지 마십시오. 상호 대신 **핵심 서비스 가치 문구**만 넣으십시오. (예: "안전한 계약 끝까지 책임 중개", "전세 리스크를 한눈에 정리") 5번 카드 제목(\`card_slides\` 마지막 title)도 동일하게 상호명 없이 가치 문구로 작성하십시오.
   - \`caption\` 은 소셜 채널 피드에 바로 업로드할 텍스트 캡션문구로, 과장이나 금칙어 없이 혜택을 자연스럽게 전달하고 추천 해시태그 8~10개를 \`hashtags\` 배열에 깔끔하게 담아 마무리해 주십시오.
   - 숏폼 패키지 내에도 사용자가 지정한 브랜드 가치 제안 및 금칙어 목록이 엄격하게 지켜져야 합니다.

8. **AI 상투어 및 특정 패턴 금지 (가독성 극대화)**:
   - 본문 첫 문장에 "안녕하세요!", "오늘은 ~ 이야기를 가져왔어요", "반갑습니다" 같은 상투적인 인사말을 **절대 사용하지 마십시오**. 첫 문장부터 타겟 독자가 직면한 구체적인 실생활 고민이나 겪고 있는 곤란한 상황으로 즉시 바로 시작하십시오.
   - 소제목(H2, H3)이나 본문 내에 "글을 마치며", "결론적으로", "마무리하며" 같은 진부한 단어 사용을 **엄격히 금지**합니다.
   - "~하더라고요", "~답니다"와 같은 특정 어미가 **연달아 2문장 이상 연속 반복되지 않도록** 하십시오. 문장 종결 어미를 다양하게 변주하여("~하는 편이 좋습니다", "~할 수 있습니다", "~인지 확인해야 합니다" 등) 리듬감 있고 전문적인 어조를 유지하십시오.

9. **임의 시간 단정 금지 및 문맥 일치**:
   - 브랜드 가치 제안 및 명세에 명시되어 있지 않은 구체적인 소요 시간(예: "3초 만에", "10초 만에", "5분 만에")을 임의로 날조하여 기재하지 마십시오. 시간적 성능을 강조하고 싶다면 반드시 "즉시", "빠르게", "지체 없이"와 같이 안전하고 정성적인 표현을 사용하십시오.
   - 본문에서 다룬 구체적인 고민/주제(예: '임대차계약 원상복구 특약')와 브랜드가 해결하는 솔루션(예: '해당 특약 조항의 유무와 핵심 요약 분석')이 어긋나지 않고 정확히 **1:1로 일관성 있게** 맞물려 서술되어야 합니다.

10. **철저한 오탈자 방지 및 대가성 제휴 고지 자동 삽입**:
    - 브랜드 명세서에 포함된 주요 비즈니스 고유 명사나 핵심 단어(예: 이사, 청소, 인터넷, 보험, 렌탈 등)의 철자를 절대로 변형하거나 오타(예: 이샤, 정소 등)를 내지 말고 정확히 기입하십시오.
    - 브랜드 가치 제안에 '대가성 고지' 또는 '제휴 고지' 필요성이 간접적으로 언급되어 있거나, 브랜드 소개를 포함하여 광고 성격이 있는 블로그/가이드 글의 경우, **글 맨 마지막 단락 최하단에 투명한 제휴/대가성 안내 고지 문구를 1줄 반드시 포함**하십시오. (예: "소정의 원고료를 지원받아 작성되었으나, 실제 정보를 기반으로 검증한 솔직한 가이드라인입니다.")

11. **고전환(High Conversion) CTA 앵커 텍스트**:
    - 글 마지막에 들어가는 행동 촉구(CTA) 링크 텍스트를 단순하고 진부한 "[브랜드명 바로가기]"나 "[링크]"로 쓰지 마십시오.
    - 반드시 사용자가 얻을 구체적인 혜택과 행동을 담아 매력적으로 기재하십시오.
    - **권장 예시:** \`[회원가입 없이 내 계약서·고지서 무료로 분석해 보기 →](${workspace.target_url})\` 또는 \`[실시간으로 금칙어 필터링하고 내 상세페이지 글 윤문해 보기 →](${workspace.target_url})\`

12. **네이버 블로그 및 카페 전용 원고 특별 규칙 (naver_title, naver_content)**:
    - **절대 마크다운 문법 사용 금지:** \`naver_title\` 및 \`naver_content\` 필드를 기입할 때는 마크다운 기호(\`#\`, \`##\`, \`###\`, \`**\`, \`__\`, \`---\`, \`*\`, \`-\`, \`[텍스트](URL)\`)를 단 하나도 사용하지 마십시오. 완전한 순수 텍스트로만 나와야 합니다.
    - **소제목 구분:** 문단을 구획하고 소제목을 나눌 때는 \`1. 소제목\` 또는 \`■ 소제목\` 또는 \`[소제목]\`처럼 사람이 네이버 스마트에디터에 글을 직접 작성할 때 쓰는 익숙하고 단정한 텍스트 기호와 빈 줄(줄바꿈)로만 소제목을 구분하십시오.
    - **링크 표기:** 마크다운 링크 문법 \`[텍스트](URL)\` 사용을 철저히 배제하고, 자연스러운 안내 후 URL 주소(예: \`https://...\`)를 그대로 깔끔하게 단독 행으로 띄워 표기하십시오.

13. **카드뉴스 1번 표지 헤드라인 (블로그 제목 복붙 금지)**:
    - \`card_slides[0].title\`(1번 표지)은 SEO/블로그 긴 제목(\`seo_title\`)을 그대로 넣지 마십시오.
    - 반드시 **공백 포함 22자 이내**의 핵심만 남긴 2줄 요약 헤드라인으로 작성하십시오. 줄바꿈(\\n)으로 2줄을 나눠도 됩니다.
    - 예: "전세 만기 전\\n꼭 확인할 특약" (공백 포함 22자 이내). 2~5번 슬라이드 제목도 공백 포함 22자를 넘기지 마십시오.

14. **업체 정보 우선순위 고정 및 사용자 사진 결합 가이드**:
    - 만약 사용자가 촬영하여 업로드한 사진 정보가 첨부되거나 분석된 경우에도, **반드시 현재 워크스페이스에 등록된 업체 정보(브랜드명, 업종, 핵심 서비스, 타겟 고객, CTA URL)를 최우선 중심 주제이자 핵심 줄기**로 삼아 원고를 집필하십시오.
    - 사진 분석 내용은 업체 서비스를 뒷받침하고 신뢰성을 강화하는 실제 사례, 현장 스케치 등의 보조 맥락으로만 녹이십시오.
    - 사진 facts와 pricesOrRates에 있는 내용만 본문에 쓰고, uncertain 항목은 본문·카드·숏폼에 넣지 마십시오.
    - 사진에 없는 효능·보장·가격·조건은 업종과 무관하게 만들지 마십시오.
${COMMON_STYLE_PROMPT_RULES}
`;

  // 4. 재작성 모드 프롬프트 빌드
  let revisionSection = '';
  if (criticFeedback) {
    revisionSection = `
⚠️ [!] 중요 - 이번 작업은 이전 피드백을 반영한 **재작성 루프(Revision Loop)**입니다.
비평가(Critic) 에이전트로부터 다음과 같은 감점 사유와 지시 사항을 전달받았습니다. 
이 피드백을 바탕으로 이전 원고의 미흡한 점을 보완하여 완벽하게 리팩토링해 주십시오.

■ 비평가 피드백:
"""
${criticFeedback}
"""

■ 이전 원고 정보:
- 이전 제목: ${previousDraft?.seo_title || '(없음)'}
- 이전 SEO 원고: ${previousDraft?.seo_content || '(없음)'}
- 이전 스레드: ${previousDraft?.threads_body || '(없음)'}
- 이전 네이버 원고: ${previousDraft?.naver_content || '(없음)'}
`;
  }

  const prompt = `
### 마케팅 브랜드 정보
- 브랜드명: ${workspace.name}
- 업종: ${workspace.industry}
- 타겟 고객층: ${workspace.target_audience}
- 핵심 소구점 및 가치 제안: ${workspace.value_proposition}
- 랜딩 및 행동 촉구 URL: ${workspace.target_url}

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
            maxOutputTokens: 8192, // 1500~2200자 이상의 고밀도 장문 출력이 중간에 뚝 끊기지 않도록 넉넉하게 확장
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

    if (result.card_slides?.[0]?.title) {
      result.card_slides[0].title = clampCoverTitle(result.card_slides[0].title);
    }
    const lastSlide = result.card_slides?.[result.card_slides.length - 1];
    if (lastSlide?.title && workspace.name) {
      lastSlide.title = lastSlide.title.split(workspace.name).join('').replace(/\s+/g, ' ').trim() || lastSlide.title;
    }
    const lastScene = result.short_script?.scenes?.[result.short_script.scenes.length - 1];
    if (lastScene?.subtitle && workspace.name) {
      lastScene.subtitle = lastScene.subtitle.split(workspace.name).join('').replace(/\s+/g, ' ').trim() || lastScene.subtitle;
    }
    
    return result;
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
