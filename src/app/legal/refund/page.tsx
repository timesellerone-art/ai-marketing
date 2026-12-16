import React from 'react';
import Link from 'next/link';

export default function RefundPolicy() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans">
      {/* 상단 간편 네비게이션 */}
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 transition">
            &larr; 홈으로 돌아가기
          </Link>
          <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">환불규정</span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-10 sm:py-12">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10">
          <div className="border-b border-slate-200 pb-8 mb-10">
            <span className="text-xs font-bold text-indigo-600 uppercase tracking-widest block mb-2">Refund Policy</span>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900">취소 및 환불규정</h1>
            <p className="text-sm text-slate-600 mt-3">시행일자: 2026년 12월 15일</p>
          </div>

          <div className="space-y-10 text-slate-600 leading-relaxed text-sm">
            {/* 제 1 조 */}
            <section>
              <h2 className="text-lg font-bold text-slate-900 mb-3">1. 청약철회 및 환불 기본 원칙</h2>
              <p className="mb-3">
                본 서비스는 디지털 콘텐츠 라이선스 및 월 단위 크레딧 자동 부여 형태의 서비스입니다. 전자상거래법 제17조 제2항에 따라 이미 인공지능 자율 생성을 작동시켜 크레딧을 소모한 경우에는 단순 변심에 의한 환불이 불가능합니다.
              </p>
              <ul className="list-disc list-inside space-y-2">
                <li><strong className="text-slate-900">결제 후 7일 이내 (크레딧 미사용 시):</strong> 전액 환불이 가능합니다.</li>
                <li><strong className="text-slate-900">결제 후 7일 이내 (크레딧 일부 사용 시):</strong> 월 구독료에서 [기본 소모한 크레딧 단가(Starter 세트당 2,000원 / Pro 세트당 1,200원) * 사용 건수]를 제하고 남은 잔여 금액을 부분 환불합니다. 단, 차감 대상 금액이 결제 금액을 초과하는 경우에는 환불이 불가합니다.</li>
                <li><strong className="text-slate-900">결제 후 7일 초과 시:</strong> 원칙적으로 남은 기간 및 남은 크레딧에 대한 중도 취소 및 중도 환불이 불가합니다. 단, 서비스의 명백한 결함이나 회사의 귀책 사유로 인해 마케팅 생성이 24시간 이상 정지된 경우는 일할 계산하여 보상 혹은 환불 조치합니다.</li>
              </ul>
            </section>

            {/* 제 2 조 */}
            <section>
              <h2 className="text-lg font-bold text-slate-900 mb-3">2. 정기 구독 취소 (해지) 안내</h2>
              <p>
                정기 구독의 해지(자동 연장 중단)는 대시보드 내 [결제 및 플랜 변경] 페이지에서 언제든 자유롭게 신청할 수 있습니다. 구독 해지를 신청하더라도, 이미 결제가 완료된 해당 이용 월의 주기가 끝날 때까지는 요금제 혜택(남은 크레딧 구동 및 자동 배포)이 그대로 유지되며, 다음 정기 결제 예정일에 자동 과금이 중단됩니다.
              </p>
            </section>

            {/* 제 3 조 */}
            <section>
              <h2 className="text-lg font-bold text-slate-900 mb-3">3. 크레딧 소멸 및 회원의 의무</h2>
              <p>
                매달 결제일에 새로이 충전되는 월간 크레딧은 해당 주기(30일) 내에 사용해야 하며, 사용하지 않고 남은 미사용 크레딧은 다음 결제일에 일괄 소멸 및 초기화됩니다. 회원의 부주의로 인한 미사용 크레딧의 환불이나 이월 요구는 수용되지 않습니다.
              </p>
            </section>

            {/* 제 4 조 */}
            <section>
              <h2 className="text-lg font-bold text-slate-900 mb-3">4. 환불 신청 절차</h2>
              <p>
                환불을 희망하시는 회원은 아래 환불 신청 정보를 작성하여 고객지원 이메일로 접수해 주셔야 합니다.
                <br /><br />
                <strong className="text-slate-900">[접수 처 및 양식]</strong>
                <br />
                - 접수 이메일: billing@ai-marketing-team.com
                <br />
                - 메일 제목: [환불 요청] 가입 이메일 계정명
                <br />
                - 필수 기입 정보: 가입 계정 아이디(이메일), 결제 일자, 결제 금액, 환불 요청 사유
                <br /><br />
                회사는 영업일 기준 최대 3일 이내에 환불 자격을 심사하여 토스페이먼츠 및 연결된 결제 수단 승인 취소 처리를 완료하고 이를 메일로 공지합니다. (승인 취소 후 카드사 반영까지는 약 3~5 영업일이 추가 소요될 수 있습니다.)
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