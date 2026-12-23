'use client';

import React, { useState, useEffect, useRef } from 'react';
import { toggleWorkspaceActive, triggerManualGeneration, retryFailedPost, updateWorkspaceTheme, updateWorkspaceProfile, updatePostImagesAndRerender, regenerateCardNewsWithAi, generatePaidShortformMagazineScenes } from './actions';
import type { Workspace, MarketingPost } from '../../lib/marketing/types';
import AIChatWidget from './AIChatWidget';
import { generateBrowserShortVideo, saveShortformVideo, shortformFileExtension, unlockShortformAudio } from '../../lib/media/browserVideoMaker';
import { fillMissingSceneImageUrls, isUserUploadedImageUrl } from '../../lib/media/sceneImageFallbacks';
import { countCharsNoSpace, finalizeBlogBody, isSponsorshipExplicitlyTrue, summarizeCriticFail } from '../../lib/agents/blogPipeline';
import { TTS_PRONUNCIATION_VERSION } from '../../lib/media/ttsPronunciation';
import { unpackNaverChannels } from '../../lib/agents/naverChannels';
import { resolvePublicUrl, stripPlaceholderUrls } from '../../lib/media/placeholderUrl';
import { visibleCardImageUrls } from '../../lib/media/cardDisplay';
import {
  DEFAULT_VOICE_PERSONA,
  VOICE_PERSONAS,
  voicePreviewStaticUrl,
  type VoicePersonaId,
} from '../../lib/media/ttsVoices';
import { Eye, MousePointerClick, TrendingUp, RotateCw, Settings, Play, Pause, Check, Copy, FileText, ChevronRight, X, Sparkles, Building2, HelpCircle } from 'lucide-react';

interface DashboardClientProps {
  workspace: Workspace;
  initialPosts: MarketingPost[];
}

function measurePostChannelChars(post: MarketingPost): { blog_chars: number; cafe_chars: number } {
  const unpacked = unpackNaverChannels(post);
  return {
    blog_chars: countCharsNoSpace(unpacked.blogBody || post.naver_content || ''),
    cafe_chars: countCharsNoSpace(unpacked.cafeBody || post.naver_cafe_content || ''),
  };
}

export default function DashboardClient({ workspace, initialPosts }: DashboardClientProps) {
  const isMasterUser = true; // 마스터 계정 (본인) 전용 활성화
  const [currentWorkspace, setCurrentWorkspace] = useState<Workspace>(workspace);
  const [posts, setPosts] = useState<MarketingPost[]>(initialPosts);
  const [isActive, setIsActive] = useState(workspace.is_active);
  const [cardTheme, setCardTheme] = useState<'modern_dark' | 'clean_light' | 'emerald_pro' | 'warm_editorial'>(
    workspace.card_theme || 'modern_dark'
  );
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // 서비스 프로필 수정 모달 상태 및 정보 저장
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isGenModalOpen, setIsGenModalOpen] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<'all' | 'naver_blog' | 'naver_cafe' | 'threads' | 'card_news' | 'short_form'>('all');
  const [profileName, setProfileName] = useState(workspace.name);
  const [profileSlug, setProfileSlug] = useState(workspace.slug);
  const [profileIndustry, setProfileIndustry] = useState(workspace.industry || '');
  const [profileTargetAudience, setProfileTargetAudience] = useState(workspace.target_audience || '');
  const [profileTargetUrl, setProfileTargetUrl] = useState(workspace.target_url || '');
  const [profileValueProposition, setProfileValueProposition] = useState(workspace.value_proposition || '');
  const [profileForbiddenInput, setProfileForbiddenInput] = useState(
    workspace.forbidden_words ? workspace.forbidden_words.join(', ') : ''
  );
  const [isProfileSaving, setIsProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // 사용자 업로드 이미지 상태 및 관련 헬퍼들 추가
  const [userImages, setUserImages] = useState<string[]>([]); // 수동 생성 시 Base64 이미지 리스트
  const [isUploading, setIsUploading] = useState(false);
  const [isReRendering, setIsReRendering] = useState(false);
  const [cardVisualStyle, setCardVisualStyle] = useState<'simple' | 'user_photo'>('simple');
  const cardVisualStyleRef = useRef<'simple' | 'user_photo'>('simple');
  const userChosePhotoModeRef = useRef(false);

  // 클라이언트 이미지 리사이징 (가로폭 최대 1280px 비율 유지 및 toDataURL jpeg 0.85로 용량 최소화)
  const resizeAndConvertToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          const maxW = 1280;

          if (width > maxW) {
            height = Math.round((height * maxW) / width);
            width = maxW;
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas context is null'));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          resolve(dataUrl);
        };
        img.onerror = (err) => reject(err);
        img.src = e.target?.result as string;
      };
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  };

  // 기존 포스트에 대해 이미지를 교체하고 다시 렌더링을 시작하는 핸들러
  const handleReRenderWithImages = async (postId: string, base64Imgs: string[]) => {
    if (base64Imgs.length === 0) return;
    setIsReRendering(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const result = await updatePostImagesAndRerender(currentWorkspace.id, postId, base64Imgs);
      if (result.success) {
        setSuccessMsg("성공적으로 사진을 추가/교체하여 카드뉴스 및 숏폼 미디어를 새로 합성했습니다!");
        window.location.reload();
      } else {
        setErrorMsg(result.error || "합성 에러가 발생했습니다.");
      }
    } catch (err: any) {
      setErrorMsg(err.message || String(err));
    } finally {
      setIsReRendering(false);
    }
  };

  React.useEffect(() => {
    // 1. query param 'edit_profile=true' 확인하여 모달 열기
    if (typeof window !== 'undefined' && window.location.search.includes('edit_profile=true')) {
      setIsProfileModalOpen(true);
      const cleanUrl = window.location.protocol + '//' + window.location.host + window.location.pathname + (window.location.search.replace(/[?&]edit_profile=true/, '').replace(/^&/, '?') || '');
      window.history.replaceState({ path: cleanUrl }, '', cleanUrl);
    }

    // 2. 사이드바 등의 커스텀 이벤트 처리
    const handleOpenModal = () => {
      setIsProfileModalOpen(true);
    };

    window.addEventListener('open-profile-modal', handleOpenModal);
    return () => {
      window.removeEventListener('open-profile-modal', handleOpenModal);
    };
  }, []);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProfileSaving(true);
    setProfileError(null);

    const forbiddenWords = profileForbiddenInput
      .split(/[,|\n]+/)
      .map((w) => w.trim())
      .filter((w) => w.length > 0);

    if (!/^[a-z0-9-]+$/.test(profileSlug)) {
      setProfileError('영문 주소(Slug)는 오직 영문 소문자, 숫자, 하이픈(-) 조합만 가능합니다.');
      setIsProfileSaving(false);
      return;
    }

    try {
      const result = await updateWorkspaceProfile({
        workspaceId: currentWorkspace.id,
        name: profileName,
        slug: profileSlug,
        industry: profileIndustry,
        targetAudience: profileTargetAudience,
        targetUrl: profileTargetUrl,
        valueProposition: profileValueProposition,
        forbiddenWords,
      });

      if (result.success) {
        const updatedWs = {
          ...currentWorkspace,
          name: profileName,
          slug: profileSlug,
          industry: profileIndustry,
          target_audience: profileTargetAudience,
          target_url: profileTargetUrl,
          value_proposition: profileValueProposition,
          forbidden_words: forbiddenWords,
        };
        setCurrentWorkspace(updatedWs);
        setIsProfileModalOpen(false);
        setSuccessMsg('브랜드 프로필 및 서비스 정보가 실시간 저장 및 업데이트되었습니다.');
      } else {
        setProfileError(result.error || '프로필 저장 중 오류가 발생했습니다.');
      }
    } catch (err: any) {
      setProfileError(err.message || '네트워크 오류가 발생했습니다.');
    } finally {
      setIsProfileSaving(false);
    }
  };

  // 성과 통계 산출
  const totalViews = posts.reduce((sum, post) => sum + (post.view_count || 0), 0);
  const totalClicks = posts.reduce((sum, post) => sum + (post.cta_click_count || 0), 0);
  const conversionRate = totalViews > 0 ? ((totalClicks / totalViews) * 100).toFixed(1) : '0.0';

  // 모달 및 선택된 아티클 상태
  const [selectedPost, setSelectedPost] = useState<MarketingPost | null>(null);
  const [modalTab, setModalTab] = useState<'blog' | 'cafe' | 'images' | 'short_form'>('blog');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const sponsored = isSponsorshipExplicitlyTrue(currentWorkspace as unknown as Record<string, unknown>);
  const unpackedChannels = selectedPost ? unpackNaverChannels(selectedPost) : null;
  const displayNaverContent = selectedPost
    ? stripPlaceholderUrls(finalizeBlogBody({
        text: unpackedChannels?.blogBody || selectedPost.naver_content || '',
        targetUrl: resolvePublicUrl(currentWorkspace.target_url),
        sponsored,
        valueProposition: currentWorkspace.value_proposition,
        industry: currentWorkspace.industry,
        mode: 'naver',
      }))
    : '';
  const displayCafeTitle = unpackedChannels?.cafeTitle || selectedPost?.naver_cafe_title || selectedPost?.naver_title || '';
  const displayCafeContent = selectedPost
    ? stripPlaceholderUrls(finalizeBlogBody({
        text: unpackedChannels?.cafeBody || selectedPost.naver_cafe_content || '',
        targetUrl: resolvePublicUrl(currentWorkspace.target_url),
        sponsored,
        valueProposition: currentWorkspace.value_proposition,
        industry: currentWorkspace.industry,
        mode: 'cafe',
      }))
    : '';

  // 숏폼 비디오 합성 상태 (post.id별 맵 구조 저장형)
  const [videoUrls, setVideoUrls] = useState<Record<string, string>>({});
  const [videoBlobs, setVideoBlobs] = useState<Record<string, Blob>>({});
  const [videoExtensions, setVideoExtensions] = useState<Record<string, string>>({});
  const [videoGeneratings, setVideoGeneratings] = useState<Record<string, boolean>>({});
  const [videoProgresses, setVideoProgresses] = useState<Record<string, string>>({});
  const [proUpgradeAlerts, setProUpgradeAlerts] = useState<Record<string, string>>({});
  const [ttsAudiosCache, setTtsAudiosCache] = useState<Record<string, { dataUrl: string; duration: number }[]>>({});
  const [forceRegenerateTts, setForceRegenerateTts] = useState<Record<string, boolean>>({});
  const [shortMotionStyle, setShortMotionStyle] = useState<'magazine' | 'stock'>('stock');
  const [ttsVoicePersona, setTtsVoicePersona] = useState<VoicePersonaId>(DEFAULT_VOICE_PERSONA);
  const [ttsPreviewing, setTtsPreviewing] = useState<VoicePersonaId | null>(null);
  const ttsPreviewAudioRef = React.useRef<HTMLAudioElement | null>(null);

  // 현재 모달에 활성화된 포스트의 숏폼 상태 조회기
  const currentVideoUrl = selectedPost ? videoUrls[selectedPost.id] || null : null;
  const currentVideoBlob = selectedPost ? videoBlobs[selectedPost.id] || null : null;
  const currentVideoExtension = selectedPost ? videoExtensions[selectedPost.id] || '.mp4' : '.mp4';
  const currentVideoGenerating = selectedPost ? videoGeneratings[selectedPost.id] || false : false;
  const currentVideoProgress = selectedPost ? videoProgresses[selectedPost.id] || '' : '';
  const currentProUpgradeAlert = selectedPost ? proUpgradeAlerts[selectedPost.id] || null : null;

  const stopTtsPreview = () => {
    if (ttsPreviewAudioRef.current) {
      ttsPreviewAudioRef.current.pause();
      ttsPreviewAudioRef.current = null;
    }
    setTtsPreviewing(null);
  };

  const playPreviewUrl = async (url: string) => {
    const audio = new Audio(url);
    ttsPreviewAudioRef.current = audio;
    audio.onended = () => {
      if (ttsPreviewAudioRef.current === audio) stopTtsPreview();
    };
    audio.onerror = () => stopTtsPreview();
    await audio.play();
  };

  const handleTtsPreview = async (personaId: VoicePersonaId) => {
    if (ttsPreviewing === personaId) {
      stopTtsPreview();
      return;
    }

    stopTtsPreview();
    setTtsPreviewing(personaId);

    try {
      // 1) 정적 파일 우선 — 있으면 API/유료 TTS 호출 없이 즉시 재생
      const staticUrl = voicePreviewStaticUrl(personaId);
      const head = await fetch(staticUrl, { method: 'HEAD', cache: 'force-cache' }).catch(() => null);
      if (head?.ok) {
        await playPreviewUrl(`${staticUrl}?v=2`);
        return;
      }

      // 2) 없으면 preview API: 최초 1회만 TTS 생성·캐시, 이후는 캐시 반환
      const apiUrl = `/api/media/tts-preview?voicePersona=${encodeURIComponent(personaId)}`;
      const res = await fetch(apiUrl, { cache: 'force-cache' });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody?.error || '미리듣기 음성을 불러오지 못했습니다.');
      }

      // 생성 후 public에 저장됐을 수 있으므로 정적 경로를 한 번 더 시도
      const headAfter = await fetch(staticUrl, { method: 'HEAD', cache: 'no-store' }).catch(() => null);
      if (headAfter?.ok) {
        await playPreviewUrl(`${staticUrl}?v=${Date.now()}`);
        return;
      }

      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const audio = new Audio(objectUrl);
      ttsPreviewAudioRef.current = audio;
      audio.onended = () => {
        URL.revokeObjectURL(objectUrl);
        if (ttsPreviewAudioRef.current === audio) stopTtsPreview();
      };
      audio.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        stopTtsPreview();
      };
      await audio.play();
    } catch (err: any) {
      console.warn('[TTS PREVIEW]', err?.message || err);
      stopTtsPreview();
      alert(err?.message || '성우 미리듣기에 실패했습니다. OpenAI API 키를 확인해 주세요.');
    }
  };

  // 원클릭 숏폼 영상 자동 생성 핸들러 (forceRegenerate 인자를 받아 명시적 재생성 가능)
  const handleGenerateShortVideo = async (forceRegenerate: boolean = false) => {
    if (!selectedPost) return;

    const postId = selectedPost.id;

    // 플랜 권한 검사: workspace plan_tier가 pro이거나 마스터 계정일 때 즉시 실행
    const isPro = currentWorkspace.plan_tier === 'pro' || isMasterUser;
    if (!isPro) {
      setProUpgradeAlerts(prev => ({ ...prev, [postId]: "Pro 플랜(월 79,900원) 업그레이드 시 원클릭 숏폼 영상 자동 제작이 지원됩니다." }));
      return;
    }

    try {
      await unlockShortformAudio();
    } catch (audioUnlockErr) {
      console.warn('[SHORT VIDEO] AudioContext unlock failed:', audioUnlockErr);
    }

    setVideoGeneratings(prev => ({ ...prev, [postId]: true }));
    setVideoUrls(prev => {
      const next = { ...prev };
      const prevUrl = next[postId];
      if (prevUrl) URL.revokeObjectURL(prevUrl);
      delete next[postId];
      return next;
    });
    setVideoBlobs(prev => {
      const next = { ...prev };
      delete next[postId];
      return next;
    });
    setProUpgradeAlerts(prev => {
      const next = { ...prev };
      delete next[postId];
      return next;
    });

    try {
      const rawScenes = selectedPost.short_script?.scenes || [];
      const scenes = rawScenes.length > 0 ? [...rawScenes] : [
        {
          timeframe: '0~3초',
          narration: selectedPost.short_script?.narration || '바쁜 대표님들을 위한 마케팅 자동화 솔루션!',
          subtitle: selectedPost.topic,
          visual: selectedPost.short_script?.visual_direction || '인트로 타이틀 카드'
        }
      ];

      const visibleCards = visibleCardImageUrls(selectedPost.card_image_urls, selectedPost.card_slides);
      const cardCount = Math.min(visibleCards.length || 4, 4);
      if (scenes.length > cardCount) {
        scenes.splice(cardCount);
      }
      while (scenes.length < cardCount) {
        const prevScene = scenes[scenes.length - 1];
        scenes.push({
          timeframe: `${scenes.length * 7}~${(scenes.length + 1) * 7}초`,
          narration: prevScene?.narration || `자세한 건, ${currentWorkspace.name} 안내에서 보면 되거든요.`,
          subtitle: prevScene?.subtitle || '방문 전 안내 확인',
          visual: prevScene?.visual || '운영 안내 카드'
        });
      }

      // 1단계: OpenAI High-Quality TTS API 호출 (캐싱 적용: 사용자가 '재생성'을 요청하지 않았고 기존 캐시가 있다면 즉시 재사용)
      let ttsAudios = undefined;
      const ttsCacheKey = `${postId}::${ttsVoicePersona}::${TTS_PRONUNCIATION_VERSION}`;
      const cachedAudios = ttsAudiosCache[ttsCacheKey];

      if (cachedAudios && !forceRegenerate) {
        console.log('[SHORT VIDEO] Reusing cached TTS audios for post:', ttsCacheKey);
        setVideoProgresses(prev => ({ ...prev, [postId]: '1/2 기존 생성된 성우 음성 데이터 재사용 중...' }));
        ttsAudios = cachedAudios;
      } else {
        setVideoProgresses(prev => ({ ...prev, [postId]: '1/2 고품질 AI 성우 음성 녹음 중...' }));
        try {
          const ttsRes = await fetch('/api/media/tts', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              voicePersona: ttsVoicePersona,
              scenes: scenes.map(s => ({
                text: s.narration,
                caption: s.subtitle
              }))
            })
          });

          if (ttsRes.ok) {
            const ttsData = await ttsRes.json();
            if (ttsData.fallback || !ttsData.success || !ttsData.audios) {
              throw new Error('TTS 음성 생성 실패: 고품질 AI 성우 경로만 사용합니다.');
            }
            if (ttsData.success && ttsData.audios) {
              ttsAudios = ttsData.audios;
              // 캐시에 저장
              setTtsAudiosCache(prev => ({ ...prev, [ttsCacheKey]: ttsData.audios }));
              // 재생성 플래그 초기화
              setForceRegenerateTts(prev => ({ ...prev, [ttsCacheKey]: false }));
            } else {
              const reason = ttsData.reason || '';
              const errorMsg = ttsData.error || '';
              if (reason === 'NO_OPENAI_KEY') {
                throw new Error("TTS 음성 생성 실패: OpenAI API 키가 설정되지 않았습니다. .env.local 파일에 OPENAI_API_KEY를 구성해 주세요.");
              } else {
                throw new Error(`TTS 음성 생성 실패: API 키 또는 OpenAI 잔액을 확인해 주세요.${errorMsg ? ` (${errorMsg})` : ''}`);
              }
            }
          } else {
            throw new Error(`TTS 음성 생성 실패: API 키 또는 OpenAI 잔액을 확인해 주세요. (HTTP 상태 코드: ${ttsRes.status})`);
          }
        } catch (ttsErr: any) {
          console.error('[TTS API CALL ERROR]', ttsErr);
          throw new Error(ttsErr.message || "TTS 음성 생성 실패: API 키 또는 OpenAI 잔액을 확인해 주세요");
        }
      }

      // 2단계: 사용자 업로드 사진이 있으면 업종과 무관하게 최우선. 부족 컷만 업종 폴백.
      const uploadedSceneUrls: (string | undefined)[] = scenes.map((_, idx) => {
        const slide = selectedPost.card_slides?.[idx];
        const candidate = slide?.imageUrl || slide?.backgroundImageUrl;
        return isUserUploadedImageUrl(candidate) ? candidate : undefined;
      });
      let sceneVideoUrls: (string | undefined)[] = scenes.map(() => undefined);
      let magazineImageUrls: string[] = [];

      if (shortMotionStyle === 'stock') {
        sceneVideoUrls = scenes.map(() => undefined);
      }

      if (shortMotionStyle === 'magazine') {
        const needsAiScenes = scenes.some((_, idx) => !uploadedSceneUrls[idx]);
        if (needsAiScenes) {
          if (!isMasterUser && currentWorkspace.used_credits >= currentWorkspace.monthly_credits) {
            throw new Error('월 제공 크레딧을 모두 소진하여 AI 매거진 모션을 생성할 수 없습니다.');
          }
          setVideoProgresses(prev => ({ ...prev, [postId]: 'AI 실사 매거진 장면 생성 중... (크레딧 사용)' }));
          const magazineResult = await generatePaidShortformMagazineScenes(
            currentWorkspace.id,
            postId,
            scenes.map((scene, idx) => ({
              title: scene.subtitle || scene.visual || selectedPost.topic,
              description: scene.narration || '',
              imageUrl: uploadedSceneUrls[idx],
            }))
          );
          if (!magazineResult.success) {
            throw new Error(magazineResult.error || 'AI 매거진 장면 생성에 실패했습니다.');
          }
          magazineImageUrls = magazineResult.images || [];
        }
      }

      // 업로드 사진이 있으면 두 모션 모두 해당 컷을 1순위로 씁니다.
      let sceneImageUrls: (string | undefined)[] = scenes.map((_, idx) =>
        uploadedSceneUrls[idx]
          || magazineImageUrls[idx]
          || selectedPost.card_slides?.[idx]?.backgroundImageUrl
          || selectedPost.card_slides?.[idx]?.imageUrl
          || undefined
      );
      sceneImageUrls = fillMissingSceneImageUrls(sceneImageUrls, currentWorkspace.industry).map((url, idx) =>
        sceneVideoUrls[idx] && !uploadedSceneUrls[idx] ? undefined : url
      );

      // 3단계: 비디오 및 오디오 렌더링 합성 실행
      setVideoProgresses(prev => ({ ...prev, [postId]: '카드뉴스·자막·음성 영상 합성 중... (합성 엔진 초기화 중...)' }));

      const blob = await generateBrowserShortVideo({
        cardImageUrls: visibleCards.slice(0, 4),
        scenes: scenes.map((s, idx) => ({
          timeframe: s.timeframe,
          narration: s.narration || '',
          subtitle: s.subtitle || '',
          visual: s.visual,
          videoUrl: sceneVideoUrls[idx],
          imageUrl: sceneImageUrls[idx],
        })),
        brandName: currentWorkspace.name,
        industry: currentWorkspace.industry,
        theme: cardTheme,
        ttsAudios: ttsAudios,
        cardSlides: (selectedPost.card_slides || []).slice(0, cardCount),
        hookTitle: selectedPost.card_slides?.[0]?.title || selectedPost.topic,
        valueLine: currentWorkspace.value_proposition,
        onProgress: (prog) => {
          // '100%' 등의 진행률을 이쁘게 꾸며줍니다.
          if (prog === '100%') {
            setVideoProgresses(prev => ({ ...prev, [postId]: '2/2 카드뉴스·자막·음성 영상 합성 완료!' }));
          } else {
            setVideoProgresses(prev => ({ ...prev, [postId]: `2/2 카드뉴스·자막·음성 영상 합성 중... (${prog})` }));
          }
        }
      });

      const extension = shortformFileExtension(blob);
      setVideoExtensions(prev => ({ ...prev, [postId]: extension }));
      setVideoBlobs(prev => ({ ...prev, [postId]: blob }));
      const url = URL.createObjectURL(blob);
      setVideoUrls(prev => ({ ...prev, [postId]: url }));
      setVideoProgresses(prev => ({ ...prev, [postId]: '숏폼 영상 제작 완료!' }));
    } catch (err: any) {
      console.error('[SHORT FORM VIDEO GENERATOR ERROR]', err);
      setVideoProgresses(prev => ({ ...prev, [postId]: `에러 발생: ${err.message || '알 수 없는 오류'}` }));
    } finally {
      setVideoGeneratings(prev => ({ ...prev, [postId]: false }));
    }
  };

  const handleCopyShortFormTitleAndHashtags = () => {
    if (!selectedPost) return;
    const title = selectedPost.seo_title || selectedPost.topic;
    const hashtags = (selectedPost.short_script?.hashtags || ['#마케팅', '#쇼츠', '#릴스', '#틱톡']).join(' ');
    const fullText = `${title}\n\n${hashtags}`;
    navigator.clipboard.writeText(fullText);
    setCopiedField('short-video-meta');
    setTimeout(() => setCopiedField(null), 2000);
  };

  // 카드뉴스 테마 변경 핸들러
  const handleThemeChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextTheme = e.target.value as 'modern_dark' | 'clean_light' | 'emerald_pro' | 'warm_editorial';
    
    // 마스터 계정은 언제나 전체 테마에 접근 가능
    if (!isMasterUser && currentWorkspace.plan_tier !== 'pro' && (nextTheme === 'emerald_pro' || nextTheme === 'warm_editorial')) {
      setErrorMsg('에메랄드 프로 및 클래식 웜북톤 디자인 테마는 Pro 요금제 이상에서만 선택하실 수 있습니다.');
      return;
    }

    setLoadingAction('theme');
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const result = await updateWorkspaceTheme(currentWorkspace.id, nextTheme);
      if (result.success) {
        setCardTheme(nextTheme);
        setSuccessMsg(`카드뉴스 디자인 테마가 '${nextTheme}'로 변경되었습니다. 이후 새로 생성되는 카드뉴스 콘텐츠에 즉시 반영됩니다.`);
      } else {
        setErrorMsg(result.error || '디자인 테마 변경 중 오류가 발생했습니다.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || '테마 변경 중 서버 응답 오류가 발생했습니다.');
    } finally {
      setLoadingAction(null);
    }
  };

  // 1. 비상 자동화 정지 스위치 토글
  const handleToggleActive = async () => {
    const nextState = !isActive;
    setLoadingAction('toggle');
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const result = await toggleWorkspaceActive(currentWorkspace.id, nextState);
      if (result.success) {
        setIsActive(nextState);
        setSuccessMsg(`자동화 상태가 ${nextState ? '활성화(ON)' : '일시정지(OFF)'}로 업데이트되었습니다.`);
      } else {
        setErrorMsg(result.error || '상태 업데이트 중 실패했습니다.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || '상태 업데이트 중 서버 응답 오류가 발생했습니다.');
    } finally {
      setLoadingAction(null);
    }
  };

  const syncCardVisualStyle = (next: 'simple' | 'user_photo') => {
    cardVisualStyleRef.current = next;
    userChosePhotoModeRef.current = next === 'user_photo';
    setCardVisualStyle(next);
    if (next !== 'user_photo') {
      setErrorMsg((prev) => (prev && prev.includes('1장 이상의 사진') ? null : prev));
    }
  };

  const readCheckedCardVisualStyle = (): 'simple' | 'user_photo' => {
    if (typeof document === 'undefined') return cardVisualStyleRef.current;
    const checked = document.querySelector('input[name="cardVisualStyle"]:checked') as HTMLInputElement | null;
    return checked?.value === 'user_photo' ? 'user_photo' : 'simple';
  };

  const usableUploadedImages = (images: string[]) =>
    images.filter((item) => typeof item === 'string' && item.trim().length > 0);

  const resetManualGenerationSession = () => {
    setUserImages([]);
    syncCardVisualStyle('simple');
    userChosePhotoModeRef.current = false;
  };

  const closeManualGenerationModal = () => {
    resetManualGenerationSession();
    setIsGenModalOpen(false);
  };

  // 2. 수동 1건 생성 테스트 버튼
  const handleTriggerManual = () => {
    resetManualGenerationSession();
    setErrorMsg(null);
    setIsGenModalOpen(true);
  };

  // 실제 수동 콘텐츠 생성 파이프라인 구동
  const handleStartManualGeneration = async () => {
    if (!isMasterUser && currentWorkspace.used_credits >= currentWorkspace.monthly_credits) {
      setErrorMsg('월 제공 크레딧을 모두 소진하여 신규 생성이 불가능합니다.');
      closeManualGenerationModal();
      return;
    }

    const selectedStyle = readCheckedCardVisualStyle();
    const usableImages = usableUploadedImages(userImages);
    const usableImageCount = usableImages.length;
    let payloadStyle: 'simple' | 'user_photo' = selectedStyle === 'user_photo' ? 'user_photo' : 'simple';
    const checkedRadio =
      typeof document === 'undefined'
        ? null
        : (document.querySelector('input[name="cardVisualStyle"]:checked') as HTMLInputElement | null)?.value ?? null;

    console.log('[DashboardClient] triggerManualGeneration payload', {
      workspaceId: currentWorkspace.id,
      selectedStyle,
      payloadStyle,
      photoCount: userImages.length,
      usableImageCount,
      checkedRadio,
      userChosePhotoMode: userChosePhotoModeRef.current,
    });

    setIsGenModalOpen(false);
    setLoadingAction('generate');
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const result = await triggerManualGeneration(
        currentWorkspace.id,
        usableImages,
        payloadStyle
      );
      console.log('[DashboardClient] triggerManualGeneration result', {
        success: result.success,
        error: result.success ? null : result.error,
        sentStyle: payloadStyle,
        sentPhotoCount: usableImageCount,
      });
      if (result.success) {
        setSuccessMsg(`새로운 콘텐츠 기획 및 미디어 합성까지 즉시 완수했습니다! (Post ID: ${result.postId})`);
        window.location.reload();
      } else {
        setErrorMsg(result.error || '콘텐츠 생성 과정 중 오류가 발생했습니다.');
      }
    } catch (err: any) {
      console.error('[MANUAL GENERATION]', err);
      setErrorMsg(err?.message || '콘텐츠 생성 중 서버 응답 오류가 발생했습니다. 다시 로그인한 뒤 시도해 주세요.');
    } finally {
      setLoadingAction(null);
    }
  };

  // 3. 실패 건 재시도 처리
  const handleRetry = async (postId: string) => {
    setLoadingAction(`retry-${postId}`);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const result = await retryFailedPost(postId);
      if (result.success) {
        setSuccessMsg('실패된 포스트 배포/생성에 대한 재작업 및 자가치유 파이프라인 처리를 무사히 마쳤습니다.');
        window.location.reload();
      } else {
        setErrorMsg(result.error || '재시도 처리 중 다시 오류가 발생했습니다.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || '재시도 중 서버 응답 오류가 발생했습니다.');
    } finally {
      setLoadingAction(null);
    }
  };

  // 포스트 삭제 처리
  const handleDeletePost = async (postId: string) => {
    if (!window.confirm("이 마케팅 포스트를 정말 삭제하시겠습니까?")) return;
    
    setLoadingAction(`delete-${postId}`);
    setErrorMsg(null);
    setSuccessMsg(null);
    
    try {
      const response = await fetch(`/api/posts/${postId}`, {
        method: 'DELETE',
      });
      
      const result = await response.json();
      if (response.ok && result.success) {
        setSuccessMsg("포스트가 성공적으로 삭제되었습니다.");
        window.location.reload();
      } else {
        setErrorMsg(result.error || "포스트 삭제에 실패했습니다.");
      }
    } catch (err: any) {
      setErrorMsg(err.message || String(err));
    } finally {
      setLoadingAction(null);
    }
  };

  // 숏폼 대본 전체 복사 유틸리티
  const handleCopyShortFormFullScript = (post: MarketingPost) => {
    const hooks = post.short_script?.hook_variants || [
      `[버전 1] 혹시 매일 글쓰느라 밤샘하고 계신가요? 10초 만에 해결하는 법을 알려드릴게요!`,
      `[버전 2] AI 번역투 가득한 글은 이제 그만 쓰세요. 블로그가 저품질로 떨어집니다!`,
      `[버전 3] 매출을 2배 높여주는 담백하고 세련된 마케팅 기획의 핵심 비밀 3가지.`
    ];
    const scenes = (post.short_script?.scenes || [
      { timeframe: '0~3초', narration: post.short_script?.narration || '', subtitle: post.topic, visual: post.short_script?.visual_direction || '' }
    ]).slice(0, 4);
    const caption = post.short_script?.caption || `${post.topic}\n\n바쁜 소상공인과 1인 창업자를 위한 자율 마케팅 해결책! 지금 바로 경험해 보세요.`;
    const hashtags = (post.short_script?.hashtags || []).join(' ');

    const fullText = `[초반 3초 후킹 멘트 3가지 버전]\n${hooks.map((h, i) => `${i+1}. ${h}`).join('\n')}\n\n[장면별(초 단위) 대본 & 화면 자막 가이드]\n${scenes.map(s => `⏱️ ${s.timeframe}\n- 내레이션: ${s.narration}\n- 자막: ${s.subtitle}\n- 비주얼 연출: ${s.visual}`).join('\n\n')}\n\n[게시글 본문 캡션 & 추천 해시태그]\n${caption}\n${hashtags}`;

    navigator.clipboard.writeText(fullText);
    setCopiedField('short-form-full');
    setTimeout(() => setCopiedField(null), 1500);
  };

  // 4. 네이버 클립보드 복사 유틸리티
  const handleCopyToClipboard = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 1500);
  };

  // 5. 배포 플랫폼별 표시 유틸
  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-amber-50 text-amber-700 border border-amber-200/60';
      case 'drafted': return 'bg-blue-50 text-blue-700 border border-blue-200/60';
      case 'media_ready': return 'bg-purple-50 text-purple-700 border border-purple-200/60';
      case 'scheduled': return 'bg-indigo-50 text-indigo-700 border border-indigo-200/60';
      case 'published': return 'bg-indigo-50 text-indigo-700 border border-indigo-200/60';
      case 'failed': return 'bg-rose-50 text-rose-700 border border-rose-200/60';
      default: return 'bg-slate-50 text-slate-700 border border-slate-200/60';
    }
  };

  const wsQuery = `workspace_id=${currentWorkspace.id}`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <header className="bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href={`/dashboard?${wsQuery}`} className="shrink-0 text-sm sm:text-base font-extrabold tracking-tight text-slate-900">
            AI Marketing <span className="text-indigo-600">Team</span>
          </a>
          <nav className="hidden md:flex items-center gap-1 text-sm font-semibold">
            <a href={`/dashboard?${wsQuery}`} className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700">콘텐츠 관리</a>
            <a href={`/dashboard/channels?${wsQuery}`} className="px-3 py-1.5 rounded-lg text-slate-600 hover:text-indigo-600 hover:bg-slate-50 transition">채널 연동</a>
            <a href={`/dashboard/billing?${wsQuery}`} className="px-3 py-1.5 rounded-lg text-slate-600 hover:text-indigo-600 hover:bg-slate-50 transition">요금제·결제</a>
            <a href={`/dashboard/manual?${wsQuery}`} className="px-3 py-1.5 rounded-lg text-slate-600 hover:text-indigo-600 hover:bg-slate-50 transition">사용 가이드</a>
          </nav>
          <span className="text-xs font-semibold text-slate-500 truncate max-w-[160px]">{currentWorkspace.name}</span>
        </div>
        <div className="md:hidden border-t border-slate-100 px-4 py-2 flex gap-1 overflow-x-auto text-xs font-semibold">
          <a href={`/dashboard?${wsQuery}`} className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 whitespace-nowrap">콘텐츠 관리</a>
          <a href={`/dashboard/channels?${wsQuery}`} className="px-3 py-1.5 rounded-lg text-slate-600 whitespace-nowrap">채널 연동</a>
          <a href={`/dashboard/billing?${wsQuery}`} className="px-3 py-1.5 rounded-lg text-slate-600 whitespace-nowrap">요금제·결제</a>
          <a href={`/dashboard/manual?${wsQuery}`} className="px-3 py-1.5 rounded-lg text-slate-600 whitespace-nowrap">사용 가이드</a>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* 1. 상단 통계 카드 영역 */}
      <div className="flex flex-col lg:flex-row items-center justify-between gap-4 bg-white border border-slate-200 p-5 rounded-2xl shadow-sm">
        <div className="flex-1 space-y-0.5">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">{currentWorkspace.name} 대시보드</h2>
            <span className="bg-indigo-50 text-indigo-700 border border-indigo-200/50 text-[9px] font-bold px-2 py-0.5 rounded tracking-wider uppercase">
              {currentWorkspace.plan_tier === 'free_trial' ? '무료 체험판' : currentWorkspace.plan_tier} 플랜
            </span>
          </div>
          <p className="text-[11px] text-slate-500 max-w-xl">
            자율 홍보 시스템이 백그라운드 스케줄링을 통해 마케팅 원고와 카드뉴스를 안전하게 돌리고 있습니다.
          </p>
        </div>

        {/* 비상 일시 정지 및 수동 작동 배포 컨트롤 */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* 카드뉴스 디자인 테마 선택 셀렉터 */}
          <div className="flex items-center bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-lg gap-2 text-xs">
            <span className="text-[11px] font-medium text-slate-500">카드뉴스 테마</span>
            <select
              value={cardTheme}
              onChange={handleThemeChange}
              disabled={loadingAction !== null}
              className="bg-white text-slate-800 text-[11px] font-bold py-0.5 px-1.5 border border-slate-200 focus:outline-none focus:border-indigo-600 rounded-md transition"
            >
              <option value="modern_dark">🌌 모던 다크</option>
              <option value="clean_light">❄️ 미니멀 라이트</option>
              <option value="emerald_pro">
                {(isMasterUser || currentWorkspace.plan_tier === 'pro') ? '🌲 에메랄드 프로' : '🔒 에메랄드 프로 (Pro)'}
              </option>
              <option value="warm_editorial">
                {(isMasterUser || currentWorkspace.plan_tier === 'pro') ? '🍂 클래식 웜북톤' : '🔒 클래식 웜북톤 (Pro)'}
              </option>
            </select>
          </div>

          {/* 자동 배포 활성 스위치 */}
          <div className="flex items-center bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg gap-2 text-xs">
            <span className="text-[11px] font-medium text-slate-500">자동 발행 상태</span>
            <button
              onClick={handleToggleActive}
              disabled={loadingAction !== null}
              className={`relative inline-flex h-4 w-7 flex-shrink-0 cursor-pointer rounded-full border border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                isActive ? 'bg-indigo-600' : 'bg-slate-200'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition duration-200 ease-in-out ${
                  isActive ? 'translate-x-3' : 'translate-x-0'
                }`}
              />
            </button>
            <span className={`text-[10px] font-bold ${isActive ? 'text-indigo-600' : 'text-slate-400'}`}>
              {isActive ? 'ON' : 'OFF'}
            </span>
          </div>

          {/* 서비스 정보 수정 버튼 */}
          <button
            onClick={() => setIsProfileModalOpen(true)}
            disabled={loadingAction !== null}
            className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 hover:text-slate-900 px-3 py-2 rounded-lg text-[11px] font-semibold transition flex items-center gap-1 cursor-pointer h-[32px]"
          >
            <Settings className="w-3.5 h-3.5 text-slate-400" />
            <span>서비스 정보 수정</span>
          </button>

          {/* 수동 생성 테스트 버튼 */}
          <button
            onClick={handleTriggerManual}
            disabled={loadingAction !== null}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-xl text-[11px] font-semibold transition shadow-sm active:scale-95 disabled:opacity-50 flex items-center gap-1 cursor-pointer h-[32px]"
          >
            {loadingAction === 'generate' ? (
              <RotateCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {loadingAction === 'generate' ? '렌더링 중...' : '지금 수동 1건 생성'}
          </button>
        </div>
      </div>

      {/* 2. 에러 및 성공 알림배너 */}
      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 p-2.5 rounded-lg text-xs text-center">
          ⚠️ {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="bg-indigo-50 border border-indigo-200 text-indigo-800 p-2.5 rounded-lg text-xs text-center">
          🎉 {successMsg}
        </div>
      )}

      {/* 상단 노란색 실패 안내 배너 (FAILED 항목이 1개 이상 있을 때만 노출) */}
      {posts.some(post => post.status === 'failed') && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 p-3 rounded-lg text-xs text-center font-semibold shadow-sm flex items-center justify-center gap-2">
          <span>⚠️</span>
          <span>현재 대시보드에 생성 실패(FAILED) 건이 존재합니다. 해당 항목들의 [삭제] 버튼을 눌러 목록을 정리해 주십시오.</span>
        </div>
      )}

      {/* 2.5 유입 성과 리포트 요약 KPI 4종 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center gap-3 shadow-sm">
          <div className="h-10 w-10 flex items-center justify-center rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600">
            <Eye className="w-4 h-4" strokeWidth={1.75} />
          </div>
          <div>
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">총 가이드 조회수</h4>
            <p className="text-lg font-bold tabular-nums tracking-tight text-slate-900 mt-0.5">{totalViews.toLocaleString()} 회</p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center gap-3 shadow-sm">
          <div className="h-10 w-10 flex items-center justify-center rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600">
            <MousePointerClick className="w-4 h-4" strokeWidth={1.75} />
          </div>
          <div>
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">총 랜딩페이지 클릭수</h4>
            <p className="text-lg font-bold tabular-nums tracking-tight text-slate-900 mt-0.5">{totalClicks.toLocaleString()} 회</p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center gap-3 shadow-sm">
          <div className="h-10 w-10 flex items-center justify-center rounded-xl bg-violet-50 border border-violet-100 text-violet-600">
            <TrendingUp className="w-4 h-4" strokeWidth={1.75} />
          </div>
          <div>
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">평균 전환율 (CVR)</h4>
            <p className="text-lg font-bold tabular-nums tracking-tight text-slate-900 mt-0.5">{conversionRate}%</p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">이달의 사용 크레딧</h3>
            <span className="text-[10px] font-semibold text-slate-400">매월 1일 리셋</span>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between items-baseline">
              <span className="text-lg font-bold tabular-nums tracking-tight text-slate-900">
                {currentWorkspace.used_credits} <span className="text-xs font-normal text-slate-400">/ {currentWorkspace.monthly_credits} 회</span>
              </span>
              <span className="text-[10px] font-semibold text-indigo-600">
                {Math.round((currentWorkspace.used_credits / currentWorkspace.monthly_credits) * 100)}% 소모
              </span>
            </div>
            {/* 프로그레스 바 */}
            <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden border border-slate-200/50">
              <div
                style={{ width: `${(currentWorkspace.used_credits / currentWorkspace.monthly_credits) * 100}%` }}
                className="bg-indigo-600 h-full rounded-full transition-all duration-500"
              />
            </div>
          </div>
        </div>
      </div>

        {/* 금칙어 제어 카드 */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2 shadow-sm">
          <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">설정된 필터 금칙어</h3>
          <div className="flex flex-wrap gap-1">
            {currentWorkspace.forbidden_words && currentWorkspace.forbidden_words.length > 0 ? (
              currentWorkspace.forbidden_words.map((word, idx) => (
                <span
                  key={idx}
                  className="bg-slate-100 text-slate-700 border border-slate-200 rounded-md px-2 py-0.5 text-[10px] font-medium"
                >
                  {word}
                </span>
              ))
            ) : (
              <span className="text-[10px] text-slate-400">설정된 금칙어가 없습니다.</span>
            )}
          </div>
          <p className="text-[10px] text-slate-400 leading-tight">
            * 에이전트가 본문 내 위의 단어를 감지하면 감점을 부과하고 재작성을 트리거합니다.
          </p>
        </div>

      {/* 4. 홍보글 히스토리 테이블 */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/50">
          <h3 className="text-xs font-bold text-slate-900">콘텐츠 라이브러리 및 발행 이력</h3>
          <p className="text-[10px] text-slate-500 mt-0.5">대시보드에서 각 플랫폼의 상태와 검수 이력을 실시간 모니터링할 수 있습니다.</p>
        </div>

        {posts.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="p-2.5 pl-4">주제 & 톤앤매너</th>
                  <th className="p-2.5">상태</th>
                  <th className="p-2.5">비평가 점수</th>
                  <th className="p-2.5 min-w-[220px]">수정이력</th>
                  <th className="p-2.5">발행 성과 링크</th>
                  <th className="p-2.5 pr-4 text-center">동작</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {posts.map((post) => (
                  <tr key={post.id} className="hover:bg-slate-50/50 transition">
                    {/* 주제 및 톤앤매너 */}
                    <td className="p-2.5 pl-4 space-y-0.5 max-w-xs">
                      <div className="font-semibold text-slate-900 truncate text-xs">{post.topic}</div>
                      <div className="flex gap-2">
                        <span className="text-[9px] bg-slate-100 text-slate-500 border border-slate-200 px-1.5 py-0.2 rounded font-medium">
                          카드·숏폼 {post.tone_type}
                        </span>
                        <span className="text-[9px] text-indigo-600 font-mono">
                          /{post.slug}
                        </span>
                      </div>
                    </td>

                    {/* 상태 뱃지 */}
                    <td className="p-2.5">
                      <span className={`px-2 py-0.5 rounded text-[9px] font-semibold uppercase ${getStatusBadgeClass(post.status)}`}>
                        {post.status}
                      </span>
                    </td>

                    {/* 비평가 점수 */}
                    <td className="p-2.5 font-bold tabular-nums">
                      {post.critic_score !== undefined ? (
                        <span className={post.critic_score >= 80 ? 'text-indigo-600' : 'text-rose-600'}>
                          {post.critic_score} 점
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>

                    {/* 수정 이력 */}
                    <td className="p-2.5 text-slate-500 min-w-[220px]">
                      {post.status === 'failed' || post.critic_score === 0 ? (
                        <span className="text-rose-600 bg-rose-50 border border-rose-100 px-1.5 py-0.5 rounded text-[10px] font-medium">생성 실패</span>
                      ) : post.status === 'pending' ? (
                        <span className="text-slate-500 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded text-[10px] font-medium">생성 대기</span>
                      ) : (post.status === 'scheduled' || post.status === 'published' || post.status === 'drafted' || post.status === 'media_ready') && post.critic_score && post.critic_score >= 1 ? (
                        (post.critic_score || 0) >= 80 && !/\[문체 경고\]|\[분량 경고\]|분량 부족/.test(post.critic_feedback || '') ? (
                          <span className="text-indigo-600 bg-indigo-50 border border-indigo-100/50 px-1.5 py-0.5 rounded text-[10px] font-medium">
                            통과 · {post.critic_score}점
                          </span>
                        ) : (
                          <span className="inline-block max-w-[240px] whitespace-normal break-keep leading-snug text-rose-600 bg-rose-50 border border-rose-100 px-1.5 py-0.5 rounded text-[10px] font-medium">
                            {summarizeCriticFail(post.critic_feedback, post.critic_score, measurePostChannelChars(post))}
                          </span>
                        )
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>

                    {/* 발행 링크 */}
                    <td className="p-2.5">
                      <div className="flex flex-col gap-1.5">
                        {/* SCHEDULED / PUBLISHED 상태일 때 [SEO 가이드 보기 ↗] 항상 노출 */}
                        {(post.status === 'scheduled' || post.status === 'published') && (
                          <a
                            href={`/guide/${currentWorkspace.slug}/${post.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-100 px-1.5 py-0.5 rounded font-bold transition inline-flex items-center gap-0.5 max-w-fit"
                          >
                            SEO 가이드 보기 ↗
                          </a>
                        )}

                        {/* published 이면서 소셜 배포 성공 링크가 있을 때 노출 */}
                        {post.status === 'published' && post.published_urls && Object.keys(post.published_urls).length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {Object.entries(post.published_urls).map(([key, url]) => {
                              if (key === 'seo_guide') return null;
                              return (
                                <a
                                  key={key}
                                  href={url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[10px] bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-100 px-1.5 py-0.5 rounded font-medium transition"
                                >
                                  {key === 'threads' ? 'Threads' : key === 'instagram_carousel' ? '인스타' : key === 'youtube_shorts' ? '쇼츠' : key === 'tiktok' ? '틱톡' : key}
                                </a>
                              );
                            })}
                          </div>
                        )}

                        {/* scheduled 이고 타 플랫폼 발행 대기중일 때 */}
                        {post.status === 'scheduled' && (
                          <span className="text-[10px] text-slate-400">타 플랫폼 발행 대기 중...</span>
                        )}

                        {/* pending 이거나 drafted 일 때 */}
                        {post.status !== 'scheduled' && post.status !== 'published' && (
                          <span className="text-[10px] text-slate-300">-</span>
                        )}
                      </div>
                    </td>

                    {/* 액션 동작 */}
                    <td className="p-2.5 pr-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        {post.status === 'failed' || post.status === 'pending' ? (
                          <button
                            onClick={() => handleDeletePost(post.id)}
                            disabled={loadingAction === `delete-${post.id}`}
                            className="text-[10px] bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 px-2 py-1 rounded transition font-bold cursor-pointer"
                          >
                            {loadingAction === `delete-${post.id}` ? '삭제 중...' : '삭제'}
                          </button>
                        ) : (
                          <>
                            {/* 네이버 원클릭 복사 및 이미지 다운로드 */}
                            <button
                              onClick={() => {
                                setSelectedPost(post);
                                setModalTab('blog');
                              }}
                              className="text-[10px] bg-white hover:bg-slate-50 text-slate-700 px-2 py-1 rounded border border-slate-200 transition font-bold cursor-pointer"
                            >
                              원클릭 복사 & 뷰어
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-16 text-slate-400 leading-relaxed bg-white">
            <p className="text-sm font-medium">아직 생성된 홍보 아티클이 없습니다.</p>
            <p className="text-xs text-slate-400 mt-1">위의 [지금 수동 1건 생성] 버튼을 누르거나 10분 주기 정시 크론을 기다려 보세요!</p>
          </div>
        )}
      </div>

      {/* 5. 복사용 모달 창 구현 */}
      {selectedPost && (
        <div className="fixed inset-0 bg-slate-900/30 backdrop-blur-[2px] z-50 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white border border-slate-200 w-full max-w-2xl rounded-2xl overflow-x-hidden break-words shadow-sm flex flex-col max-h-[92vh] sm:max-h-[85vh]">
            {/* 모달 헤더 */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div>
                <h3 className="text-base font-bold text-slate-900">네이버 대기열 복사함 & 카드 이미지 다운로더</h3>
                <p className="text-[10px] text-slate-400 mt-0.5">네이버 카페 및 블로그는 크롤링 제한으로 인하여 [원클릭 복사] 후 수동 업로드를 권장합니다.</p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (currentVideoGenerating) {
                    alert("숏폼 영상이 합성 중입니다. 안전한 생성을 위해 합성 완료 전까지는 닫을 수 없습니다.");
                    return;
                  }
                  setSelectedPost(null);
                  setCopiedField(null);
                }}
                className="text-slate-400 hover:text-slate-900 font-bold p-1 hover:bg-slate-100 rounded-lg transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 모달 탭 스위처 */}
            <div className="bg-slate-50/50 flex border-b border-slate-200 px-5">
              <button
                onClick={() => setModalTab('blog')}
                className={`px-3 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer ${
                  modalTab === 'blog' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-400 hover:text-slate-600'
                }`}
              >
                네이버 블로그 원고
              </button>
              <button
                onClick={() => setModalTab('cafe')}
                className={`px-3 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer ${
                  modalTab === 'cafe' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-400 hover:text-slate-600'
                }`}
              >
                네이버 카페 원고
              </button>
              <button
                onClick={() => setModalTab('images')}
                className={`px-3 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer ${
                  modalTab === 'images' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-400 hover:text-slate-600'
                }`}
              >
                카드뉴스 슬라이드 다운로드
              </button>
              <button
                onClick={() => setModalTab('short_form')}
                className={`px-3 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer ${
                  modalTab === 'short_form' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-400 hover:text-slate-600'
                }`}
              >
                📹 숏폼 대본 (쇼츠/틱톡/릴스)
              </button>
            </div>

            {/* 모달 내용 바디 */}
            <div className="p-5 overflow-y-auto overflow-x-hidden break-words flex-1 space-y-4 max-w-4xl mx-auto px-4 sm:px-6 w-full">
              {/* 블로그 탭 */}
              {modalTab === 'blog' && (
                <div className="space-y-3">
                  {/* 제목 */}
                  <div className="space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">포스팅 제목</span>
                      <button
                        onClick={() => handleCopyToClipboard(selectedPost.naver_title || '', 'blog-title')}
                        className="text-[10px] bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1 rounded font-bold cursor-pointer transition shadow-sm"
                      >
                        {copiedField === 'blog-title' ? '복사 완료!' : '복사하기'}
                      </button>
                    </div>
                    <input
                      type="text"
                      readOnly
                      value={selectedPost.naver_title || ''}
                      className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-600 rounded-lg px-3.5 py-2 text-xs text-slate-900"
                    />
                  </div>

                  {(selectedPost.critic_feedback?.includes('[분량 경고]') || selectedPost.critic_feedback?.includes('분량 부족')) && (
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 leading-relaxed">
                      재작성 후에도 원고 분량이 기준에 미달합니다. 블로그·카페 글자 수를 한 번 더 확인해 주세요.
                    </p>
                  )}
                  {selectedPost.critic_feedback?.includes('[문체 경고]') && !selectedPost.critic_feedback?.includes('분량 부족') && (
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 leading-relaxed">
                      재작성 후에도 금지 문체가 남아 있습니다. 본문을 한 번 더 확인해 주세요.
                    </p>
                  )}
                  {selectedPost.critic_feedback?.includes('[문체 경고]') && selectedPost.critic_feedback?.includes('분량 부족') && /금지 표현|질문형 도입|플레이스홀더|공식 링크|허위|대가성|프로필 특장점|본문 중간 CTA|카페 원고가 블로그와 동일|가이드 구조/.test(selectedPost.critic_feedback || '') && (
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 leading-relaxed">
                      재작성 후에도 금지 문체가 남아 있습니다. 본문을 한 번 더 확인해 주세요.
                    </p>
                  )}

                  {/* 본문 */}
                  <div className="space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">포스팅 본문 (친근한 블로그 구어체 스타일)</span>
                      <button
                        onClick={() => handleCopyToClipboard(displayNaverContent, 'blog-body')}
                        className="text-[10px] bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1 rounded font-bold cursor-pointer transition shadow-sm"
                      >
                        {copiedField === 'blog-body' ? '복사 완료!' : '복사하기'}
                      </button>
                    </div>
                    <textarea
                      readOnly
                      rows={8}
                      value={displayNaverContent}
                      className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-600 rounded-lg px-3.5 py-2 text-xs text-slate-900 font-mono resize-none leading-relaxed"
                    />
                  </div>
                </div>
              )}

              {/* 카페 탭 */}
              {modalTab === 'cafe' && (
                <div className="space-y-3">
                  {/* 제목 */}
                  <div className="space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">카페 글 제목</span>
                      <button
                        onClick={() => handleCopyToClipboard(displayCafeTitle, 'cafe-title')}
                        className="text-[10px] bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1 rounded font-bold cursor-pointer transition shadow-sm"
                      >
                        {copiedField === 'cafe-title' ? '복사 완료!' : '복사하기'}
                      </button>
                    </div>
                    <input
                      type="text"
                      readOnly
                      value={displayCafeTitle}
                      className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-600 rounded-lg px-3.5 py-2 text-xs text-slate-900"
                    />
                  </div>

                  {(selectedPost.critic_feedback?.includes('[분량 경고]') || selectedPost.critic_feedback?.includes('분량 부족')) && (
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 leading-relaxed">
                      재작성 후에도 원고 분량이 기준에 미달합니다. 블로그·카페 글자 수를 한 번 더 확인해 주세요.
                    </p>
                  )}
                  {selectedPost.critic_feedback?.includes('[문체 경고]') && !selectedPost.critic_feedback?.includes('분량 부족') && (
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 leading-relaxed">
                      재작성 후에도 금지 문체가 남아 있습니다. 본문을 한 번 더 확인해 주세요.
                    </p>
                  )}
                  {selectedPost.critic_feedback?.includes('[문체 경고]') && selectedPost.critic_feedback?.includes('분량 부족') && /금지 표현|질문형 도입|플레이스홀더|공식 링크|허위|대가성|프로필 특장점|본문 중간 CTA|카페 원고가 블로그와 동일|가이드 구조/.test(selectedPost.critic_feedback || '') && (
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 leading-relaxed">
                      재작성 후에도 금지 문체가 남아 있습니다. 본문을 한 번 더 확인해 주세요.
                    </p>
                  )}

                  {/* 본문 */}
                  <div className="space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">카페 포스팅 본문 (커뮤니티 바이럴 정보공유형 스타일)</span>
                      <button
                        onClick={() => handleCopyToClipboard(displayCafeContent, 'cafe-body')}
                        className="text-[10px] bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1 rounded font-bold cursor-pointer transition shadow-sm"
                      >
                        {copiedField === 'cafe-body' ? '복사 완료!' : '복사하기'}
                      </button>
                    </div>
                    <textarea
                      readOnly
                      rows={8}
                      value={displayCafeContent}
                      className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-600 rounded-lg px-3.5 py-2 text-xs text-slate-900 font-mono resize-none leading-relaxed"
                    />
                  </div>
                </div>
              )}

              {/* 카드 이미지 탭 */}
              {modalTab === 'images' && (
                <div className="space-y-3">
                  {/* 사진 추가/교체 및 재생성 업로더 */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-slate-800">📸 실사 이미지 추가 및 전체 교체</span>
                        <p className="text-[10px] text-slate-500 mt-0.5">사용자 보유 실제 시공/현장/제품 사진들을 최대 5장 첨부하여 카드뉴스를 새로 합성합니다.</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={isReRendering}
                        onClick={async () => {
                          if (!selectedPost) return;
                          if (!isMasterUser && currentWorkspace.used_credits >= currentWorkspace.monthly_credits) {
                            alert('월 제공 크레딧을 모두 소진하여 AI 카드 재생성을 할 수 없습니다.');
                            return;
                          }
                          setIsReRendering(true);
                          const result = await regenerateCardNewsWithAi(currentWorkspace.id, selectedPost.id);
                          setIsReRendering(false);
                          if (!result.success) {
                            alert(result.error || 'AI 카드 재생성에 실패했습니다.');
                            return;
                          }
                          window.location.reload();
                        }}
                        className={`text-center text-[11px] font-bold px-3 py-1.5 rounded-lg border transition shadow-sm ${
                          isReRendering
                            ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                            : 'bg-white hover:bg-slate-50 border-indigo-200 text-indigo-700'
                        }`}
                      >
                        {isReRendering ? '🔄 재생성 중...' : 'AI 배경 수동 재생성 (크레딧 1회)'}
                      </button>
                      <label className={`text-center text-[11px] font-bold px-3 py-1.5 rounded-lg border transition cursor-pointer shadow-sm ${
                        isReRendering 
                          ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                          : 'bg-indigo-600 hover:bg-indigo-700 border-indigo-600 text-white'
                      }`}>
                        {isReRendering ? '🔄 재생성 중...' : '📸 사진 업로드 & 새로 합성하기'}
                        {!isReRendering && (
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={async (e) => {
                              const files = Array.from(e.target.files || []);
                              if (files.length === 0) return;
                              if (files.length > 5) {
                                alert("사진은 최대 5장까지만 선택할 수 있습니다.");
                                return;
                              }
                              setIsReRendering(true);
                              const resizedImages: string[] = [];
                              for (const file of files) {
                                try {
                                  const resized = await resizeAndConvertToBase64(file);
                                  resizedImages.push(resized);
                                } catch (err) {
                                  console.error("Resizing failed:", err);
                                }
                              }
                              await handleReRenderWithImages(selectedPost.id, resizedImages);
                            }}
                          />
                        )}
                      </label>
                      </div>
                    </div>
                  </div>

                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    합성된 카드뉴스 이미지 목록 (우클릭 다운로드 혹은 새 탭 링크)
                  </span>
                  
                  {visibleCardImageUrls(selectedPost.card_image_urls, selectedPost.card_slides).length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {visibleCardImageUrls(selectedPost.card_image_urls, selectedPost.card_slides).map((url, idx) => (
                        <div key={idx} className="bg-slate-50 border border-slate-200 rounded-lg overflow-hidden p-2 flex flex-col justify-between">
                          <img
                            src={url}
                            alt={`슬라이드 ${idx + 1}`}
                            className="aspect-[4/5] object-cover w-full rounded-md shadow-sm border border-slate-200/50 mb-2"
                          />
                          <div className="text-center">
                            <span className="text-[10px] font-semibold block text-slate-500 mb-1.5">슬라이드 {idx + 1}</span>
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] bg-white hover:bg-slate-50 border border-slate-200 text-indigo-600 px-2 py-1 rounded font-bold transition block"
                            >
                              새 탭에서 열기 &darr;
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-10 text-slate-400 italic bg-slate-50 rounded-lg border border-slate-200">
                      합성된 카드뉴스 이미지가 아직 없습니다.
                    </div>
                  )}
                </div>
              )}

              {/* 📹 숏폼 대본 (쇼츠/틱톡/릴스) 탭 */}
              {modalTab === 'short_form' && (
                <div className="space-y-4">
                  {/* 사진 추가/교체 및 재생성 업로더 */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-slate-800">📸 실사 이미지 추가 및 전체 교체</span>
                        <p className="text-[10px] text-slate-500 mt-0.5">사용자 보유 실제 시공/현장/제품 사진들을 최대 5장 첨부하여 숏폼 비디오용 카드뉴스를 새로 합성합니다.</p>
                      </div>
                      <label className={`text-center text-[11px] font-bold px-3 py-1.5 rounded-lg border transition cursor-pointer shadow-sm ${
                        isReRendering 
                          ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                          : 'bg-indigo-600 hover:bg-indigo-700 border-indigo-600 text-white'
                      }`}>
                        {isReRendering ? '🔄 재생성 중...' : '📸 사진 업로드 & 새로 합성하기'}
                        {!isReRendering && (
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={async (e) => {
                              const files = Array.from(e.target.files || []);
                              if (files.length === 0) return;
                              if (files.length > 5) {
                                alert("사진은 최대 5장까지만 선택할 수 있습니다.");
                                return;
                              }
                              setIsReRendering(true);
                              const resizedImages: string[] = [];
                              for (const file of files) {
                                try {
                                  const resized = await resizeAndConvertToBase64(file);
                                  resizedImages.push(resized);
                                } catch (err) {
                                  console.error("Resizing failed:", err);
                                }
                              }
                              await handleReRenderWithImages(selectedPost.id, resizedImages);
                            }}
                          />
                        )}
                      </label>
                    </div>
                  </div>

                  <div className="flex justify-between items-center bg-indigo-50 border border-indigo-100 p-3 rounded-lg">
                    <div>
                      <span className="text-xs font-bold text-indigo-800">📹 30초 숏폼 (AI 성우 음성·자막 자동 영상) 대본</span>
                      <p className="text-[10px] text-indigo-600 mt-0.5">쇼츠, 틱톡, 릴스 촬영과 업로드에 즉시 사용 가능한 올인원 패키지입니다.</p>
                    </div>
                    <button
                      onClick={() => handleCopyShortFormFullScript(selectedPost)}
                      className="text-[10px] bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg font-bold cursor-pointer transition shadow-sm whitespace-nowrap"
                    >
                      {copiedField === 'short-form-full' ? '✓ 복사완료' : '⚡ 대본 전체 복사'}
                    </button>
                  </div>

                  {/* 🎬 Pro 전용 원클릭 숏폼 영상 자동 생성기 */}
                  <div className="bg-slate-50/50 border border-slate-200 rounded-xl p-4 space-y-4 shadow-sm">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                          <span>🎬</span> Pro 전용: AI 성우 음성 포함 숏폼 영상 원클릭 생성
                        </h4>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          배경 모션 스타일을 고른 뒤, AI 성우와 카드뉴스·자막을 한 번에 세로형 영상으로 합성합니다.
                        </p>
                      </div>
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto sm:shrink-0">
                        {selectedPost && ttsAudiosCache[`${selectedPost.id}::${ttsVoicePersona}`] && (
                          <label className="flex items-center gap-1.5 text-xs text-slate-500 font-bold cursor-pointer select-none bg-white hover:bg-slate-100 border border-slate-200 px-3 py-2 rounded-lg shadow-sm transition">
                            <input
                              type="checkbox"
                              checked={!!forceRegenerateTts[`${selectedPost.id}::${ttsVoicePersona}`]}
                              onChange={(e) =>
                                setForceRegenerateTts((prev) => ({
                                  ...prev,
                                  [`${selectedPost.id}::${ttsVoicePersona}`]: e.target.checked,
                                }))
                              }
                              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            <span>🔄 성우 음성 새로 녹음 (재생성)</span>
                          </label>
                        )}
                        <button
                          type="button"
                          onClick={async (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            try {
                              await unlockShortformAudio();
                            } catch (audioUnlockErr) {
                              console.warn('[SHORT VIDEO] AudioContext unlock failed:', audioUnlockErr);
                            }
                            const cacheKey = selectedPost ? `${selectedPost.id}::${ttsVoicePersona}` : '';
                            handleGenerateShortVideo(cacheKey ? !!forceRegenerateTts[cacheKey] : false);
                          }}
                          disabled={currentVideoGenerating}
                          className={`w-full sm:w-auto text-xs font-extrabold px-4 py-2.5 rounded-lg cursor-pointer transition shadow-sm whitespace-nowrap ${
                            currentVideoGenerating
                              ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                              : 'bg-indigo-600 hover:bg-indigo-700 text-white hover:scale-105 active:scale-95'
                          }`}
                        >
                          {currentVideoGenerating ? '⚡ 숏폼 영상 합성 중...' : '🎬 AI 성우 음성 포함 숏폼 영상 원클릭 생성'}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">숏폼 배경 모션 스타일</span>
                      <div className="grid gap-2">
                        {[
                          { id: 'stock' as const, label: '🎥 실사 스톡 동영상 배경 (저비용·움직임 우선)', desc: '업로드 사진·영상이 있으면 먼저 쓰고, 나머지는 업종 허용 키워드로 스톡 영상을 찾아 세로로 합성합니다.' },
                          { id: 'magazine' as const, label: '🖼️ AI 실사 매거진 모션 (장면 통제형 · 크레딧 사용)', desc: '업로드 사진·영상이 있으면 먼저 쓰고, 빈 장면만 실내·오브제 AI 실사로 채워 줌인·패닝합니다.' },
                        ].map((mode) => {
                          const selected = shortMotionStyle === mode.id;
                          return (
                            <label
                              key={mode.id}
                              className={`flex gap-2.5 items-start p-3 rounded-lg border cursor-pointer transition ${
                                selected
                                  ? 'bg-indigo-50 border-indigo-500'
                                  : 'bg-white border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              <input
                                type="radio"
                                name="shortMotionStyle"
                                className="mt-0.5 accent-indigo-600"
                                checked={selected}
                                onChange={() => setShortMotionStyle(mode.id)}
                              />
                              <span className="flex flex-col">
                                <span className="text-xs font-bold text-slate-800">{mode.label}</span>
                                <span className="text-[10px] text-slate-500 leading-normal">{mode.desc}</span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">AI 성우 목소리 선택</span>
                        <span className="text-[10px] text-slate-400">기본: 30대 여성 아나운서</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {VOICE_PERSONAS.map((persona) => {
                          const selected = ttsVoicePersona === persona.id;
                          const previewing = ttsPreviewing === persona.id;
                          return (
                            <div
                              key={persona.id}
                              className={`flex items-start gap-2 p-3 rounded-lg border transition ${
                                selected
                                  ? 'bg-indigo-50 border-indigo-500'
                                  : 'bg-white border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              <label className="flex flex-1 gap-2.5 items-start cursor-pointer min-w-0">
                                <input
                                  type="radio"
                                  name="ttsVoicePersona"
                                  className="mt-0.5 accent-indigo-600 shrink-0"
                                  checked={selected}
                                  onChange={() => setTtsVoicePersona(persona.id)}
                                />
                                <span className="flex flex-col min-w-0">
                                  <span className="text-xs font-bold text-slate-800 leading-snug">{persona.label}</span>
                                  <span className="text-[10px] text-slate-500 leading-normal mt-0.5">{persona.desc}</span>
                                </span>
                              </label>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  void handleTtsPreview(persona.id);
                                }}
                                disabled={!!ttsPreviewing && !previewing}
                                className={`shrink-0 text-[10px] font-bold px-2 py-1 rounded-md border transition ${
                                  previewing
                                    ? 'bg-indigo-600 text-white border-indigo-600'
                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                } disabled:opacity-50`}
                                title="성우 미리듣기"
                              >
                                {previewing ? '⏹ 정지' : '🔊 미리듣기'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Pro 플랜 업그레이드 경고 안내 */}
                    {currentProUpgradeAlert && (
                      <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs p-3.5 rounded-lg text-center font-bold shadow-sm flex items-center justify-center gap-2 animate-pulse">
                        <span>⚠️</span>
                        <span>{currentProUpgradeAlert}</span>
                      </div>
                    )}

                    {/* 합성 중 상태바 */}
                    {currentVideoGenerating && (
                      <div className="bg-white border border-slate-200 rounded-lg p-3 text-center space-y-2.5 shadow-sm">
                        <div className="flex items-center justify-center gap-2">
                          <span className="animate-spin h-3.5 w-3.5 border-2 border-indigo-600 border-t-transparent rounded-full" />
                          <span className="text-xs font-bold text-slate-700">{currentVideoProgress}</span>
                        </div>
                        {/* 프로그레스 바 */}
                        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                          <div 
                            className="bg-indigo-600 h-full transition-all duration-300 ease-out" 
                            style={{
                              width: `${(() => {
                                if (currentVideoProgress.includes('100%') || currentVideoProgress.includes('완료')) return 100;
                                if (currentVideoProgress.includes('1/2')) return 25;
                                if (currentVideoProgress.includes('리소스') || currentVideoProgress.includes('디코딩')) return 35;
                                const match = currentVideoProgress.match(/\((\d+)%\)/);
                                if (match) return 35 + (parseInt(match[1], 10) * 0.65);
                                return 50;
                              })()}%`
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {/* 완성된 비디오 다운로드 및 미리보기 플레이어 */}
                    {currentVideoUrl && (
                      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col items-center space-y-4 shadow-sm">
                        <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                          <span>🎉</span> 자동 생성 완료된 숏폼 미리보기 (소리 포함)
                        </span>
                        
                        {/* 모바일 폭에 맞춘 9:16 미리보기 */}
                        <div className="relative border-[6px] border-slate-200 rounded-3xl overflow-hidden shadow-sm bg-black w-full max-w-[min(86vw,320px)] aspect-[9/16] flex items-center justify-center">
                          <video
                            src={currentVideoUrl}
                            controls
                            loop
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-contain bg-black"
                          />
                        </div>

                        <div className="flex flex-wrap gap-3 justify-center w-full">
                          <button
                            type="button"
                            onClick={() => {
                              if (!currentVideoBlob || !selectedPost) return;
                              void saveShortformVideo(
                                currentVideoBlob,
                                `${selectedPost.seo_title || 'short_form_video'}${currentVideoExtension}`
                              );
                            }}
                            className="inline-flex items-center justify-center gap-1.5 text-xs bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-4 py-2.5 rounded-lg shadow-sm transition hover:scale-105 active:scale-95 cursor-pointer w-full sm:w-auto"
                          >
                            <span>⬇️ 완성된 숏폼 영상 저장/다운로드</span>
                          </button>
                          <a
                            href={currentVideoUrl}
                            download={`${selectedPost.seo_title || 'short_form_video'}${currentVideoExtension}`}
                            className="inline-flex items-center justify-center gap-1.5 text-xs bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-bold px-4 py-2.5 rounded-lg shadow-sm transition hover:scale-105 active:scale-95 cursor-pointer w-full sm:w-auto"
                          >
                            <span>파일로 받기</span>
                          </a>

                          <button
                            onClick={handleCopyShortFormTitleAndHashtags}
                            className="inline-flex items-center gap-1.5 text-xs bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-bold px-4 py-2.5 rounded-lg shadow-sm transition hover:scale-105 active:scale-95 cursor-pointer"
                          >
                            {copiedField === 'short-video-meta' ? '✓ 복사완료' : '📋 쇼츠/릴스 제목·해시태그 복사'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 1. 초반 3초 후킹 멘트 */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      1. 초반 3초 후킹 멘트 (시선 고정 첫 마디 3가지 버전)
                    </span>
                    <div className="space-y-1">
                      {(selectedPost.short_script?.hook_variants || [
                        `[버전 1] 혹시 매일 글쓰느라 밤샘하고 계신가요? 10초 만에 해결하는 법을 알려드릴게요!`,
                        `[버전 2] AI 번역투 가득한 글은 이제 그만 쓰세요. 블로그가 저품질로 떨어집니다!`,
                        `[버전 3] 매출을 2배 높여주는 담백하고 세련된 마케팅 기획의 핵심 비밀 3가지.`
                      ]).map((hook, idx) => (
                        <div key={idx} className="flex gap-2 items-center bg-slate-50 border border-slate-200/60 rounded-lg p-2.5 text-xs text-slate-800">
                          <span className="font-extrabold text-indigo-600 tabular-nums">V{idx+1}</span>
                          <span className="flex-1 leading-normal font-medium">{hook}</span>
                          <button
                            onClick={() => handleCopyToClipboard(hook, `hook-${idx}`)}
                            className="text-[9px] bg-white border border-slate-200 hover:bg-slate-50 px-2 py-1 rounded font-bold transition whitespace-nowrap cursor-pointer"
                          >
                            {copiedField === `hook-${idx}` ? '복사됨' : '복사'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 2. 장면별 대본 & 화면 자막 가이드 */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      2. 장면별(초 단위) 대본 & 화면 자막 가이드
                    </span>
                    <div className="border border-slate-200 rounded-lg overflow-hidden text-xs">
                      <div className="bg-slate-50/80 p-2.5 border-b border-slate-200 font-bold text-slate-600 flex text-[10px] uppercase tracking-wider">
                        <div className="w-16 shrink-0">구간</div>
                        <div className="flex-1 px-2">내레이션 대사</div>
                        <div className="w-24 shrink-0 px-1">자막 가이드</div>
                        <div className="w-32 shrink-0 px-1">화면 예시</div>
                      </div>
                      <div className="divide-y divide-slate-100 bg-white">
                        {(selectedPost.short_script?.scenes || [
                          { timeframe: '0~3초', narration: selectedPost.short_script?.narration || '기본 숏폼 내레이션 대사입니다.', subtitle: selectedPost.topic, visual: selectedPost.short_script?.visual_direction || '전체 비디오 연출 총괄 가이드라인' }
                        ]).slice(0, 4).map((scene, idx) => (
                          <div key={idx} className="p-2.5 flex items-start text-[11px] leading-relaxed">
                            <div className="w-16 shrink-0 font-bold text-indigo-600 tabular-nums">{scene.timeframe}</div>
                            <div className="flex-1 px-2 text-slate-700 font-medium">{scene.narration}</div>
                            <div className="w-24 shrink-0 px-1 text-slate-500 font-bold break-all bg-slate-50/50 p-1 rounded">{scene.subtitle}</div>
                            <div className="w-32 shrink-0 px-1 text-slate-400 italic break-normal">{scene.visual}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* 3. 게시글 본문 캡션 & 추천 해시태그 */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">3. SNS 게시글 본문 캡션 & 추천 해시태그</span>
                      <button
                        onClick={() => {
                          const caption = selectedPost.short_script?.caption || `${selectedPost.topic}\n\n바쁜 소상공인과 1인 창업자를 위한 자율 마케팅 해결책! 지금 바로 경험해 보세요.`;
                          const hashtags = (selectedPost.short_script?.hashtags || ['#마케팅', '#쇼츠', '#릴스', '#틱톡']).join(' ');
                          handleCopyToClipboard(`${caption}\n\n${hashtags}`, 'short-caption');
                        }}
                        className="text-[10px] bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1 rounded font-bold cursor-pointer transition shadow-sm"
                      >
                        {copiedField === 'short-caption' ? '복사 완료!' : '캡션 복사하기'}
                      </button>
                    </div>
                    <textarea
                      readOnly
                      rows={5}
                      value={`${selectedPost.short_script?.caption || `${selectedPost.topic}\n\n바쁜 소상공인과 1인 창업자를 위한 자율 마케팅 해결책! 지금 바로 경험해 보세요.`}\n\n${(selectedPost.short_script?.hashtags || ['#마케팅', '#쇼츠', '#릴스', '#틱톡']).join(' ')}`}
                      className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-600 rounded-lg px-3.5 py-2 text-xs text-slate-900 font-mono resize-none leading-relaxed"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 모달 푸터 */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (currentVideoGenerating) {
                    alert("숏폼 영상이 합성 중입니다. 안전한 생성을 위해 합성 완료 전까지는 닫을 수 없습니다.");
                    return;
                  }
                  setSelectedPost(null);
                  setCopiedField(null);
                }}
                className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-4 py-2 rounded-lg font-bold transition text-xs cursor-pointer shadow-sm"
              >
                모달 닫기
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* 수동 콘텐츠 생성 모달 (마스터 계정 전용 잠금 해제 지원) */}
      {isGenModalOpen && (
        <div className="fixed inset-0 bg-slate-900/30 backdrop-blur-[2px] z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 w-full max-w-lg rounded-2xl overflow-hidden shadow-sm flex flex-col max-h-[90vh]">
            {/* 헤더 */}
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div>
                <h3 className="text-sm font-bold text-slate-900">수동 마케팅 콘텐츠 생성</h3>
                <p className="text-[10px] text-slate-500 mt-0.5">원하는 채널 및 타겟 포맷을 맞춤 설정하여 즉시 수동 생성을 요청합니다.</p>
              </div>
              <button
                type="button"
                onClick={closeManualGenerationModal}
                className="text-slate-400 hover:text-slate-900 font-bold p-1 hover:bg-slate-100 rounded-lg transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 바디 */}
            <div className="p-5 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                  대상 플랫폼 및 생성 포맷 선택
                </label>
                <div className="space-y-2">
                  {[
                    { id: 'all', label: '전체 채널 패키지 동시 생성 (블로그+스레드+카드뉴스+숏폼)', desc: '통합 콘텐츠 마케팅용 모든 채널 세트를 일괄 생성합니다.', isPro: false },
                    { id: 'naver_blog', label: '📝 네이버 블로그 원고', desc: '검색 노출 최적화 친근한 구어체 블로그 포스팅 원고', isPro: false },
                    { id: 'naver_cafe', label: '💬 네이버 카페 커뮤니티 글', desc: '자연스러운 침투 정보 공유용 커뮤니티 바이럴 원고', isPro: false },
                    { id: 'threads', label: '🧵 Threads / X 단문 SNS', desc: '핵심 가치 요약 및 바이럴용 단문 멘트 구성', isPro: false },
                    { id: 'card_news', label: '📸 인스타그램 카드뉴스', desc: '4~5장의 슬라이드 이미지 제작용 텍스트 명세', isPro: false },
                    { id: 'short_form', label: '📹 유튜브 쇼츠 / 틱톡 / 인스타 릴스 (숏폼 대본)', desc: '30초 숏폼 (AI 성우 음성·자막 자동 영상) 구성', isPro: true }
                  ].map((channel) => {
                    const isLocked = channel.isPro && !isMasterUser && currentWorkspace.plan_tier !== 'pro';
                    const isSelected = selectedChannel === channel.id;

                    return (
                      <button
                        key={channel.id}
                        type="button"
                        onClick={() => {
                          if (!isLocked) {
                            setSelectedChannel(channel.id as any);
                          }
                        }}
                        disabled={isLocked}
                        className={`w-full text-left p-3 rounded-lg border transition text-xs flex flex-col gap-0.5 relative ${
                          isLocked 
                            ? 'bg-slate-50 border-slate-100 opacity-60 cursor-not-allowed'
                            : isSelected
                              ? 'bg-indigo-50 border-indigo-500 text-indigo-900 shadow-sm'
                              : 'bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300 cursor-pointer'
                        }`}
                      >
                        <div className="font-bold flex items-center gap-1.5">
                          <span>{channel.label}</span>
                          {isLocked && (
                            <span className="text-[9px] bg-rose-50 text-rose-600 border border-rose-100 rounded px-1 font-extrabold uppercase">
                              🔒 PRO 전용 (마스터 우회가능)
                            </span>
                          )}
                          {!isLocked && channel.isPro && (
                            <span className="text-[9px] bg-indigo-100 text-indigo-800 rounded px-1 font-extrabold uppercase">
                              ★ 마스터 활성화
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-500 leading-normal">{channel.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 카드뉴스 비주얼 스타일 3단 선택 */}
              <div className="border-t border-slate-100 pt-4">
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                  카드뉴스 비주얼 스타일
                </label>
                <div className="space-y-2">
                  <input type="hidden" name="manualCardVisualStyle" value={cardVisualStyle === 'user_photo' ? 'user_photo' : 'simple'} />
                  {[
                    { id: 'simple' as const, label: '기본 카드뉴스(사진 없으면 매거진 표지)', desc: '업로드 사진이 있으면 표지에 쓰고, 없으면 스톡 사진 없이 딥 컬러 매거진 표지로 만듭니다.' },
                    { id: 'user_photo' as const, label: '내 사진 직접 첨부(업로드 없으면 에디토리얼 전용)', desc: '업로드 사진이 있으면 표지에 씁니다. 업로드가 없으면 스톡 사진을 쓰지 않고 에디토리얼 카드만 만듭니다.' },
                  ].map((mode) => {
                    const selected = cardVisualStyle === mode.id;
                    return (
                      <label
                        key={mode.id}
                        className={`flex gap-2.5 items-start p-3 rounded-lg border cursor-pointer transition ${
                          selected
                            ? 'bg-indigo-50 border-indigo-500'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="cardVisualStyle"
                          value={mode.id}
                          className="mt-0.5 accent-indigo-600"
                          checked={selected}
                          onChange={() => syncCardVisualStyle(mode.id)}
                        />
                        <span className="flex flex-col">
                          <span className="text-xs font-bold text-slate-800">{mode.label}</span>
                          <span className="text-[10px] text-slate-500 leading-normal">{mode.desc}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* 내 사진 첨부하기 영역 */}
              <div className="border-t border-slate-100 pt-4">
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                  {cardVisualStyle === 'user_photo'
                    ? '📸 매장·시공 사진 첨부 (선택 · 최대 5장)'
                    : '📸 내 사진 첨부하기 (선택 · 최대 5장)'}
                </label>
                <div className="flex items-center gap-2 flex-wrap">
                  {userImages.map((img, idx) => (
                    <div key={idx} className="relative w-16 h-16 border border-slate-200 rounded-lg overflow-hidden group">
                      <img src={img} alt={`uploaded-${idx}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setUserImages(userImages.filter((_, i) => i !== idx))}
                        className="absolute inset-0 bg-indigo-600/80 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-white text-xs font-bold"
                      >
                        삭제
                      </button>
                    </div>
                  ))}
                  {userImages.length < 5 && (
                    <label className="w-16 h-16 border-2 border-dashed border-slate-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-slate-400 hover:bg-slate-50 transition">
                      <span className="text-slate-400 font-bold text-lg">+</span>
                      <span className="text-[9px] text-slate-400">사진 추가</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={async (e) => {
                          const files = Array.from(e.target.files || []);
                          const total = userImages.length + files.length;
                          if (total > 5) {
                            alert("사진은 최대 5장까지만 업로드할 수 있습니다.");
                            return;
                          }
                          setIsUploading(true);
                          const newImages = [...userImages];
                          for (const file of files) {
                            try {
                              const resized = await resizeAndConvertToBase64(file);
                              newImages.push(resized);
                            } catch (err) {
                              console.error("Image resize error:", err);
                            }
                          }
                          setUserImages(newImages);
                          setIsUploading(false);
                        }}
                      />
                    </label>
                  )}
                </div>
                
                {/* 오업로드 크레딧 차감 주의 사항 문구 배지 */}
                <div className="mt-3 p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-[10px] leading-relaxed">
                  <span className="font-bold">⚠️ 오업로드 차감 고지 경고:</span> 첨부된 사진은 등록된 업체 정보를 기준으로 자동 결합됩니다. 관련 없는 사진 오업로드, 오탈자 입력 등 사용자 부주의로 생성이 완료된 콘텐츠는 정상 이용 건으로 처리되어 월간 생성 한도(크레딧)가 차감되며 별도 복구되지 않습니다.
                </div>
              </div>
            </div>

            {/* 푸터 */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={closeManualGenerationModal}
                className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-4 py-2 rounded-lg font-bold transition text-xs cursor-pointer shadow-sm"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleStartManualGeneration}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 rounded-lg font-bold transition text-xs shadow-sm cursor-pointer"
              >
                ⚡ 콘텐츠 생성 시작
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5.5 브랜드 서비스 프로필 수정 모달 */}
      {isProfileModalOpen && (
        <div className="fixed inset-0 bg-slate-900/30 backdrop-blur-[2px] z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 w-full max-w-xl rounded-2xl overflow-hidden shadow-sm flex flex-col max-h-[90vh]">
            {/* 모달 헤더 */}
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div>
                <h3 className="text-sm font-bold text-slate-900">내 서비스 정보 및 브랜드 프로필 설정</h3>
                <p className="text-[10px] text-slate-500 mt-0.5">기획 에이전트가 반영해 문구를 작성할 브랜드 명세 정보입니다.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsProfileModalOpen(false);
                  setProfileError(null);
                }}
                className="text-slate-400 hover:text-slate-900 font-bold p-1 hover:bg-slate-100 rounded-lg transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 모달 바디 / 폼 */}
            <form onSubmit={handleProfileSave} className="overflow-y-auto flex-1 p-4 space-y-3.5">
              {profileError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 p-2.5 rounded-lg text-xs text-center">
                  ⚠️ {profileError}
                </div>
              )}

              {/* 1행: 서비스 이름 & 영문 별명 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    서비스(가게) 이름
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="예: 코드크래프트"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="w-full bg-white border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 focus:outline-none rounded-lg px-3 py-1.5 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    영문 별명 (영어 소문자/숫자/하이픈만)
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="예: code-craft"
                    value={profileSlug}
                    onChange={(e) => setProfileSlug(e.target.value)}
                    className="w-full bg-white border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 focus:outline-none rounded-lg px-3 py-1.5 text-xs text-slate-900 font-mono"
                  />
                </div>
              </div>

              {/* 2행: 분야/업종 & 사이트 주소 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    분야 / 업종
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="예: 1인 기업 전문 노코드 웹 빌더"
                    value={profileIndustry}
                    onChange={(e) => setProfileIndustry(e.target.value)}
                    className="w-full bg-white border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 focus:outline-none rounded-lg px-3 py-1.5 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    공식 웹사이트 / 랜딩페이지 주소
                  </label>
                  <input
                    type="url"
                    placeholder="https://example.com"
                    value={profileTargetUrl}
                    onChange={(e) => setProfileTargetUrl(e.target.value)}
                    className="w-full bg-white border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 focus:outline-none rounded-lg px-3 py-1.5 text-xs text-slate-900"
                  />
                </div>
              </div>

              {/* 3행: 주요 고객 */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  핵심 타겟 고객 (우리의 주 고객층)
                </label>
                <input
                  type="text"
                  required
                  placeholder="예: 1인 창업가, 소상공인 등"
                  value={profileTargetAudience}
                  onChange={(e) => setProfileTargetAudience(e.target.value)}
                  className="w-full bg-white border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 focus:outline-none rounded-lg px-3 py-1.5 text-xs text-slate-900"
                />
              </div>

              {/* 4행: 우리 서비스만의 장점 (핵심 특징) */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  우리 서비스만의 특장점 및 브랜드 철학
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="예: 코딩 설계 없이 10분 만에 모바일 최적화 상세페이지를 자동 빌드해 줍니다."
                  value={profileValueProposition}
                  onChange={(e) => setProfileValueProposition(e.target.value)}
                  className="w-full bg-white border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 focus:outline-none rounded-lg px-3 py-1.5 text-xs text-slate-900 resize-none leading-relaxed"
                />
              </div>

              {/* 5행: 금칙어 */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  안전 필터 금칙어 (쉼표나 줄바꿈으로 구분)
                </label>
                <input
                  type="text"
                  placeholder="예: 무조건, 100% 보장"
                  value={profileForbiddenInput}
                  onChange={(e) => setProfileForbiddenInput(e.target.value)}
                  className="w-full bg-white border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 focus:outline-none rounded-lg px-3 py-1.5 text-xs text-slate-900"
                />
                <span className="text-[9px] text-slate-400 block mt-1 leading-none">
                  * 본문 내 위 단어를 감지하면 감점을 부과하고 재수정 검수합니다.
                </span>
              </div>

              {/* 모달 푸터 / 제출 */}
              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsProfileModalOpen(false);
                    setProfileError(null);
                  }}
                  className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer shadow-sm"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={isProfileSaving}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-sm cursor-pointer"
                >
                  {isProfileSaving && (
                    <RotateCw className="w-3.5 h-3.5 animate-spin" />
                  )}
                  {isProfileSaving ? '저장 적용 중...' : '저장하고 적용하기'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      
      {/* 7. 이용정책 푸터 */}
      <footer className="mt-8 pt-4 border-t border-slate-200/50 text-center">
        <p className="text-[10px] text-slate-400">
          © AI Marketing Studio. All Rights Reserved. | <span className="font-semibold text-slate-500">이용 정책:</span> 시스템 오류가 아닌 사용자 입력 및 파일 첨부 부주의로 생성 완료된 콘텐츠는 이용 한도에서 차감됩니다.
        </p>
      </footer>

      {/* 6. 플로팅 AI 마케팅 상담창 연동 */}
      <AIChatWidget workspaceId={currentWorkspace.id} workspaceName={currentWorkspace.name} />
      </div>
    </div>
  );
}
