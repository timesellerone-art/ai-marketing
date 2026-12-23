import { z } from 'zod';
import { Type } from '@google/genai';

/**
 * 1. Database Table Interfaces
 */

export interface Workspace {
  id: string; // UUID Primary Key
  owner_id: string; // 소유자 user_id (text 또는 uuid)
  name: string;
  slug: string; // 워크스페이스 고유 슬러그
  industry: string; // 브랜드 업종/분야
  target_audience: string; // 타겟 고객층 (예: "2030 프리랜서", "소상공인")
  target_url: string; // 홍보 대상 서비스/상품 URL (SEO 원고에 CTA로 삽입됨)
  value_proposition: string; // 브랜드/서비스의 핵심 소구점 및 가치 제안
  forbidden_words: string[]; // 원고 작성 시 배제해야 하는 금칙어 목록 (text[])
  tone_rotation_index: number; // 톤앤매너 로테이션 번호 (0, 1, 2, 3)
  plan_tier: 'free_trial' | 'starter' | 'pro';
  monthly_credits: number; // 월 제공 크레딧
  used_credits: number; // 사용한 크레딧
  is_active: boolean; // 활성화 여부
  card_theme?: 'modern_dark' | 'clean_light' | 'emerald_pro' | 'warm_editorial'; // 카드뉴스 브랜드 디자인 테마
  sponsored?: boolean; // 대가성/협찬 플래그. 명시적 true일 때만 고지 문구를 노출합니다.
  is_sponsored?: boolean;
  created_at: string;
}

export interface SocialAccount {
  id: string; // UUID Primary Key
  workspace_id: string; // Workspace ID 외래키
  platform: 'threads' | 'instagram' | 'youtube' | 'tiktok';
  account_name: string; // 채널명 또는 계정 표시명
  platform_user_id: string; // 플랫폼 유저 고유 ID
  access_token: string;
  refresh_token?: string;
  token_expires_at?: string; // 토큰 만료 시간
  is_connected: boolean; // 연결 활성화 여부
  updated_at: string;
}

export type CardVisualStyle = 'simple' | 'ai_magazine' | 'user_photo';

export interface CardSlide {
  slide_number: number;
  title: string;
  description: string;
  evidence?: string; // 프로필에 있는 시간·좌석·메뉴 특징 한 줄. 없으면 렌더 시 프로필에서만 채움
  imageUrl?: string; // 사용자가 업로드한 실제 사진 URL (선택적, 심플형 내부 프레임)
  backgroundImageUrl?: string; // AI 실사 또는 사용자 업로드 매거진 풀블리드 배경
}

export interface ShortScene {
  timeframe: string;
  narration: string;
  subtitle: string;
  visual: string;
}

export interface ShortScript {
  narration: string; // 전체 대본 나레이션 통합본 (30초 분량)
  visual_direction: string; // 전체 비디오 연출 총괄 가이드라인
  hook_variants?: string[]; // 초반 4초 후킹 멘트 3가지 버전 (실제 사람 말투)
  scenes?: ShortScene[]; // 장면별(초 단위) 대본 & 화면 자막 가이드
  caption?: string; // 게시글 본문 캡션
  hashtags?: string[]; // 추천 해시태그 8~10개 (과장/금칙어 제외)
}

export interface MarketingPost {
  id: string; // UUID Primary Key
  workspace_id: string; // Workspace ID 외래키
  status: 'pending' | 'drafted' | 'media_ready' | 'scheduled' | 'published' | 'failed';
  tone_type: '사례경고형' | '체크리스트형' | 'Q&A형' | '실제후기형'; // 4대 톤앤매너 로테이션 적용
  topic: string; // 발굴된 마케팅 주제
  slug: string; // 영문 슬러그 (guide URL 경로용: /guide/[workspaceSlug]/[postSlug])
  category_tags: string[]; // 관련 카테고리 태그 (text[])

  // 카피라이터 에이전트(Agent 2) 생성 원고 영역
  seo_title?: string; // SEO/가이드 글 제목
  seo_content?: string; // 가이드 원고 (한 줄 결론 → 특징 → 방문 전 참고 → 공식 링크)
  threads_body?: string; // 300자 내외 스레드/X 본문
  threads_first_comment?: string; // 스레드 첫 댓글용 가이드 링크 프로모션 멘트
  card_slides?: CardSlide[]; // 4~5장 분량 카드뉴스 슬라이드 내용 (jsonb)
  short_script?: ShortScript; // 30초 숏폼 (AI 성우 음성·자막 자동 영상) 대본 구성 (jsonb)
  naver_title?: string; // 네이버 블로그용 제목
  naver_content?: string; // 네이버 블로그 원고 본문 (친근한 구어체, 저장 시 카페 원고가 함께 패킹될 수 있음)
  naver_cafe_title?: string; // 네이버 카페용 제목
  naver_cafe_content?: string; // 네이버 카페 원고 본문 (커뮤니티 정보공유형)

  // 미디어 에셋 영역
  card_image_urls?: string[]; // Vercel OG 등으로 합성된 카드뉴스 이미지 PNG 스토리지 URL 리스트 (text[])
  short_video_url?: string; // 합성 완료된 30초 숏폼 영상 MP4 스토리지 URL (Pro 전용)
  published_urls?: Record<string, string>; // 각 플랫폼별 실제 발행 성공한 링크 목록 (jsonb)

  // 검수 및 재작성 루프 영역
  critic_score?: number; // Critic 점수 (80점 이상 패스)
  critic_feedback?: string; // 감점 사유 및 검수 피드백
  revision_count: number; // 재작성 루프 횟수 (최대 2회)

  // 예약 및 배포 상태 영역
  scheduled_at?: string; // 예약 발행 시간 (승인 후 현재시각 + 랜덤 5~25분 설정)
  published_at?: string; // 실제 발행 완료 시간
  error_message?: string; // 실패 시 에러 내용
  view_count?: number; // 가이드 SEO 블로그 조회수
  cta_click_count?: number; // 가이드 블로그 내 CTA 링크 클릭수
  created_at: string;
}


/**
 * 2. Zod Schemas (For client-side validation & application logic)
 */

export const TrendFinderOutputSchema = z.object({
  topic: z.string().describe('한국어로 작성된 참신하고 브랜드와 부합하는 홍보 주제 (기존 주제와 중복 회피)'),
  slug: z.string().regex(/^[a-z0-9-]+$/).describe('영문 소문자, 숫자, 하이픈(-) 조합의 URL 친화적 영문 슬러그'),
  reasoning: z.string().describe('최근 주제들과의 중복 여부를 점검하고, 이 주제가 선정된 마케팅적 이유 설명'),
});

export type TrendFinderOutput = z.infer<typeof TrendFinderOutputSchema>;

export const CardSlideSchema = z.object({
  slide_number: z.number().int().min(1).max(10),
  title: z.string().max(22).describe('카드뉴스 슬라이드 제목 (1번 표지는 공백 포함 22자 이내 2줄 요약)'),
  description: z.string().max(220).describe('슬라이드 설명. 2~3번은 소제목|완성 문장 형식의 2~3줄'),
  evidence: z.string().max(28).optional().describe('프로필에 실제로 있는 영업시간·좌석·메뉴 특징 한 줄. 없으면 빈 문자열'),
});

export const ShortSceneSchema = z.object({
  timeframe: z.string().describe('구간 (예: "0~4초", "4~11초", "11~18초", "18~25초", "25~30초")'),
  narration: z.string().describe('해당 구간 내레이션 대사 (친구에게 말하듯 구어체, 쉼표 호흡, ~죠?/~거든요)'),
  subtitle: z.string().describe('화면에 띄울 짧은 핵심 자막'),
  visual: z.string().describe('보여줄 화면 예시 지시사항'),
});

export const ShortScriptSchema = z.object({
  narration: z.string().describe('전체 대본 나레이션 통합본 (친구에게 말하듯 구어체, 쉼표 호흡)'),
  visual_direction: z.string().describe('전체 비디오 연출 총괄 가이드라인'),
  hook_variants: z.array(z.string()).describe('초반 4초 후킹 멘트 (시선 고정 첫 마디 3가지 버전, 구어체 ~죠?/~거든요)'),
  scenes: z.array(ShortSceneSchema).describe('장면별(초 단위) 대본 & 화면 자막 가이드 (카드뉴스 5장과 매칭되는 5개 장면 구성)'),
  caption: z.string().describe('게시글 본문 캡션 (소셜 본문 글)'),
  hashtags: z.array(z.string()).describe('추천 해시태그 8~10개 (과장/금칙어 제외)'),
});

export const CopywriterOutputSchema = z.object({
  seo_title: z.string().describe('검색엔진 최적화(SEO)용 매력적인 국문 타이틀'),
  seo_content: z.string().describe('SEO 가이드. 공백 제외 1200~1800자. 도입, 체크 포인트 H2, 진행 절차 H2, 방문 전 확인 H2, FAQ 3개.'),
  threads_body: z.string().describe('300자 내외의 바이럴용 스레드/X 본문 (가독성 우수)'),
  threads_first_comment: z.string().describe('스레드 첫 댓글용 가이드 링크 또는 프로모션 멘트'),
  card_slides: z.array(CardSlideSchema).min(4).max(5).describe('4~5장의 가독성 좋은 카드뉴스용 슬라이드 텍스트 구성'),
  short_script: ShortScriptSchema.describe('30초 숏폼 (AI 성우 음성·자막 자동 영상) 대본 구성'),
  naver_title: z.string().describe('네이버 블로그용 국문 제목'),
  naver_content: z.string().describe('네이버 블로그 원고. 공백 제외 1000~1800자, 소제목 포함 정보형 구어체.'),
  naver_cafe_title: z.string().describe('네이버 카페용 커뮤니티 제목. 블로그 제목과 다르게.'),
  naver_cafe_content: z.string().describe('네이버 카페 원고. 공백 제외 400~800자, 지역 커뮤니티 정보공유형.'),
  category_tags: z.array(z.string()).min(2).max(5).describe('콘텐츠 마케팅에 어울리는 관련 키워드 태그 (2~5개)'),
});

export type CopywriterOutput = z.infer<typeof CopywriterOutputSchema>;

export const CriticOutputSchema = z.object({
  score: z.number().int().min(0).max(100).describe('종합 원고 검수 점수 (금칙어, AI 말투 감점 반영)'),
  feedback: z.string().describe('감점 요인 및 구체적인 비평 의견 (80점 미만일 시 사유 기술, 80점 이상일 때도 보완점 제시 가능)'),
  passed: z.boolean().describe('점수가 80점 이상이면 true, 미만이면 false'),
  suggested_modifications: z.string().describe('원고 수정을 위한 copywriter 대상 구체적 지시사항 가이드 (수정 루프 시 핵심 가이드라인이 됨)'),
});

export type CriticOutput = z.infer<typeof CriticOutputSchema>;


/**
 * 3. Gemini Response Schemas (For @google/genai responseSchema config)
 */

export const TrendFinderGeminiSchema = {
  type: Type.OBJECT,
  properties: {
    topic: {
      type: Type.STRING,
      description: '한국어로 작성된 참신하고 브랜드와 부합하는 홍보 주제 (기존 주제와 중복 회피)',
    },
    slug: {
      type: Type.STRING,
      description: '영문 소문자, 숫자, 하이픈(-) 조합의 URL 친화적 영문 슬러그 (예: AI 기반 자동화 솔루션 소개 -> "ai-automation-solution")',
    },
    reasoning: {
      type: Type.STRING,
      description: '최근 주제들과의 중복 여부를 점검하고, 이 주제가 선정된 마케팅적 이유 설명',
    },
  },
  required: ['topic', 'slug', 'reasoning'],
};

export const CopywriterGeminiSchema = {
  type: Type.OBJECT,
  properties: {
    seo_title: {
      type: Type.STRING,
      description: '검색엔진 최적화(SEO)용 국문 타이틀',
    },
    seo_content: {
      type: Type.STRING,
      description: 'SEO 가이드. 공백 제외 1200자 이상. 도입, ## 증상/고민 체크 포인트, ## 진행 절차, ## 방문 전 확인사항, ## 자주 묻는 질문(Q/A 3개).',
    },
    threads_body: {
      type: Type.STRING,
      description: '300자 내외의 바이럴용 스레드/X 본문 (가독성 우수)',
    },
    threads_first_comment: {
      type: Type.STRING,
      description: '스레드 첫 댓글용 가이드 링크 또는 프로모션 멘트',
    },
    card_slides: {
      type: Type.ARRAY,
      description: '4~5장의 카드뉴스 본문 텍스트 구성 (반드시 4장 이상 5장 이하)',
      items: {
        type: Type.OBJECT,
        properties: {
          slide_number: { type: Type.INTEGER },
          title: { type: Type.STRING, description: '슬라이드 제목. 1번 표지는 블로그 제목이 아닌 공백 포함 22자 이내 2줄 요약 헤드라인. 2~5번은 최대 22자.' },
          description: { type: Type.STRING, description: '슬라이드 설명. 2~3번은 반드시 소제목|완성된 설명 문장 형식 2~3줄. 제목을 조각내 반복하지 말 것.' },
          evidence: { type: Type.STRING, description: '프로필 value_proposition에 실제로 있는 영업시간·좌석·메뉴 특징만 담은 한 줄(최대 28자). 프로필에 없으면 빈 문자열. 지어내지 말 것.' },
        },
        required: ['slide_number', 'title', 'description', 'evidence'],
      },
    },
    short_script: {
      type: Type.OBJECT,
      description: '30초 숏폼 (AI 성우 음성·자막 자동 영상) 대본 구성',
      properties: {
        narration: { type: Type.STRING, description: '전체 대본 나레이션 통합본 (친구에게 말하듯 구어체, 쉼표 호흡)' },
        visual_direction: { type: Type.STRING, description: '전체 비디오 연출 총괄 가이드라인' },
        hook_variants: {
          type: Type.ARRAY,
          description: '초반 4초 후킹 멘트 (시선 고정 첫 마디 3가지 버전, 실제 사람 말투)',
          items: { type: Type.STRING },
        },
        scenes: {
          type: Type.ARRAY,
          description: '장면별(초 단위) 대본 & 화면 자막 가이드 (카드뉴스 5장과 매칭되는 5개 장면 구성)',
          items: {
            type: Type.OBJECT,
            properties: {
              timeframe: { type: Type.STRING, description: '구간 (예: "0~4초", "4~11초", "11~18초", "18~25초", "25~30초")' },
              narration: { type: Type.STRING, description: '해당 구간 내레이션 대사 (친구에게 말하듯 구어체, 쉼표 호흡, ~죠?/~거든요)' },
              subtitle: { type: Type.STRING, description: '화면에 띄울 짧은 핵심 자막' },
              visual: { type: Type.STRING, description: '보여줄 화면 예시 지시사항 (예: 계약서 쓰는 손, 결과 요약 등)' },
            },
            required: ['timeframe', 'narration', 'subtitle', 'visual'],
          },
        },
        caption: { type: Type.STRING, description: '게시글 본문 캡션 (소셜 본문 글)' },
        hashtags: {
          type: Type.ARRAY,
          description: '추천 해시태그 8~10개 (과장/금칙어 제외)',
          items: { type: Type.STRING },
        },
      },
      required: ['narration', 'visual_direction', 'hook_variants', 'scenes', 'caption', 'hashtags'],
    },
    naver_title: {
      type: Type.STRING,
      description: '네이버 블로그용 국문 제목',
    },
    naver_content: {
      type: Type.STRING,
      description: '네이버 블로그 원고. 공백 제외 1000~1800자. 소제목 포함 정보형 구어체. 마크다운 금지.',
    },
    naver_cafe_title: {
      type: Type.STRING,
      description: '네이버 카페용 제목. 블로그 제목과 문장·톤을 다르게.',
    },
    naver_cafe_content: {
      type: Type.STRING,
      description: '네이버 카페 원고. 공백 제외 400~800자. 지역 커뮤니티 정보공유형. 블로그 본문 복사 금지. 마크다운 금지.',
    },
    category_tags: {
      type: Type.ARRAY,
      description: '콘텐츠에 잘 어울리는 관련 키워드 태그 (2~5개)',
      items: { type: Type.STRING },
    },
  },
  required: [
    'seo_title',
    'seo_content',
    'threads_body',
    'threads_first_comment',
    'card_slides',
    'short_script',
    'naver_title',
    'naver_content',
    'naver_cafe_title',
    'naver_cafe_content',
    'category_tags',
  ],
};

export const CriticGeminiSchema = {
  type: Type.OBJECT,
  properties: {
    score: {
      type: Type.INTEGER,
      description: '종합 원고 검수 점수 (80점 이상 패스, forbidden_words 사용 시 대폭 감점, AI 기계적 말투 발견 시 감점 반영)',
    },
    feedback: {
      type: Type.STRING,
      description: '감점 요인 및 구체적인 비평 의견 (80점 미만일 시 사유 구체적 기술, 80점 이상이어도 가이드 제시)',
    },
    passed: {
      type: Type.BOOLEAN,
      description: '점수가 80점 이상이면 true, 미만이면 false',
    },
    suggested_modifications: {
      type: Type.STRING,
      description: '원고 수정을 위한 copywriter 대상 구체적 개선 가이드',
    },
  },
  required: ['score', 'feedback', 'passed', 'suggested_modifications'],
};
