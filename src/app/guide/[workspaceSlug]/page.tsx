import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { supabaseAdmin } from '../../../lib/supabase/admin';
import type { Workspace, MarketingPost } from '../../../lib/marketing/types';
import { publicGuideSnippet, resolvePublicUrl, stripPlaceholderUrls } from '../../../lib/media/placeholderUrl';

interface PageProps {
  params: Promise<{
    workspaceSlug: string;
  }>;
  searchParams: Promise<{
    tag?: string;
  }>;
}

/**
 * 특정 브랜드(workspaceSlug)의 가이드 글 전체 목록 페이지 (pSEO 가이드 허브)
 */
export default async function WorkspaceGuideListPage({
  params,
  searchParams,
}: PageProps) {
  const { workspaceSlug } = await params;
  const { tag: activeTag } = await searchParams;

  // 1. 워크스페이스 정보 조회
  const { data: workspace, error: workspaceError } = await supabaseAdmin
    .from('workspaces')
    .select('*')
    .eq('slug', workspaceSlug)
    .single();

  if (workspaceError || !workspace) {
    return notFound();
  }

  const castWorkspace = workspace as Workspace;

  // 2. 해당 워크스페이스의 published 포스트 목록 조회
  const { data: posts, error: postsError } = await supabaseAdmin
    .from('marketing_posts')
    .select('*')
    .eq('workspace_id', castWorkspace.id)
    .eq('status', 'published')
    .order('created_at', { ascending: false });

  if (postsError) {
    throw new Error(`[GUIDE HUB ERROR] Failed to fetch posts: ${postsError.message}`);
  }

  const castPosts = (posts || []) as MarketingPost[];

  // 3. 필터 버튼 구성을 위한 고유 카테고리 태그들 추출
  const allTags = Array.from(
    new Set(castPosts.flatMap((post) => post.category_tags || []))
  );

  // 4. 활성화된 태그가 있다면 목록 필터링
  const filteredPosts = activeTag
    ? castPosts.filter((post) => post.category_tags?.includes(activeTag))
    : castPosts;

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        {/* 헤더: 브랜드 프로필 및 가치제안 */}
        <header className="bg-white border border-slate-200 rounded-2xl shadow-sm p-8 sm:p-12 mb-10">
          <div className="max-w-3xl">
            <span className="bg-indigo-50 text-indigo-700 border border-indigo-100 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider mb-4 inline-block">
              {castWorkspace.industry} • 가이드 허브
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight mb-4 text-slate-900 break-keep [overflow-wrap:normal]">
              {castWorkspace.name} 공식 마케팅 블로그
            </h1>
            <p className="text-lg text-slate-600 leading-relaxed mb-6">
              {stripPlaceholderUrls(castWorkspace.value_proposition || '')}
            </p>
            {resolvePublicUrl(castWorkspace.target_url) ? (
              <div className="flex">
                <a
                  href={resolvePublicUrl(castWorkspace.target_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-6 py-3 rounded-xl shadow-sm transition duration-300 inline-flex items-center gap-2"
                >
                  공식 홈페이지 방문하기 &rarr;
                </a>
              </div>
            ) : null}
          </div>
        </header>

        {/* 필터 섹션 */}
        <section className="mb-8 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <h2 className="text-sm font-bold text-slate-500 tracking-wider uppercase mb-3">
            카테고리 필터
          </h2>
          <div className="flex flex-wrap gap-2">
            {/* 전체 보기 버튼 */}
            <Link
              href={`/guide/${workspaceSlug}`}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
                !activeTag
                  ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              전체보기
            </Link>

            {/* 태그 버튼들 */}
            {allTags.map((tag) => {
              const isSelected = activeTag === tag;
              return (
                <Link
                  key={tag}
                  href={`/guide/${workspaceSlug}?tag=${encodeURIComponent(tag)}`}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
                    isSelected
                      ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  #{tag}
                </Link>
              );
            })}
          </div>
        </section>

        {/* 아티클 그리드 */}
        {filteredPosts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredPosts.map((post) => {
              // 본문 요약 텍스트 추출 (첫 100자 정도)
              const summary = post.seo_content
                ? `${publicGuideSnippet(post.seo_content, 110)}...`
                : '상세 가이드 내용을 확인하세요.';

              return (
                <article
                  key={post.id}
                  className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col hover:shadow-md transition duration-300"
                >
                  {/* 카드뉴스 커버 썸네일 (존재 시 표출) */}
                  {post.card_image_urls && post.card_image_urls.length > 0 ? (
                    <div className="aspect-[4/3] w-full overflow-hidden bg-slate-50 border-b border-slate-100 relative">
                      <img
                        src={post.card_image_urls[0]}
                        alt={post.seo_title || post.topic}
                        className="object-cover w-full h-full hover:scale-105 transition duration-500"
                        loading="lazy"
                      />
                      <span className="absolute top-3 right-3 bg-white/95 text-indigo-700 text-xs font-bold px-2.5 py-1 rounded-md border border-slate-200 shadow-sm">
                        {Math.min(post.card_image_urls.length, 4)} Slides
                      </span>
                    </div>
                  ) : (
                    <div className="aspect-[4/3] w-full bg-gradient-to-br from-indigo-50 to-violet-50 border-b border-slate-100 flex items-center justify-center p-6 text-center">
                      <span className="text-slate-500 font-semibold text-sm">
                        {castWorkspace.name} 가이드
                      </span>
                    </div>
                  )}

                  {/* 카드 바디 */}
                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      {/* 태그 리스트 */}
                      <div className="flex flex-wrap gap-1.5 mb-3">
                        {post.category_tags?.slice(0, 3).map((t, idx) => (
                          <span
                            key={idx}
                            className="text-[11px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded"
                          >
                            #{t}
                          </span>
                        ))}
                      </div>

                      {/* 아티클 제목 */}
                      <h3 className="text-xl font-bold text-slate-900 mb-2.5 leading-snug line-clamp-2 hover:text-indigo-600 transition break-keep [overflow-wrap:normal]">
                        <Link href={`/guide/${workspaceSlug}/${post.slug}`}>
                          {post.seo_title}
                        </Link>
                      </h3>

                      {/* 요약 */}
                      <p className="text-slate-600 text-sm leading-relaxed mb-4 line-clamp-3">
                        {summary}
                      </p>
                    </div>

                    {/* 하단 메타 */}
                    <div className="border-t border-slate-100 pt-4 mt-2 flex items-center justify-between text-xs text-slate-400">
                      <span>{new Date(post.created_at).toLocaleDateString('ko-KR')}</span>
                      <Link
                        href={`/guide/${workspaceSlug}/${post.slug}`}
                        className="text-indigo-600 hover:text-indigo-800 font-bold transition flex items-center gap-1"
                      >
                        읽어보기 &rarr;
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-20 bg-white rounded-2xl border border-slate-200 shadow-sm">
            <p className="text-slate-400 text-lg mb-4">선택한 카테고리에 해당하는 발행 가이드가 아직 없습니다.</p>
            <Link
              href={`/guide/${workspaceSlug}`}
              className="text-indigo-600 hover:text-indigo-800 font-bold transition underline"
            >
              전체 가이드 보기 &rarr;
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * 동적 메타데이터 생성
 */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { workspaceSlug } = await params;

  const { data: workspace } = await supabaseAdmin
    .from('workspaces')
    .select('name, value_proposition')
    .eq('slug', workspaceSlug)
    .single();

  if (!workspace) return {};

  const title = `${workspace.name} 공식 마케팅 가이드 센터`;
  const description = publicGuideSnippet(workspace.value_proposition, 150);

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
    },
  };
}
