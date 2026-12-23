import React from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { supabaseAdmin } from '../../../../lib/supabase/admin';
import type { Workspace, MarketingPost, CardSlide } from '../../../../lib/marketing/types';
import { resolveIndustryCta } from '../../../../lib/marketing/industryCta';
import { finalizeBlogBody, isSponsorshipExplicitlyTrue } from '../../../../lib/agents/blogPipeline';
import { visibleCardImageUrls } from '../../../../lib/media/cardDisplay';
import { publicGuideSnippet, resolvePublicUrl, stripPlaceholderUrls } from '../../../../lib/media/placeholderUrl';

interface PageProps {
  params: Promise<{
    workspaceSlug: string;
    slug: string;
  }>;
}

/**
 * 인라인 마크다운 파서 (볼드체 **text** 및 [anchor](url) 링크 변환)
 */
function parseInlineMarkdown(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  let currentIndex = 0;

  // 볼드 및 링크 정규식
  const tokenRegex = /(\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\))/g;
  let match;

  while ((match = tokenRegex.exec(text)) !== null) {
    const matchIndex = match.index;

    // 이전 평문 추가
    if (matchIndex > currentIndex) {
      parts.push(text.substring(currentIndex, matchIndex));
    }

    if (match[1].startsWith('**')) {
      // 볼드 텍스트 (**text**)
      parts.push(
        <strong key={matchIndex} className="font-bold text-slate-900">
          {match[2]}
        </strong>
      );
    } else {
      const href = resolvePublicUrl(match[4]);
      if (href) {
        parts.push(
          <a
            key={matchIndex}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-indigo-600 hover:text-indigo-800 underline font-semibold transition"
          >
            {match[3]}
          </a>
        );
      } else {
        parts.push(match[3]);
      }
    }

    currentIndex = tokenRegex.lastIndex;
  }

  if (currentIndex < text.length) {
    parts.push(text.substring(currentIndex));
  }

  return parts.length > 0 ? parts : [text];
}

/**
 * 고전환 카드뉴스 인라인 컴포넌트
 */
function InlineCard({ url, slideNum, title }: { url: string; slideNum: number; title?: string }) {
  return (
    <div className="max-w-md mx-auto my-8 rounded-2xl shadow-md border border-slate-100 overflow-hidden bg-white">
      <img
        src={url}
        alt={title || `카드뉴스 슬라이드 ${slideNum}`}
        className="w-full h-auto object-contain block"
      />
    </div>
  );
}

function calculateSimilarity(cardIdx: number, blockText: string, cardSlides?: CardSlide[]): number {
  if (!blockText) return 0;
  
  // 카드 슬라이드에 명시된 텍스트가 있을 경우, 그 단어들을 키워드로 추출
  let keywords: string[] = [];
  if (cardSlides && cardSlides[cardIdx]) {
    const slide = cardSlides[cardIdx];
    const words = `${slide.title} ${slide.description}`.split(/[\s,.:?!\(\)\*\-\+]+/);
    keywords = words.filter(w => w.length >= 2); // 2글자 이상인 유의미한 단어들만 추출
  }
  
  if (keywords.length === 0) return 0;
  
  // 블록 텍스트에서 매칭되는 단어 빈도 계산
  let score = 0;
  const blockLower = blockText.toLowerCase();
  keywords.forEach(keyword => {
    if (keyword && blockLower.includes(keyword.toLowerCase())) {
      score += 1;
    }
  });
  
  return score;
}

/**
 * 단락 단위 마크다운 컴포넌트 렌더러
 * - 지정된 문맥 중간에 CTA 배너를 정적으로 자동 삽입하고, 문단과 카드뉴스 슬라이드를 키워드 기반 매칭하여 분산 노출합니다.
 */
function MarkdownBody({
  content,
  brandName,
  valueProposition,
  targetUrl,
  postId,
  industry,
  cardImages = [],
  cardSlides = [],
}: {
  content: string;
  brandName: string;
  valueProposition: string;
  targetUrl: string;
  postId: string;
  industry?: string;
  cardImages?: string[];
  cardSlides?: CardSlide[];
}) {
  const lines = content.split('\n');
  
  // 파싱된 블록들을 보관할 리스트
  const blocks: {
    type: 'h2' | 'h3' | 'h4' | 'p' | 'quote' | 'list';
    text: string;
    element: React.JSX.Element;
  }[] = [];

  let listItems: React.JSX.Element[] = [];
  let listText = '';

  const flushList = (key: string) => {
    if (listItems.length > 0) {
      blocks.push({
        type: 'list',
        text: listText,
        element: (
          <ul key={key} className="list-disc pl-6 mb-6 space-y-2 text-slate-700">
            {listItems}
          </ul>
        )
      });
      listItems = [];
      listText = '';
    }
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();

    if (trimmed.startsWith('# ')) {
      flushList(`list-before-h1-${idx}`);
      blocks.push({
        type: 'h2',
        text: trimmed.substring(2),
        element: (
          <h2 key={`h1-${idx}`} className="text-3xl font-extrabold text-slate-900 mt-10 mb-4 tracking-tight border-b pb-2 break-keep [overflow-wrap:normal]">
            {parseInlineMarkdown(trimmed.substring(2))}
          </h2>
        )
      });
    } else if (trimmed.startsWith('## ')) {
      flushList(`list-before-h2-${idx}`);
      blocks.push({
        type: 'h3',
        text: trimmed.substring(3),
        element: (
          <h3 key={`h2-${idx}`} className="text-2xl font-bold text-slate-900 mt-8 mb-4 tracking-tight break-keep [overflow-wrap:normal]">
            {parseInlineMarkdown(trimmed.substring(3))}
          </h3>
        )
      });
    } else if (trimmed.startsWith('### ')) {
      flushList(`list-before-h3-${idx}`);
      blocks.push({
        type: 'h4',
        text: trimmed.substring(4),
        element: (
          <h4 key={`h3-${idx}`} className="text-xl font-bold text-slate-900 mt-6 mb-3 tracking-tight break-keep [overflow-wrap:normal]">
            {parseInlineMarkdown(trimmed.substring(4))}
          </h4>
        )
      });
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || /^\d+[\.\)]\s+/.test(trimmed)) {
      const itemText = trimmed.replace(/^([-*]|\d+[\.\)])\s+/, '');
      listItems.push(
        <li key={`li-${idx}`} className="text-slate-700 text-lg leading-relaxed pl-1">
          {parseInlineMarkdown(itemText)}
        </li>
      );
      listText += ' ' + itemText;
    } else if (/^Q[\d.]*\s*[.:：]/.test(trimmed) || /^A[\d.]*\s*[.:：]/.test(trimmed)) {
      flushList(`list-before-faq-${idx}`);
      const isQuestion = /^Q/.test(trimmed);
      blocks.push({
        type: 'quote',
        text: trimmed,
        element: (
          <div
            key={`faq-${idx}`}
            className={`rounded-2xl border px-5 py-4 mb-3 ${
              isQuestion ? 'border-slate-200 bg-slate-50' : 'border-indigo-100 bg-indigo-50/60'
            }`}
          >
            <p className={`text-base leading-relaxed ${isQuestion ? 'font-bold text-slate-900' : 'text-slate-700'}`}>
              {parseInlineMarkdown(trimmed)}
            </p>
          </div>
        )
      });
    } else if (trimmed.startsWith('> ')) {
      flushList(`list-before-quote-${idx}`);
      blocks.push({
        type: 'quote',
        text: trimmed.substring(2),
        element: (
          <blockquote key={`quote-${idx}`} className="border-l-4 border-indigo-500 pl-4 py-1 my-6 italic text-slate-600 bg-indigo-50/50 rounded-r-lg">
            {parseInlineMarkdown(trimmed.substring(2))}
          </blockquote>
        )
      });
    } else if (trimmed === '') {
      flushList(`list-before-empty-${idx}`);
    } else {
      flushList(`list-before-p-${idx}`);
      blocks.push({
        type: 'p',
        text: trimmed,
        element: (
          <p key={`p-${idx}`} className="text-lg text-slate-700 leading-relaxed mb-6">
            {parseInlineMarkdown(trimmed)}
          </p>
        )
      });
    }
  });

  flushList('list-end');

  const middleCardIndexes: number[] = (cardImages || [])
    .map((_, idx) => idx)
    .filter((idx) => idx > 0);

  // 카드뉴스를 배치할 수 있는 유효한 문단들의 블록 인덱스 목록 수집
  const validBlockIndexes = blocks
    .map((block, idx) => ({ idx, type: block.type }))
    .filter(item => item.type === 'p' || item.type === 'quote' || item.type === 'list')
    .map(item => item.idx);

  // 카드 인덱스 -> 블록 인덱스 매핑 계산
  const cardToBlockMap = new Map<number, number>();
  const assignedBlockIndexes = new Set<number>();

  // 1단계: 매칭 점수가 1점 이상인 최적의 블록을 탐색하여 배정
  for (const cardIdx of middleCardIndexes) {
    let bestBlockIdx = -1;
    let maxScore = 0;

    for (const blockIdx of validBlockIndexes) {
      if (assignedBlockIndexes.has(blockIdx)) continue;

      const score = calculateSimilarity(cardIdx, blocks[blockIdx].text, cardSlides);
      if (score > maxScore) {
        maxScore = score;
        bestBlockIdx = blockIdx;
      }
    }

    if (maxScore > 0 && bestBlockIdx !== -1) {
      cardToBlockMap.set(cardIdx, bestBlockIdx);
      assignedBlockIndexes.add(bestBlockIdx);
    }
  }

  // 2단계: 유사도가 낮은 남은 카드들은 미배정 상태이므로 남은 빈 문단에 균등 분산 배치
  const unassignedCards = middleCardIndexes.filter(cardIdx => !cardToBlockMap.has(cardIdx));
  if (unassignedCards.length > 0) {
    const remainingBlockIndexes = validBlockIndexes.filter(blockIdx => !assignedBlockIndexes.has(blockIdx));
    if (remainingBlockIndexes.length > 0) {
      const step = remainingBlockIndexes.length / unassignedCards.length;
      unassignedCards.forEach((cardIdx, i) => {
        const targetBlockIdx = remainingBlockIndexes[Math.floor(i * step + step / 2)];
        cardToBlockMap.set(cardIdx, targetBlockIdx);
        assignedBlockIndexes.add(targetBlockIdx);
      });
    } else {
      unassignedCards.forEach((cardIdx, i) => {
        const fallbackBlockIdx = validBlockIndexes[i % validBlockIndexes.length];
        cardToBlockMap.set(cardIdx, fallbackBlockIdx);
      });
    }
  }

  // 역방향 조회를 위한 블록 인덱스별 배치 카드 정보 구성
  const blockToCardsMap = new Map<number, number[]>();
  cardToBlockMap.forEach((blockIdx, cardIdx) => {
    if (!blockToCardsMap.has(blockIdx)) {
      blockToCardsMap.set(blockIdx, []);
    }
    blockToCardsMap.get(blockIdx)!.push(cardIdx);
  });

  const finalContent: React.ReactNode[] = [];

  blocks.forEach((block, index) => {
    finalContent.push(block.element);

    // 해당 문단 아래에 매칭된 카드뉴스 삽입
    if (blockToCardsMap.has(index)) {
      const cardIndexes = blockToCardsMap.get(index)!;
      cardIndexes.forEach(cardIdx => {
        finalContent.push(
          <InlineCard
            key={`inline-card-${cardIdx}`}
            url={cardImages[cardIdx]}
            slideNum={cardIdx + 1}
            title={cardSlides?.[cardIdx]?.title}
          />
        );
      });
    }

  });

  // 바로 이어서 하단 CTA 전환 배너 연결
  finalContent.push(
    <CtaBanner
      key="bottom-cta"
      brandName={brandName}
      valueProposition={valueProposition}
      targetUrl={targetUrl}
      postId={postId}
      industry={industry}
    />
  );

  return <div className="prose prose-slate prose-lg max-w-none overflow-x-hidden break-words">{finalContent}</div>;
}

/**
 * 고전환 CTA 배너 컴포넌트
 */
function CtaBanner({
  brandName,
  valueProposition,
  targetUrl,
  postId,
  industry,
}: {
  brandName: string;
  valueProposition: string;
  targetUrl: string;
  postId: string;
  industry?: string;
}) {
  const publicUrl = resolvePublicUrl(targetUrl);
  if (!publicUrl) return null;
  const trackingUrl = `/api/track/click?post_id=${postId}&target_url=${encodeURIComponent(publicUrl)}`;
  const cta = resolveIndustryCta(industry);

  return (
    <div className="my-10 p-8 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-6">
      <div className="flex-1 text-center md:text-left">
        <span className="bg-indigo-50 text-indigo-700 border border-indigo-100 px-3 py-1 rounded-full text-xs font-semibold tracking-wider mb-3 inline-block">
          {brandName} {cta.badge}
        </span>
        <h4 className="text-2xl font-bold mb-2 tracking-tight text-slate-900">{cta.title}</h4>
      </div>
      <a
        href={trackingUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="w-full md:w-auto text-center bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-4 rounded-xl font-bold transition duration-300 text-lg shadow-sm active:scale-95 whitespace-nowrap cursor-pointer"
      >
        {cta.button}
      </a>
    </div>
  );
}

/**
 * 3단계 검색 유입(pSEO) 아티클 세부 페이지
 */
export default async function GuidePostPage({ params }: PageProps) {
  const { workspaceSlug, slug } = await params;

  // 1. 워크스페이스 조회
  const { data: workspace } = await supabaseAdmin
    .from('workspaces')
    .select('*')
    .eq('slug', workspaceSlug)
    .single();

  if (!workspace) {
    return notFound();
  }

  // 2. 가이드 포스트 조회 (scheduled 또는 published 상태이면서 비평가 점수가 1점 이상인 정상 생성 건)
  const { data: post } = await supabaseAdmin
    .from('marketing_posts')
    .select('*')
    .eq('workspace_id', workspace.id)
    .eq('slug', slug)
    .in('status', ['scheduled', 'published'])
    .gte('critic_score', 1)
    .single();

  if (!post) {
    return notFound();
  }

  // 3. 조회수(view_count) 1 증가 (조용히 비동기 처리)
  try {
    await supabaseAdmin
      .from('marketing_posts')
      .update({ view_count: (post.view_count || 0) + 1 })
      .eq('id', post.id);
  } catch (err) {
    console.error(`[TRACKING ERROR] Failed to increment view_count for post ${post.id}:`, err);
  }

  const castWorkspace = workspace as Workspace;
  const castPost = post as MarketingPost;
  const visibleCards = visibleCardImageUrls(castPost.card_image_urls, castPost.card_slides);

  // JSON-LD 구조화 데이터 구성
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    'headline': castPost.seo_title || castPost.topic,
    'description': publicGuideSnippet(castPost.seo_content, 150),
    'image': visibleCards,
    'datePublished': castPost.created_at,
    'dateModified': castPost.created_at,
    'author': {
      '@type': 'Organization',
      'name': castWorkspace.name,
      'url': resolvePublicUrl(castWorkspace.target_url) || undefined,
    },
    'publisher': {
      '@type': 'Organization',
      'name': castWorkspace.name,
      'logo': {
        '@type': 'ImageObject',
        'url': 'https://ai-marketing.vercel.app/logo.png',
      },
    },
  };

  return (
    <article className="min-h-screen bg-[#F8FAFC] py-10 px-4 sm:px-6 overflow-x-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="max-w-4xl mx-auto mb-6">
        <a href={`/guide/${workspaceSlug}`} className="text-sm font-bold text-indigo-600 hover:text-indigo-700">
          ← {castWorkspace.name} 가이드 허브
        </a>
      </div>

      <div className="max-w-4xl mx-auto overflow-x-hidden break-words bg-white rounded-2xl shadow-sm border border-slate-200">
        <div className="p-8 sm:p-12 border-b border-slate-100">
          <div className="flex flex-wrap gap-2 mb-4">
            <span className="bg-indigo-600 text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">
              {castWorkspace.name} 공식 가이드
            </span>
            {castPost.category_tags?.map((tag, idx) => (
              <span
                key={idx}
                className="bg-slate-100 text-slate-600 text-xs font-semibold px-2.5 py-1 rounded-md"
              >
                #{tag}
              </span>
            ))}
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight mb-6 break-keep text-balance [overflow-wrap:normal]">
            {castPost.seo_title}
          </h1>

          <div className="flex items-center text-sm text-slate-500 gap-4">
            <span className="font-semibold text-slate-700">{castWorkspace.name}</span>
            <span>•</span>
            <span>{new Date(castPost.created_at).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
          </div>
        </div>

        {visibleCards.length > 0 && (
          <div className="px-8 pt-8 flex justify-center border-b border-slate-100 pb-8">
            <div className="max-w-md w-full rounded-2xl shadow-sm border border-slate-200 overflow-hidden bg-white">
              <img
                src={visibleCards[0]}
                alt="대표 가이드 카드"
                className="w-full h-auto object-contain block"
              />
            </div>
          </div>
        )}

        <div className="p-8 sm:p-12 overflow-x-hidden break-words">
          {castPost.seo_content ? (
            <MarkdownBody
              content={stripPlaceholderUrls(finalizeBlogBody({
                text: castPost.seo_content,
                targetUrl: resolvePublicUrl(castWorkspace.target_url),
                sponsored: isSponsorshipExplicitlyTrue(castWorkspace as unknown as Record<string, unknown>),
                valueProposition: castWorkspace.value_proposition,
                industry: castWorkspace.industry,
                mode: 'guide',
              }))}
              brandName={castWorkspace.name}
              valueProposition={castWorkspace.value_proposition}
              targetUrl={resolvePublicUrl(castWorkspace.target_url)}
              postId={castPost.id}
              industry={castWorkspace.industry}
              cardImages={visibleCards}
              cardSlides={(castPost.card_slides || []).slice(0, visibleCards.length)}
            />
          ) : (
            <p className="text-slate-500 italic">가이드 원고를 불러올 수 없습니다.</p>
          )}
        </div>
      </div>
    </article>
  );
}

/**
 * 동적 메타데이터 생성
 */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { workspaceSlug, slug } = await params;

  // 1. 워크스페이스 조회
  const { data: workspace } = await supabaseAdmin
    .from('workspaces')
    .select('id, name')
    .eq('slug', workspaceSlug)
    .single();

  if (!workspace) return {};

  // 2. 마케팅 포스트 조회
  const { data: post } = await supabaseAdmin
    .from('marketing_posts')
    .select('seo_title, seo_content, card_image_urls')
    .eq('workspace_id', workspace.id)
    .eq('slug', slug)
    .in('status', ['scheduled', 'published'])
    .single();

  if (!post) return {};

  const title = `${post.seo_title} - ${workspace.name} 가이드`;
  const description = publicGuideSnippet(post.seo_content, 150);
  const images = post.card_image_urls && post.card_image_urls.length > 0 ? [post.card_image_urls[0]] : [];

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'article',
      images,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images,
    },
  };
}
