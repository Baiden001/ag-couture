export function wrapLook(index: number, count: number): number {
  return count > 0 ? ((index % count) + count) % count : 0;
}

/** Horizontal swipes turn pages; vertical movement remains free to scroll. */
export function swipeLook(dx: number, dy: number): -1 | 0 | 1 {
  if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.4) return 0;
  return dx < 0 ? 1 : -1;
}
