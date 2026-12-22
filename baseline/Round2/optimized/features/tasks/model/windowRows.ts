export const ROW_HEIGHT = 56;
export const VIEW_HEIGHT = 392;
const EXTRA = 4;

// Spacer rows preserve the full scroll distance. Keep a focused control mounted.
export function windowRows(count: number, top: number, focus: number | null) {
  const first = Math.max(0, Math.min(count - 1, Math.floor(top / ROW_HEIGHT)) - EXTRA);
  const end = Math.min(count, Math.ceil((top + VIEW_HEIGHT) / ROW_HEIGHT) + EXTRA);
  const indices = Array.from({ length: end - first }, (_, i) => first + i);
  if (focus !== null && focus >= 0 && focus < count) {
    if (focus < first) indices.unshift(focus);
    if (focus >= end) indices.push(focus);
  }
  const rows: {index: number; gap: number}[] = [];
  let cursor = 0;
  for (const index of indices) {
    if (index > cursor) rows.push({index: cursor, gap: index - cursor});
    rows.push({index, gap: 0});
    cursor = index + 1;
  }
  if (cursor < count) rows.push({index: cursor, gap: count - cursor});
  return rows;
}
