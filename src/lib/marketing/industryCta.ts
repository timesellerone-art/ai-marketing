import { resolveIndustryFamily } from '../agents/styleGuards';

export interface IndustryCtaCopy {
  badge: string;
  title: string;
  button: string;
}

const CTA_BY_FAMILY: Record<string, IndustryCtaCopy> = {
  cafe: {
    badge: '매장 안내 바로가기',
    title: '위치와 메뉴 확인하기',
    button: '매장 안내 보기 →',
  },
  clinic: {
    badge: '예약 안내 바로가기',
    title: '진료 시간 및 예약 안내',
    button: '예약 안내 보기 →',
  },
  law: {
    badge: '상담 안내 바로가기',
    title: '자세한 안내 및 상담',
    button: '상담 문의하기 →',
  },
  estate: {
    badge: '상담 안내 바로가기',
    title: '자세한 안내 및 상담',
    button: '상담 문의하기 →',
  },
  shop: {
    badge: '쇼핑 안내 바로가기',
    title: '지금 바로 만나보기',
    button: '쇼핑몰 바로가기 →',
  },
  general: {
    badge: '공식 안내 바로가기',
    title: '자세히 알아보기',
    button: '공식 페이지 이동 →',
  },
};

export function resolveIndustryCta(industry?: string | null): IndustryCtaCopy {
  const family = resolveIndustryFamily(industry);
  return CTA_BY_FAMILY[family] || CTA_BY_FAMILY.general;
}
