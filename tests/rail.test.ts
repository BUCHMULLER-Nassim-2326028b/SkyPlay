import {HubRail, navigationEffect} from '../apps/tv/src/navigation/rail';
import {hasHorizontalNeighbor} from '../packages/metro-ui/src/FocusGeometry';

describe('navigation policy and category shortcuts', () => {
  test('only actual content details rotate', () => {
    expect(navigationEffect('detail')).toBe('rotate');
    for (const target of [
      'hub',
      'extensions',
      'guide',
      'settings',
      'search',
    ] as const) {
      expect(navigationEffect(target)).toBe('slide');
    }
  });
  test('held key downs advance the bar without an extra step on release', () => {
    const rail = new HubRail();
    rail.focus('home', 'hub-bar', 'bar');
    expect(rail.key('right', 0, 'home')).toBe('live');
    rail.focus('live', 'hub-bar', 'bar');
    expect(rail.key('right', 0, 'live')).toBe('movies');
    rail.focus('movies', 'hub-bar', 'bar');
    expect(rail.key('right', 1, 'movies')).toBeUndefined();
    expect(rail.key('right', 1, 'movies')).toBe('series');
  });
  test('JS never intercepts tile movement and ignores stale category events', () => {
    const rail = new HubRail();
    rail.focus('movies', 'film', 'content');
    expect(rail.key('right', 0, 'movies')).toBeUndefined();
    expect(rail.key('right', 1, 'movies')).toBeUndefined();
    rail.focus('series', 'hub-bar', 'bar');
    expect(rail.key('right', 1, 'movies')).toBeUndefined();
  });
  test('each category retains its own cursor, filters and scrolling', () => {
    const rail = new HubRail();
    rail.focus('movies', 'film-42', 'content');
    Object.assign(rail.position('movies'), {
      genre: 'Animation',
      query: 'lune',
      scrollOffset: 760,
    });
    rail.focus('series', 'series-7', 'content');
    rail.focus('series', 'hub-bar', 'bar');
    expect(rail.position('movies')).toEqual({
      focusId: 'film-42',
      genre: 'Animation',
      query: 'lune',
      scrollOffset: 760,
    });
    expect(rail.position('series').focusId).toBe('series-7');
    expect(rail.position('series').scrollOffset).toBe(0);
  });
  test('the rail is finite and release-only or discrete bar events remain supported', () => {
    const rail = new HubRail();
    expect(rail.neighbor('home', 'left')).toBeUndefined();
    expect(rail.neighbor('library', 'right')).toBeUndefined();
    rail.focus('home', 'hub-bar', 'bar');
    expect(rail.key('right', 1, 'home')).toBe('live');
    expect(rail.key('right', undefined, 'home')).toBe('live');
  });
});

describe('native spatial boundary geometry', () => {
  const rects = new Map([
    ['large', {x: 0, y: 0, width: 500, height: 300}],
    ['top', {x: 510, y: 0, width: 150, height: 145}],
    ['bottom', {x: 510, y: 155, width: 150, height: 145}],
    ['lower-row', {x: 700, y: 330, width: 150, height: 150}],
  ]);
  test('respects the horizontal beam of an asymmetric grid', () => {
    expect(hasHorizontalNeighbor(rects, 'large', 'right')).toBe(true);
    expect(hasHorizontalNeighbor(rects, 'top', 'left')).toBe(true);
    expect(hasHorizontalNeighbor(rects, 'top', 'right')).toBe(false);
    expect(hasHorizontalNeighbor(rects, 'bottom', 'right')).toBe(false);
    expect(hasHorizontalNeighbor(rects, 'large', 'left')).toBe(false);
  });
  test('unknown or not-yet-mounted geometry cannot cause a category hop', () => {
    expect(hasHorizontalNeighbor(rects, 'not-mounted', 'right')).toBe(true);
  });
});
