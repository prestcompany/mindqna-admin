export type OrderSegment = { startOrder: number; endOrder: number };

/**
 * Reads the server's canonical segments text ("1-97,100,108-140"). The server already validated
 * and merged them, so this only splits; null when the text is missing or not in that shape.
 */
export function readOrderSegments(ranges: string | null | undefined): OrderSegment[] | null {
  if (!ranges) return null;
  const segments: OrderSegment[] = [];
  for (const part of ranges.split(',')) {
    const match = /^(\d+)(?:-(\d+))?$/.exec(part.trim());
    if (!match) return null;
    segments.push({ startOrder: Number(match[1]), endOrder: Number(match[2] ?? match[1]) });
  }
  return segments;
}

/**
 * The order's segments: the server's `ranges` when it sent them, else one startOrder–endOrder block
 * (an older server, or a 발주 stored before multi-range support).
 */
export function orderSegments(order: {
  ranges?: string | null;
  startOrder: number | null;
  endOrder: number | null;
}): OrderSegment[] | null {
  const segments = readOrderSegments(order.ranges);
  if (segments) return segments;
  if (order.startOrder === null || order.endOrder === null) return null;
  return [{ startOrder: order.startOrder, endOrder: order.endOrder }];
}

/** The segments cut off at `lastOrder` (inclusive); segments that start after it are dropped. */
export function clipSegments(segments: OrderSegment[], lastOrder: number): OrderSegment[] {
  return segments
    .filter((segment) => segment.startOrder <= lastOrder)
    .map((segment) => ({ startOrder: segment.startOrder, endOrder: Math.min(segment.endOrder, lastOrder) }));
}

/** Number of card orders the segments cover. */
export function countSegmentOrders(segments: OrderSegment[]): number {
  return segments.reduce((sum, segment) => sum + segment.endOrder - segment.startOrder + 1, 0);
}

/** Display text: "1~97, 100, 108~140". */
export function formatSegments(segments: OrderSegment[]): string {
  return segments
    .map(({ startOrder, endOrder }) => (startOrder === endOrder ? `${startOrder}` : `${startOrder}~${endOrder}`))
    .join(', ');
}

/** "수록" text: the order's segments cut off at the last card that goes into the book. */
export function describeIncluded(order: {
  ranges?: string | null;
  startOrder: number | null;
  endOrder: number | null;
  exportEnd: number | null;
}): string | null {
  const segments = orderSegments(order);
  if (!segments || order.exportEnd === null) return null;
  return formatSegments(clipSegments(segments, order.exportEnd));
}
