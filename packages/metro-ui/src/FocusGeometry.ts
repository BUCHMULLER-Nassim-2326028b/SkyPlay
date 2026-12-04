export type FocusRect = {x: number; y: number; width: number; height: number};
export type FocusDirection = 'left' | 'right';

export function isInBeamBelow(source: FocusRect, target: FocusRect): boolean {
  const overlap =
    Math.min(source.x + source.width, target.x + target.width) -
    Math.max(source.x, target.x);
  return (
    source.y + source.height / 2 < target.y + target.height / 2 - 2 &&
    overlap > Math.min(source.width, target.width) * 0.25
  );
}

export function nearestAboveInBeam(
  source: FocusRect,
  candidates: ReadonlyMap<string, FocusRect>,
  isCandidate: (id: string) => boolean = () => true,
): string | undefined {
  const sourceCenterX = source.x + source.width / 2;
  const sourceCenterY = source.y + source.height / 2;
  let nearest: string | undefined;
  let nearestDistance = Infinity;
  for (const [id, target] of candidates) {
    if (!isCandidate(id)) continue;
    const targetCenterY = target.y + target.height / 2;
    const overlap =
      Math.min(source.x + source.width, target.x + target.width) -
      Math.max(source.x, target.x);
    if (
      targetCenterY >= sourceCenterY - 2 ||
      overlap <= Math.min(source.width, target.width) * 0.25
    ) {
      continue;
    }
    const dx = sourceCenterX - (target.x + target.width / 2);
    const dy = sourceCenterY - targetCenterY;
    const distance = dx * dx + dy * dy;
    if (distance < nearestDistance) {
      nearest = id;
      nearestDistance = distance;
    }
  }
  return nearest;
}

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
