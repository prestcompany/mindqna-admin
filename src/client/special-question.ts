import client from './@base';
import type { SearchPageResult } from './types';

export const SPECIAL_LOCALES = ['ko', 'en', 'zh', 'zhTw', 'ja', 'es', 'id'] as const;
export type SpecialLocale = (typeof SPECIAL_LOCALES)[number];

export type SpecialAnswerType = 'text' | 'photo' | 'voice' | 'vote';
export type SpecialPriceCurrency = 'heart' | 'star';

/** 언어 하나의 문구. lockGuide 가 없으면 앱이 조건에서 만든 기본 문구를 쓴다. */
export type SpecialText = { title: string; tag: string; lockGuide?: string };

/** ko 는 늘 있다. 빠진 언어는 키가 없다(빈 문자열은 400). 공개하려면 7개 모두. */
export type SpecialTexts = { ko: SpecialText } & Partial<Record<Exclude<SpecialLocale, 'ko'>, SpecialText>>;

export type SpecialVoteLabel = { ko: string } & Partial<Record<Exclude<SpecialLocale, 'ko'>, string>>;

export type SpecialVoteConfig = {
  version: 1;
  options: { key: string; label: SpecialVoteLabel }[];
};

export type SpecialUnlockCondition = { type: 'replyCount' | 'diaryCount'; count: number };

export type AdminSpecialQuestion = {
  id: number;
  answerType: SpecialAnswerType;
  answerConfig: SpecialVoteConfig | null;
  imgUri: string;
  bgColor: string;
  pointColor: string;
  texts: SpecialTexts;
  freeFrom: string | null;
  freeUntil: string | null;
  unlockCondition: SpecialUnlockCondition | null;
  priceCurrency: SpecialPriceCurrency | null;
  priceAmount: number | null;
  premiumOnly: boolean;
  sortOrder: number;
  isPublished: boolean;
  /** 처음 공개 저장한 시각. 서버가 한 번만 찍는다. */
  publishedAt: string | null;
  /** 이 질문이 열린 공간 수. 1 이상이면 답변 방식·선택지 key 를 바꿀 수 없고 지울 수도 없다. */
  openedSpaceCount: number;
  /** 결제로 연 공간 수. 예전 서버는 주지 않는다. */
  purchaseOpenCount?: number;
  /** 결제 합계(환불 포함 총액). 예전 서버는 주지 않는다. */
  paidAmount?: { heart: number; star: number };
  createdAt: string;
  updatedAt: string;
};

/**
 * 만들기·고치기 본문. PUT 은 전체 교체라 빠진 칸은 없음(null)이 된다.
 * sortOrder 는 만들 때 빼면 맨 뒤, 고칠 때 빼면 그대로다.
 */
export type SpecialQuestionBody = {
  answerType: SpecialAnswerType;
  answerConfig: SpecialVoteConfig | null;
  imgUri: string;
  bgColor: string;
  pointColor: string;
  texts: SpecialTexts;
  freeFrom: string | null;
  freeUntil: string | null;
  unlockCondition: SpecialUnlockCondition | null;
  priceCurrency: SpecialPriceCurrency | null;
  priceAmount: number | null;
  premiumOnly: boolean;
  isPublished: boolean;
  sortOrder?: number;
};

/** 전체, sortOrder 다음 id 순. 페이지 없음. */
export async function getSpecialQuestions() {
  const res = await client.get<{ items: AdminSpecialQuestion[] }>('/special-question');

  return res.data;
}

export async function createSpecialQuestion(body: SpecialQuestionBody) {
  const res = await client.post<AdminSpecialQuestion>('/special-question', body);

  return res.data;
}

export async function updateSpecialQuestion(id: number, body: SpecialQuestionBody) {
  const res = await client.put<AdminSpecialQuestion>(`/special-question/${id}`, body);

  return res.data;
}

/** 연 공간이 있으면 400. 없는 id 는 removed: false. */
export async function removeSpecialQuestion(id: number) {
  const res = await client.delete<{ removed: boolean }>(`/special-question/${id}`);

  return res.data;
}

type CurrencyTotal = { count: number; amount: number };

export type SpecialQuestionStats = {
  opened: { free: number; purchase: number };
  /** 환불 포함 총 결제 */
  paid: Record<SpecialPriceCurrency, CurrencyTotal>;
  refunded: Record<SpecialPriceCurrency, CurrencyTotal>;
  answeredSpaceCount: number;
  answerCount: number;
  commentCount: number;
  /** 투표 질문만. 지금 선택지 순서, 표가 없는 선택지도 들어 있다. */
  vote: { key: string; count: number }[] | null;
  /** KST 날짜 `YYYY-MM-DD`, 오늘까지 30일, 빈 날 포함, 오래된 날부터. */
  daily: { date: string; free: number; purchase: number }[];
};

export type SpecialOpenVia = 'free' | 'purchase';

export type SpecialOpenRow = {
  spaceQuestionId: number;
  spaceId: string;
  spaceName: string | null;
  openedAt: string;
  openedVia: SpecialOpenVia;
  openedBy: { profileId: string; nickname: string } | null;
  paidCurrency: SpecialPriceCurrency | null;
  paidAmount: number | null;
  refundedAt: string | null;
  refundReason: string | null;
  answerCount: number;
  commentCount: number;
};

export type SpaceSpecialRow = Omit<SpecialOpenRow, 'spaceId' | 'spaceName'> & {
  questionId: number;
  /** ko 제목 */
  title: string;
  answerType: SpecialAnswerType;
};

export async function getSpecialQuestionStats(id: number) {
  const res = await client.get<SpecialQuestionStats>(`/special-question/${id}/stats`);

  return res.data;
}

/** 20개씩, 최근 연 것부터. via 를 빼면 전체. */
export async function getSpecialQuestionOpens(id: number, page: number, via?: SpecialOpenVia) {
  const res = await client.get<SearchPageResult<SpecialOpenRow>>(`/special-question/${id}/opens`, {
    params: { page, ...(via ? { via } : {}) },
  });

  return res.data;
}

/** 모든 질문 id 를 한 번씩. 순서대로 sortOrder 가 0부터 매겨진다. */
export async function reorderSpecialQuestions(ids: number[]) {
  const res = await client.put<{ updated: number }>('/special-question/order', { ids });

  return res.data;
}

/** 한 공간에 열린 스페셜 질문. 페이지 없음, 최근 연 것부터. */
export async function getSpaceSpecialQuestions(spaceId: string) {
  const res = await client.get<{ items: SpaceSpecialRow[] }>(`/space/${spaceId}/special-questions`);

  return res.data;
}

/** 결제로 연 질문만. 같은 재화·금액을 공간에 돌려주고, 열림·답변·댓글은 그대로 둔다. */
export async function refundSpaceSpecialQuestion(spaceId: string, spaceQuestionId: number, reason: string) {
  const res = await client.post<{ refundedAt: string }>(
    `/space/${spaceId}/special-questions/${spaceQuestionId}/refund`,
    { reason },
  );

  return res.data;
}
