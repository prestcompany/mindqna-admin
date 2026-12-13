/** 한 번에 강제 발급할 수 있는 최대 장수. 잘못 입력해 카드·푸시가 무더기로 나가는 것을 막는다. */
export const FORCE_CARD_MAX_COUNT = 30;

/** 입력 칸 값을 발급 장수로 읽는다. 1 ~ 최대 사이의 정수가 아니면 null. */
export function parseForceCardCount(raw: string): number | null {
  const text = raw.trim();
  if (!/^\d+$/.test(text)) return null;
  const count = Number(text);
  return count >= 1 && count <= FORCE_CARD_MAX_COUNT ? count : null;
}

export type ForcedCard = { cardId: number; order: number };

export type ForceCardBatchResult = {
  /** 발급에 성공한 카드, 발급 순서대로. */
  issued: ForcedCard[];
  /** 중간에 멈췄다면 그 오류. 다 발급했으면 null. */
  error: unknown | null;
};

/**
 * 서버 강제 발급(`POST /admin/space/:id/force-card`, 한 번에 한 장)을 count 번 차례로 부른다.
 * 서버가 다음 순번을 앞 카드 뒤에 붙이므로 동시에 부르지 않는다. 한 번이라도 실패하면 거기서 멈추고
 * 그때까지 발급한 카드와 오류를 돌려준다 — 이미 나간 카드는 되돌릴 수 없으니 몇 장 나갔는지 알려야 한다.
 */
export async function forceCreateCards(
  count: number,
  issue: () => Promise<ForcedCard>,
  onProgress?: (done: number) => void,
): Promise<ForceCardBatchResult> {
  const issued: ForcedCard[] = [];
  for (let i = 0; i < count; i += 1) {
    try {
      issued.push(await issue());
    } catch (error) {
      return { issued, error };
    }
    onProgress?.(issued.length);
  }
  return { issued, error: null };
}
