'use client';

import React, { useState, useRef, useEffect } from 'react';
import { askConsultant } from './actions';

interface Message {
  role: 'user' | 'model';
  text: string;
  timestamp: string;
}

interface AIChatWidgetProps {
  workspaceId: string;
  workspaceName?: string;
}

/**
 * 🤖 실시간 AI 마케팅 컨설턴트 '온드림(OnDream)' 상담창 (Client Component)
 * - 화면 우측 하단 플로팅 버튼 터치 시, 우측 슬라이딩 드로어 개방
 * - 대표님의 워크스페이스 맥락에 밀착 설계된 초정밀 컨설팅 및 플랫폼 사용법 즉각 자동 응답
 * - 줄바꿈 및 볼드 마크다운 문장 실시간 변환 탑재, 유려하고 품격 높은 하이엔드 다크 테마 UI 설계
 */
export default function AIChatWidget({ workspaceId, workspaceName = '코드크래프트' }: AIChatWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'model',
      text: `반갑습니다, 대표님! 🎉\n\n대표님의 브랜드 **[${workspaceName}]**의 마케팅 성장을 전담 지원하기 위해 배정된 수석 AI 마케팅 컨설턴트 **'온드림(OnDream)'**입니다.\n\n대표님의 사업 분야에 꼭 맞는 **SNS 타겟팅 소구법, 광고비 제로 유기적 트래픽 발굴법, 네이버 블로그 복사함 백배 활용 팁, 그리고 요금제 및 크레딧 혜택** 등 궁금하신 점을 말씀해 주시면 실시간으로 정밀 컨설팅해 드리겠습니다.\n\n어떤 고민을 함께 해결해 볼까요? 😊`,
      timestamp: '' // SSR-safe static placeholder
    }
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const [hasNewBadge, setHasNewBadge] = useState(true); // 최초 진입 시 깜빡임 배지 노출

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 마운트 후 클라이언트의 실제 로컬 시간으로 안전하게 치환하여 Hydration mismatch 완벽 예방
  useEffect(() => {
    setMessages(prev => {
      const copy = [...prev];
      if (copy[0] && !copy[0].timestamp) {
        copy[0].timestamp = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
      }
      return copy;
    });
  }, []);

  // 대화창 최하단 자동 스크롤
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      setHasNewBadge(false); // 창을 열면 새 메시지 알림 제거
    }
  }, [messages, isOpen]);

  // 대화 초기화
  const handleResetChat = () => {
    if (!confirm('대화 이력을 모두 리셋하고 새 상담 세션을 시작하시겠습니까?')) return;
    setMessages([
      {
        role: 'model',
        text: `세션을 새롭게 연결했습니다, 대표님! 다시 한 번 브랜드 **[${workspaceName}]**의 가치 극대화를 위해 성실하게 도와드리겠습니다. 마케팅 아이디어나 플랫폼 이용 관련해 자유롭게 물어보세요!`,
        timestamp: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
      }
    ]);
  };

  // 질문 전송
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || isTyping) return;

    const userText = question;
    setQuestion('');

    const userMessage: Message = {
      role: 'user',
      text: userText,
      timestamp: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsTyping(true);

    try {
      // 대화 맥락 히스토리 포맷 (Gemini API 입력 규격)
      const chatHistoryForGemini = messages.map((m) => ({
        role: m.role,
        text: m.text
      }));

      const response = await askConsultant(workspaceId, userText, chatHistoryForGemini);

      if (response.success && response.reply) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'model',
            text: response.reply,
            timestamp: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
          }
        ]);
      } else {
        throw new Error('No reply content');
      }
    } catch (err) {
      console.error('[AI CHAT COMPONENT] Error:', err);
      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          text: `⚠️ 죄송합니다, 대표님. 통신망 상태가 고르지 못해 잠시 연결이 소원해졌습니다. 혹시 요금제 정보나 네이버 복사함 사용법 등이 궁금하시다면 한 번 더 전송을 터치해 주시거나 질문 키워드를 간결히 기입해 주시기 바랍니다.`,
          timestamp: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  // 텍스트 마크다운 변환 헬퍼 (Bold, Bullet point, Br 줄바꿈 수동 변환)
  const formatText = (rawText: string) => {
    // 줄 단위 분석
    const lines = rawText.split('\n');
    return lines.map((line, idx) => {
      let content = line;

      // Bullet List 치환
      const isBullet = content.startsWith('- ') || content.startsWith('* ');
      if (isBullet) {
        content = content.substring(2);
      }

      // **굵은 글씨** 치환
      const parts = content.split('**');
      const formattedParts = parts.map((part, pIdx) => {
        if (pIdx % 2 === 1) {
          return <strong key={pIdx} className="font-extrabold text-indigo-300 bg-indigo-950/40 px-1 py-0.5 rounded border border-indigo-500/10">{part}</strong>;
        }
        return part;
      });

      // 단락 구성 반환
      if (isBullet) {
        return (
          <div key={idx} className="flex items-start gap-2 pl-2 my-1">
            <span className="text-indigo-400 mt-1 flex-shrink-0">•</span>
            <span className="text-sm text-slate-300 leading-relaxed">{formattedParts}</span>
          </div>
        );
      }

      return (
        <p key={idx} className="text-sm text-slate-300 leading-relaxed min-h-[1.25rem]">
          {formattedParts}
        </p>
      );
    });
  };

  return (
    <>
      {/* 1. 우측 하단 플로팅 버튼 */}
      <div className="fixed bottom-6 right-6 z-40">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className={`relative group h-14 w-14 rounded-full flex items-center justify-center transition-all duration-300 shadow-2xl cursor-pointer ${
            isOpen
              ? 'bg-rose-600 hover:bg-rose-500 text-white rotate-90 scale-95 shadow-rose-900/30'
              : 'bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 hover:scale-105 hover:rotate-3 shadow-indigo-500/20'
          }`}
        >
          {isOpen ? (
            <span className="text-xl font-bold">✕</span>
          ) : (
            <div className="relative">
              <span className="text-2xl animate-bounce duration-1000 block">🤖</span>
              {/* 반짝이는 펄스 링 */}
              <span className="absolute inset-[-6px] rounded-full border-2 border-indigo-400/40 animate-ping opacity-60 pointer-events-none" />
            </div>
          )}

          {/* 호버 알림 툴팁 */}
          {!isOpen && (
            <span className="absolute right-16 top-1/2 -translate-y-1/2 bg-slate-900 border border-slate-800 text-slate-200 text-xs font-bold px-3 py-1.5 rounded-xl whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none shadow-md">
              💬 AI 마케팅 상담창 ON
            </span>
          )}

          {/* 무상태용 뉴 알림 배지 */}
          {hasNewBadge && !isOpen && (
            <span className="absolute -top-1 -right-1 flex h-4 w-4">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-pink-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-4 w-4 bg-pink-500 text-[9px] font-black text-white items-center justify-center">N</span>
            </span>
          )}
        </button>
      </div>

      {/* 2. 우측 슬라이딩 드로어 뷰 */}
      <div
        className={`fixed inset-y-0 right-0 w-full md:w-[480px] bg-slate-900 border-l border-slate-800 z-50 flex flex-col shadow-2xl transition-transform duration-300 ease-out transform ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* 드로어 헤더 */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950">
          <div className="flex items-center gap-3">
            <div className="relative h-10 w-10 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center text-xl shadow-inner">
              🤖
              <span className="absolute bottom-0 right-0 block h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-extrabold text-white text-sm">AI 컨설턴트 온드림</h4>
                <span className="bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-[9px] font-extrabold px-1.5 py-0.5 rounded tracking-wider uppercase">
                  ACTIVE
                </span>
              </div>
              <p className="text-[10px] text-slate-500">대표님만을 위한 24h 마케팅 비밀 보좌관</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* 초기화 버튼 */}
            <button
              onClick={handleResetChat}
              title="상담 초기화"
              className="p-2 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer text-xs font-bold"
            >
              🔄 리셋
            </button>
            {/* 닫기 버튼 */}
            <button
              onClick={() => setIsOpen(false)}
              className="p-2 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        {/* 대화 메인 본문 구역 */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-950/40">
          {messages.map((m, idx) => {
            const isAI = m.role === 'model';
            return (
              <div
                key={idx}
                className={`flex gap-3 max-w-[85%] ${isAI ? 'mr-auto text-left' : 'ml-auto flex-row-reverse text-right'}`}
              >
                {/* AI 전용 아이콘 */}
                {isAI && (
                  <div className="h-8 w-8 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-base flex-shrink-0">
                    🤖
                  </div>
                )}
                
                <div className="space-y-1">
                  {/* 말풍선 */}
                  <div
                    className={`p-4 rounded-2xl text-left border ${
                      isAI
                        ? 'bg-slate-900 border-slate-800 text-slate-300 rounded-tl-none shadow-sm'
                        : 'bg-indigo-600 border-indigo-500 text-white rounded-tr-none shadow-md shadow-indigo-900/10'
                    }`}
                  >
                    <div className="space-y-2">{formatText(m.text)}</div>
                  </div>
                  {/* 시간 표기 */}
                  <p className="text-[9px] text-slate-600 px-1" suppressHydrationWarning={true}>{m.timestamp}</p>
                </div>
              </div>
            );
          })}

          {/* AI 타이핑 애니메이션 */}
          {isTyping && (
            <div className="flex gap-3 max-w-[85%] mr-auto">
              <div className="h-8 w-8 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-base flex-shrink-0">
                🤖
              </div>
              <div className="space-y-1">
                <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 rounded-tl-none text-xs text-indigo-400 font-semibold flex items-center gap-2">
                  <span className="animate-pulse">✍️ 온드림이 기밀 마케팅 솔루션을 작성 중입니다...</span>
                  <div className="flex gap-1">
                    <span className="h-1.5 w-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
                    <span className="h-1.5 w-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
                    <span className="h-1.5 w-1.5 bg-indigo-400 rounded-full animate-bounce" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 스크롤 앵커 */}
          <div ref={messagesEndRef} />
        </div>

        {/* 질문 전송 폼 */}
        <form onSubmit={handleSendMessage} className="p-4 border-t border-slate-800 bg-slate-950">
          <div className="flex gap-2">
            <input
              type="text"
              required
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={isTyping}
              placeholder="마케팅 팁, 크레딧 사용법, 요금제 차이점 등 질문..."
              className="flex-1 bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-600 focus:outline-none transition disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!question.trim() || isTyping}
              className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold text-xs px-5 py-3 rounded-xl transition shadow-md shadow-indigo-600/10 cursor-pointer"
            >
              전송
            </button>
          </div>
          <p className="text-[10px] text-center text-slate-600 mt-2 leading-relaxed">
            * 수석 마케터 온드림은 브랜드 가이드라인과 4대 에이전트 지식을 완벽히 학습하여 답변합니다.
          </p>
        </form>
      </div>
    </>
  );
}
