import type {
  AdminSpecialQuestion,
  SpecialOpenVia,
  SpecialPriceCurrency,
  SpecialQuestionStats,
  SpecialVoteConfig,
} from '@/client/special-question';
import { CURRENCY_LABEL, codePointLength } from './special-question-form';

const CURRENCIES: SpecialPriceCurrency[] = ['heart', 'star'];

export const OPEN_VIA_LABEL: Record<SpecialOpenVia, string> = { free: '무료', purchase: '결제' };

export type OpenViaFilter = 'all' | SpecialOpenVia;

export const OPEN_VIA_FILTERS: { value: OpenViaFilter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'free', label: OPEN_VIA_LABEL.free },
  { value: 'purchase', label: OPEN_VIA_LABEL.purchase },
];

export function formatAmount(currency: SpecialPriceCurrency, amount: number): string {
  return `${CURRENCY_LABEL[currency]} ${amount.toLocaleString('ko-KR')}`;
}

/** `하트 6,000 · 별 300`. 0 인 재화는 뺀다. 둘 다 없으면 null. */
export function formatPaidTotals(paid: Partial<Record<SpecialPriceCurrency, number>> | undefined): string | null {
  if (!paid) return null;
  const parts = CURRENCIES.filter((currency) => (paid[currency] ?? 0) > 0).map((currency) =>
    formatAmount(currency, paid[currency] ?? 0),
  );
  return parts.length > 0 ? parts.join(' · ') : null;
}

/**
 * 목록의 결제 칸. 예전 서버라 값이 없거나, 결제가 하나도 없으면 null(화면은 `-`).
 */
export function purchaseSummary(
  question: Pick<AdminSpecialQuestion, 'purchaseOpenCount' | 'paidAmount'>,
): { count: string; paid: string | null } | null {
  const count = question.purchaseOpenCount;
  if (count === undefined || question.paidAmount === undefined) return null;
  const paid = formatPaidTotals(question.paidAmount);
  if (count === 0 && !paid) return null;
  return { count: `결제 ${count.toLocaleString('ko-KR')}`, paid };
}

/** 건수 · 금액. 0 건이면 `-`. */
export function formatCurrencyTotal(total: { count: number; amount: number }): string {
  if (total.count === 0 && total.amount === 0) return '-';
  return `${total.count.toLocaleString('ko-KR')}건 · ${total.amount.toLocaleString('ko-KR')}`;
}

export type VoteBar = { key: string; label: string; count: number; share: number };

/**
 * 투표 막대. 선택지 이름은 질문의 ko 문구, 지금 설정에 없는 key 는 key 그대로 보인다.
 * share 는 0–100 정수(반올림). 표가 하나도 없으면 모두 0.
 */
export function voteBars(vote: SpecialQuestionStats['vote'], config: SpecialVoteConfig | null): VoteBar[] {
  if (!vote) return [];
  const total = vote.reduce((sum, option) => sum + option.count, 0);
  return vote.map((option) => ({
    key: option.key,
    label: config?.options.find((item) => item.key === option.key)?.label.ko || option.key,
    count: option.count,
    share: total > 0 ? Math.round((option.count / total) * 100) : 0,
  }));
}

/** 30일 막대 차트. 라벨은 `MM.DD`. */
export function dailyChartSeries(daily: SpecialQuestionStats['daily']) {
  return {
    labels: daily.map((day) => day.date.slice(5).replace('-', '.')),
    free: daily.map((day) => day.free),
    purchase: daily.map((day) => day.purchase),
    total: daily.reduce((sum, day) => sum + day.free + day.purchase, 0),
  };
}

export const REFUND_REASON_MAX = 200;

/** 환불 사유. 앞뒤 공백을 뺀 뒤 1–200자(코드포인트). */
export function refundReasonError(reason: string): string | null {
  const trimmed = reason.trim();
  if (!trimmed) return '사유를 넣어 주세요.';
  if (codePointLength(trimmed) > REFUND_REASON_MAX) return `${REFUND_REASON_MAX}자까지입니다.`;
  return null;
}

/** 환불할 수 있는 행: 결제로 열었고, 아직 환불하지 않았고, 금액이 있다. */
export function canRefund(row: {
  openedVia: SpecialOpenVia;
  refundedAt: string | null;
  paidCurrency: SpecialPriceCurrency | null;
  paidAmount: number | null;
}): boolean {
  return row.openedVia === 'purchase' && !row.refundedAt && row.paidCurrency !== null && row.paidAmount !== null;
}

/** 서버가 ko 제목을 못 읽으면 빈 문자열을 준다. 그때는 질문 번호로 부른다. */
export function spaceSpecialTitle(row: { title: string; questionId: number }): string {
  return row.title.trim() || `질문 #${row.questionId}`;
}
