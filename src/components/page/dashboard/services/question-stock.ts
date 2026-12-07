/** 남은 질문 수(목표 - 사용자 발급)로 정하는 경고 단계. 비율이 아니라 절대 개수로 본다. */
export const QUESTION_STOCK_DANGER_MAX = 30;
export const QUESTION_STOCK_WARNING_MAX = 60;

export type QuestionStockLevel = 'danger' | 'warning' | null;

export function remainingQuestions(userCount: number, adminTarget: number): number {
  return Math.max(0, adminTarget - userCount);
}

/** 30개 이하 빨강, 60개 이하 노랑. 목표치가 0 이면(등록 전) 경고하지 않는다. */
export function questionStockLevel(userCount: number, adminTarget: number): QuestionStockLevel {
  if (adminTarget <= 0) return null;
  const remaining = remainingQuestions(userCount, adminTarget);
  if (remaining <= QUESTION_STOCK_DANGER_MAX) return 'danger';
  if (remaining <= QUESTION_STOCK_WARNING_MAX) return 'warning';
  return null;
}
