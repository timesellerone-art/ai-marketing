import React from 'react';
import Link from 'next/link';

export default function TermsOfService() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans">
      {/* 상단 간편 네비게이션 */}
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 transition">
            &larr; 홈으로 돌아가기
          </Link>
          <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">이용약관</span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-10 sm:py-12">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10">
          <div className="border-b border-slate-200 pb-8 mb-10">
            <span className="text-xs font-bold text-indigo-600 uppercase tracking-widest block mb-2">Terms of Service</span>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900">서비스 이용약관</h1>
            <p className="text-sm text-slate-600 mt-3">시행일자: 2026년 12월 15일</p>
          </div>

          <div className="space-y-10 text-slate-600 leading-relaxed text-sm">
            {/* 제 1 조 */}
            <section>
              <h2 className="text-lg font-bold text-slate-900 mb-3">제 1 조 (목적)</h2>
              <p>
                본 약관은 "AI Marketing Team"(이하 "회사"라 합니다)이 인터넷상에서 제공하는 인공지능 기반 자율 홍보 마케팅 자동화 서비스(이하 "서비스"라 합니다)를 이용자가 이용함에 있어, 회사와 이용자 간의 권리, 의무, 책임사항 및 기타 필요한 사항을 규정함을 목적으로 합니다.
              </p>
            </section>

            {/* 제 2 조 */}
            <section>
              <h2 className="text-lg font-bold text-slate-900 mb-3">제 2 조 (용어의 정의)</h2>
              <ul className="list-disc list-inside space-y-2">
                <li><strong className="text-slate-900">"서비스"</strong>라 함은 회사가 자체 개발한 멀티 AI 에이전트(트렌드 발굴, 카피라이터, 비평가, 미디어 제작기)가 사용자의 가이드 라인에 맞게 홍보 콘텐츠를 기획 및 자동 배포하는 플랫폼 및 이에 결부된 부가 서비스를 뜻합니다.</li>
                <li><strong className="text-slate-900">"회원"</strong>이라 함은 회사와 서비스 이용계약을 체결하고 계정을 발급받아 서비스를 사용하는 고객을 뜻합니다.</li>
                <li><strong className="text-slate-900">"크레딧"</strong>이라 함은 서비스를 구동하여 마케팅 세트(원고 집필, 카드뉴스, 배포 등)를 1회 자동 생성하는 데 소모되는 플랫폼 사용 권리를 의미합니다.</li>
              </ul>
            </section>

            {/* 제 3 조 */}
            <section>
              <h2 className="text-lg font-bold text-slate-900 mb-3">제 3 조 (요금제 및 정기 구독 결제)</h2>
              <ul className="list-disc list-inside space-y-2">
                <li>회사는 <strong className="text-slate-900">Starter 요금제(월 49,000원)</strong> 및 <strong className="text-slate-900">Pro 요금제(월 79,000원)</strong> 등의 다양한 유료 구독 서비스를 제공합니다.</li>
                <li>모든 요금제는 매월 선택한 결제 수단(토스페이먼츠 정기 결제 등)을 통해 정기결제가 유효하게 갱신되며, 갱신 시점에 해당 달의 고유 크레딧(Starter 월 30회, Pro 월 90회)이 새롭게 충전됩니다.</li>
                <li>전월 미사용 잔여 크레딧은 만료 및 정기 결제 갱신 시점에 소멸하며, 이월되거나 현금으로 환불되지 않습니다.</li>
              </ul>
            </section>

            {/* 제 4 조 */}
            <section>
              <h2 className="text-lg font-bold text-slate-900 mb-3">제 4 조 (콘텐츠의 저작권 및 이용 허가)</h2>
              <ul className="list-disc list-inside space-y-2">
                <li>서비스를 통해 생성된 블로그 기사, 카드뉴스 텍스트, 숏폼 스크립트 등 최종 마케팅 결과물의 저작권은 해당 워크스페이스의 회원에게 원천 귀속됩니다.</li>
                <li>단, 회원은 서비스의 지속적인 품질 향상 및 AI 모델 튜닝, 홍보를 위한 범위 내에서 회원이 작성한 가이드 정보 및 생성 결과물을 익명화하여 회사가 비독점적으로 수집 및 활용하는 것에 동의합니다.</li>
                <li>회원은 생성된 콘텐츠가 제3자의 저작권, 상표권 또는 관련 법령을 침해하지 않는지 업로드 전 최종 검수할 책임이 있습니다. 회사는 AI 결과물의 상업적 유용성 및 권리 침해 유무에 대해 보증하지 않습니다.</li>
              </ul>
            </section>

            {/* 제 5 조 */}
            <section>
              <h2 className="text-lg font-bold text-slate-900 mb-3">제 5 조 (소셜 계정 API 연동 책임)</h2>
              <p>
                회원은 Threads, Instagram, YouTube, TikTok 등 소셜 미디어 배포 기능을 사용하기 위해 계정 연동(OAuth 2.0 또는 Access Token 제공)을 선택적으로 실행할 수 있습니다. 회사는 연동된 외부 소셜 미디어 플랫폼의 자체 정책 변동, API 제 제한, 계정 정지 등 회사에 귀책사유가 없는 외부 요인으로 발생한 배포 장애에 관해 책임을 지지 않습니다.
              </p>
            </section>

            {/* 제 6 조 */}
            <section>
              <h2 className="text-lg font-bold text-slate-900 mb-3">제 6 조 (서비스 이용의 제한 및 중단)</h2>
              <p>
                회사는 회원이 타인의 지적재산권을 상습적으로 침해하거나 법적으로 유해한 불법 도박, 성인물, 허위 사실 마케팅 등을 위해 본 서비스를 구동할 경우, 사전 경고 없이 즉시 워크스페이스를 영구 정지 및 계정 탈퇴 처리할 수 있으며, 이 경우 잔여 이용 요금은 소환 또는 반환되지 않습니다.
              </p>
            </section>

            {/* 제 7 조 */}
            <section>
              <h2 className="text-lg font-bold text-slate-900 mb-3">제 7 조 (준거법 및 관할법원)</h2>
              <p>
                본 약관의 해석 및 회사와 회원 간의 분쟁에 관해서는 대한민국 법률을 준거법으로 하며, 이와 관련된 소송의 관할은 서울중앙지방법원으로 합니다.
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