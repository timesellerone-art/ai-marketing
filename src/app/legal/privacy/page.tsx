import React from 'react';
import Link from 'next/link';

export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans">
      {/* 상단 간편 네비게이션 */}
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 transition">
            &larr; 홈으로 돌아가기
          </Link>
          <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">개인정보처리방침</span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-10 sm:py-12">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10">
          <div className="border-b border-slate-200 pb-8 mb-10">
            <span className="text-xs font-bold text-indigo-600 uppercase tracking-widest block mb-2">Privacy Policy</span>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900">개인정보처리방침</h1>
            <p className="text-sm text-slate-600 mt-3">시행일자: 2026년 12월 15일</p>
          </div>

          <div className="space-y-10 text-slate-600 leading-relaxed text-sm">
            {/* 제 1 조 */}
            <section>
              <h2 className="text-lg font-bold text-slate-900 mb-3">1. 수집하는 개인정보 항목 및 수집 방법</h2>
              <p className="mb-4">
                "AI Marketing Team"(이하 "회사")은 이용자의 원활한 서비스 회원가입 및 인공지능 기반 자율 마케팅 생성을 위해 아래와 같은 개인정보를 수집하고 있습니다.
              </p>
              <ul className="list-disc list-inside space-y-2">
                <li><strong className="text-slate-900">계정 가입 및 관리:</strong> 이메일 주소, 비밀번호, 소셜 로그인 연동 식별값 (Supabase Auth 제공 정보)</li>
                <li><strong className="text-slate-900">브랜드 프로필 및 마케팅 설정:</strong> 브랜드명, 영문 슬러그, 업종 분야, 타겟 고객 정보, 홍보 대상 서비스 URL, 핵심 가치 제안 내용, 금칙어</li>
                <li><strong className="text-slate-900">소셜 채널 연동 정보:</strong> Threads, Instagram, YouTube, TikTok 등의 API 액세스 토큰(Access Token), 계정 식별 ID 및 채널명</li>
                <li><strong className="text-slate-900">결제 및 정기 과금:</strong> 신용카드 정보(토스페이먼츠를 통한 암호화 처리 및 빌링키 연동 시 카드사 식별 코드와 빌링키 정보에 한함, 원천 카드 번호는 직접 보관하지 않음)</li>
              </ul>
            </section>

            {/* 제 2 조 */}
            <section>
              <h2 className="text-lg font-bold text-slate-900 mb-3">2. 개인정보의 수집 및 이용 목적</h2>
              <p className="mb-3">회사는 수집한 개인정보를 다음의 목적을 위해 활용합니다.</p>
              <ul className="list-disc list-inside space-y-2">
                <li><strong className="text-slate-900">서비스 제공 및 정밀 기획:</strong> 가치 제안 및 타겟 정보에 최적화된 마케팅 문구(SEO 가이드, 소셜 피드 등) 자동 집필 및 AI 비평가 검수</li>
                <li><strong className="text-slate-900">배포 자동화 실행:</strong> 연동된 소셜 채널의 API를 호출하여 예약 시간에 맞게 카드뉴스 이미지 및 동영상 자동 포스팅 발행</li>
                <li><strong className="text-slate-900">구독 및 과금 정산:</strong> 정기 결제 과금 승인 및 크레딧 차감, 인보이스 제공</li>
              </ul>
            </section>

            {/* 제 3 조 */}
            <section>
              <h2 className="text-lg font-bold text-slate-900 mb-3">3. 소셜 미디어 연동 권한(Token)의 보안 제어</h2>
              <p>
                회원의 소셜 계정 API 인증 토큰(Access Token)은 무단 유출을 차단하기 위해 데이터베이스 상에서 안전하게 암호화되어 저장되며, 오직 지정된 크론 스케줄러(Vercel Cron)에 의한 자율 배포 서비스 목적으로만 엄격히 격리되어 사용됩니다. 회원은 대시보드 내의 [연동 해제] 버튼을 통해 언제든 연동 권한을 취소하고 회사의 서버에서 해당 토큰을 완전히 지워 폐기하도록 명령할 수 있습니다.
              </p>
            </section>

            {/* 제 4 조 */}
            <section>
              <h2 className="text-lg font-bold text-slate-900 mb-3">4. 개인정보의 보유 및 이용 기간</h2>
              <p>
                이용자의 개인정보는 원칙적으로 서비스 회원 탈퇴 또는 워크스페이스가 삭제될 때 지체 없이 완전히 파기합니다. 단, 전자상거래법 등 관련 법령의 규정에 의하여 보존할 필요가 있는 경우(예: 결제 대금 정산 이력)에는 관계 법령에서 정한 일정 기간 동안 해당 결제 관련 개인정보를 분리하여 안전하게 보존합니다.
              </p>
            </section>

            {/* 제 5 조 */}
            <section>
              <h2 className="text-lg font-bold text-slate-900 mb-3">5. 이용자의 권리 및 그 행사 방법</h2>
              <p>
                회원은 언제든지 회사 서비스에 로그인하여 본인의 개인정보 및 브랜드 설정을 열람, 수정할 수 있으며, 탈퇴 및 삭제 권리를 요구할 수 있습니다. 회사는 회원의 요청을 받는 즉시 조치하고 완전히 파기합니다.
              </p>
            </section>

            {/* 제 6 조 */}
            <section>
              <h2 className="text-lg font-bold text-slate-900 mb-3">6. 개인정보 보호책임자</h2>
              <p>
                개인정보 보호 관련 문의 및 불만 사항은 아래 담당자에게 이메일로 접수해 주시면 신속하게 답변해 드리겠습니다.
                <br />
                - 담당 부서: AI 마케팅 개발팀 개인정보보호 파트 (contact@ai-marketing-team.com)
              </p>
            </section>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white py-8 text-center text-xs text-slate-500">
        <p>© 2026 AI Marketing Team. All rights reserved.</p>
      </footer>
    </div>
  );
}