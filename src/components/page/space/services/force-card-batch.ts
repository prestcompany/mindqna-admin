/** 한 번에 강제 발급할 수 있는 최대 장수. 잘못 입력해 카드·푸시가 무더기로 나가는 것을 막는다. */
export const FORCE_CARD_MAX_COUNT = 30;

/**
 * 입력 칸 값을 목표 카드 번호로 읽는다. 현재 카드 번호보다 크고 현재 + 최대 장수 이하인 정수가 아니면 null.
 * 이미 발급된 번호 이하는 받지 않는다.
 */
export function parseForceCardTarget(raw: string, currentOrder: number): number | null {
  const text = raw.trim();
  if (!/^\d+$/.test(text)) return null;
  const target = Number(text);
  return target > currentOrder && target <= currentOrder + FORCE_CARD_MAX_COUNT ? target : null;
}

export type ForcedCard = { cardId: number; order: number };

export type ForceCardBatchResult = {
  /** 발급에 성공한 카드, 발급 순서대로. */
  issued: ForcedCard[];
  /** 중간에 멈췄거나 목표에 닿지 못했다면 그 오류. 목표까지 다 발급했으면 null. */
  error: unknown | null;
};

/**
 * 서버 강제 발급(`POST /admin/space/:id/force-card`, 한 번에 한 장)을 목표 카드 번호에 닿을 때까지 차례로 부른다.
 * 장수가 아니라 서버가 돌려준 번호로 멈추므로, 앞서 자동 발급이 끼어들었다면 그만큼 덜 부른다.
 * 서버는 목표를 모르고 늘 다음 번호를 내므로, 호출 직전에 자동 발급이 겹치면 한 장 넘칠 수는 있다.
 * 서버가 다음 순번을 앞 카드 뒤에 붙이므로 동시에 부르지 않는다. 한 번이라도 실패하면 거기서 멈추고
 * 그때까지 발급한 카드와 오류를 돌려준다 — 이미 나간 카드는 되돌릴 수 없으니 몇 장 나갔는지 알려야 한다.
 */
export async function forceCreateCardsUntil(
  targetOrder: number,
  currentOrder: number,
  issue: () => Promise<ForcedCard>,
  onProgress?: (lastOrder: number) => void,
): Promise<ForceCardBatchResult> {
  const issued: ForcedCard[] = [];
  let lastOrder = currentOrder;
  // 서버가 번호를 건너뛰지 않는 한 목표 - 현재 번이면 닿는다. 어긋나도 최대 장수를 넘겨 부르지 않는다.
  while (lastOrder < targetOrder && issued.length < FORCE_CARD_MAX_COUNT) {
    try {
      const card = await issue();
      issued.push(card);
      lastOrder = card.order;
    } catch (error) {
      return { issued, error };
    }
    onProgress?.(lastOrder);
  }
  if (lastOrder < targetOrder) {
    return { issued, error: new Error(`#${targetOrder}에 닿기 전에 ${FORCE_CARD_MAX_COUNT}장 한도에서 멈췄습니다.`) };
  }
  return { issued, error: null };
}
