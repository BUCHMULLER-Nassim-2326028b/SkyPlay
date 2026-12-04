import {acceptsFocus} from '../apps/tv/src/navigation/focusIntent';
import {
  hasNeighborAbove,
  isInBeamBelow,
  nearestAboveInBeam,
} from '../packages/metro-ui/src/FocusGeometry';
import {slideEasing} from '../packages/metro-ui/src/Motion';
import {
  parseCategorySelection,
  parseCategorySelectionFor,
} from '../apps/tv/src/navigation/NativeCategoryBar';

test('native category events validate the group and monotonic revision payload', () => {
  expect(parseCategorySelection({group: 'library', revision: 12})).toEqual({
    group: 'library',
    revision: 12,
  });
  for (const value of [
    null,
    'movies',
    {},
    {group: 'unknown', revision: 1},
    {group: 'explore', revision: -1},
    {group: 'explore', revision: 1.5},
    {group: 'explore', revision: '2'},
    {group: 'explore', revision: Infinity},
    {group: 'movies', revision: 1},
    {group: 'series', revision: 1},
    {group: 'catalog', revision: 1},
  ]) {
    expect(parseCategorySelection(value)).toBeNull();
  }
});

test('TV native category events accept only TV rail pages', () => {
  const pages = ['home', 'channels', 'guide'] as const;
  expect(parseCategorySelectionFor({group: 'guide', revision: 3}, pages)).toEqual({
    group: 'guide',
    revision: 3,
  });
  expect(
    parseCategorySelectionFor({group: 'movies', revision: 3}, pages),
  ).toBeNull();
});

test('a tile handoff rejects toolbar, bar, stale page and wrong tile focus', () => {
  const intent = {group: 'movies', zone: 'content', id: 'film-42'} as const;
  expect(acceptsFocus(intent, 'movies', 'header-search', 'tool')).toBe(false);
  expect(acceptsFocus(intent, 'movies', 'header-settings', 'tool')).toBe(false);
  expect(acceptsFocus(intent, 'movies', 'hub-bar', 'bar')).toBe(false);
  expect(acceptsFocus(intent, 'home', 'film-42', 'content')).toBe(false);
  expect(acceptsFocus(intent, 'movies', 'genre-tout', 'content')).toBe(false);
  expect(acceptsFocus(intent, 'movies', 'film-42', 'content')).toBe(true);
  expect(acceptsFocus(null, 'movies', 'header-search', 'tool')).toBe(true);
});

test('a category change from the bar keeps its zone until content is registered', () => {
  const intent = {group: 'series', zone: 'bar'} as const;
  expect(acceptsFocus(intent, 'series', 'hub-bar', 'bar')).toBe(true);
  expect(acceptsFocus(intent, 'series', 'first-series', 'content')).toBe(false);
  expect(
    acceptsFocus(
      {group: 'series', zone: 'content'},
      'series',
      'first-series',
      'content',
    ),
  ).toBe(false);
});

test('only the upper edge of each vertical beam links back to the category bar', () => {
  const rects = new Map([
    ['hero', {x: 0, y: 0, width: 400, height: 300}],
    ['upper', {x: 408, y: 0, width: 140, height: 146}],
    ['lower', {x: 408, y: 154, width: 140, height: 146}],
    ['bottom', {x: 0, y: 308, width: 140, height: 146}],
  ]);
  expect(hasNeighborAbove(rects, 'hero')).toBe(false);
  expect(hasNeighborAbove(rects, 'upper')).toBe(false);
  expect(hasNeighborAbove(rects, 'lower')).toBe(true);
  expect(hasNeighborAbove(rects, 'bottom')).toBe(true);
  expect(hasNeighborAbove(rects, 'not-mounted')).toBe(true);
});

test(
  'header tools do not block the upper content edge from reaching the category bar',
  () => {
    const rects = new Map([
      ['header-back', {x: 0, y: 0, width: 140, height: 44}],
      ['tv-home-play', {x: 0, y: 280, width: 220, height: 52}],
      ['channel-card', {x: 0, y: 352, width: 220, height: 150}],
    ]);
    const roles = new Map([
      ['header-back', 'tool'],
      ['tv-home-play', 'action'],
      ['channel-card', 'tile'],
    ]);
    const isContent = (id: string) => roles.get(id) !== 'tool';
    expect(hasNeighborAbove(rects, 'tv-home-play')).toBe(true);
    expect(hasNeighborAbove(rects, 'tv-home-play', isContent)).toBe(false);
    expect(hasNeighborAbove(rects, 'channel-card', isContent)).toBe(true);
  },
);

test('only header tools aligned above a React rail link down to it', () => {
  const bar = {x: 0, y: 80, width: 500, height: 48};
  expect(isInBeamBelow({x: 0, y: 0, width: 120, height: 44}, bar)).toBe(true);
  expect(isInBeamBelow({x: 520, y: 0, width: 120, height: 44}, bar)).toBe(
    false,
  );
  expect(isInBeamBelow({x: 0, y: 140, width: 120, height: 44}, bar)).toBe(
    false,
  );
});

test('up from a React rail selects the nearest header tool above it', () => {
  const bar = {x: 0, y: 80, width: 500, height: 48};
  const rects = new Map([
    ['header-back', {x: 0, y: 0, width: 70, height: 44}],
    ['header-menu', {x: 210, y: 0, width: 80, height: 44}],
    ['outside-tool', {x: 600, y: 0, width: 80, height: 44}],
    ['content-action', {x: 200, y: 140, width: 100, height: 44}],
  ]);
  const roles = new Map([
    ['header-back', 'tool'],
    ['header-menu', 'tool'],
    ['outside-tool', 'tool'],
    ['content-action', 'action'],
  ]);
  expect(
    nearestAboveInBeam(bar, rects, id => roles.get(id) === 'tool'),
  ).toBe('header-menu');
});

test('slides accelerate gently, then decelerate without overshooting', () => {
  expect(slideEasing(0)).toBe(0);
  expect(slideEasing(1)).toBe(1);
  expect(slideEasing(0.01)).toBeLessThan(0.01);
  expect(slideEasing(0.5)).toBeGreaterThan(0.5);
  expect(1 - slideEasing(0.99)).toBeLessThan(0.01);
  let previous = 0;
  for (let i = 1; i <= 100; i++) {
    const value = slideEasing(i / 100);
    expect(value).toBeGreaterThanOrEqual(previous);
    expect(value).toBeLessThanOrEqual(1);
    previous = value;
  }
});
