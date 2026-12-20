/** 순서 바꾸기 시작점: 지금 sortOrder 순, 같으면 id 순(서버 목록과 같은 기준). */
export function sortForReorder<T extends { id: number; sortOrder: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
}

/** index 의 항목을 delta(-1 위, +1 아래)만큼 옮긴 새 배열. 끝을 넘으면 그대로. */
export function moveItem<T>(items: T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** 처음 순서와 달라졌는지. */
export function orderChanged(before: number[], after: number[]): boolean {
  return before.length !== after.length || before.some((id, index) => id !== after[index]);
}
