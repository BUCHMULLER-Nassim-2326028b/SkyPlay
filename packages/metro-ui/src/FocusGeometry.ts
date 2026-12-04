export type FocusRect = {x: number; y: number; width: number; height: number};
export type FocusDirection = 'left' | 'right';

export function hasNeighborAbove(
  rects: ReadonlyMap<string, FocusRect>,
  id: string,
  isCandidate: (id: string) => boolean = () => true,
): boolean {
  const source = rects.get(id);
  if (!source) {
    return true;
  }
  return [...rects].some(
    ([key, target]) =>
      key !== id &&
      isCandidate(key) &&
      target.y + target.height / 2 < source.y + source.height / 2 - 2 &&
      Math.min(source.x + source.width, target.x + target.width) -
        Math.max(source.x, target.x) >
        Math.min(source.width, target.width) * 0.25,
  );
}

/** A horizontal rail boundary is an absence of candidates in the same beam. */
export function hasHorizontalNeighbor(
  rects: ReadonlyMap<string, FocusRect>,
  id: string,
  direction: FocusDirection,
): boolean {
  const source = rects.get(id);
  if (!source) {
    return true;
  } // Unknown layout must never trigger a category hop.
  const center = source.x + source.width / 2;
  return [...rects].some(([key, target]) => {
    if (key === id) {
      return false;
    }
    const delta = target.x + target.width / 2 - center;
    const overlap =
      Math.min(source.y + source.height, target.y + target.height) -
      Math.max(source.y, target.y);
    return (
      (direction === 'right' ? delta > 2 : delta < -2) &&
      overlap > Math.min(source.height, target.height) * 0.25
    );
  });
}
