import type {CatalogItem} from '@skyplay/plugin-sdk';
import {MockPlugin} from '@skyplay/mock-plugin';
import {
  categoryCells,
  categoryGrid,
  categorySelection,
} from '../apps/tv/src/screens/categoryHub';

test('category suggestions stay in type, omit the featured title and prefer another genre', async () => {
  const plugin = new MockPlugin({latencyMs: 0});
  await plugin.initialize();
  const data = await plugin.getCatalog({
    signal: new AbortController().signal,
    locale: 'fr',
  });
  const items: CatalogItem[] = data.map((item) => ({
    ...item,
    pluginId: plugin.manifest.id,
    instanceId: 'demo',
    key: `demo/${item.id}`,
  }));
  for (const category of ['movies', 'series'] as const) {
    const selection = categorySelection(items, category);
    expect(selection.total).toBe(3);
    expect(selection.services).toBe(1);
    expect(selection.featured?.type).toBe(
      category === 'movies' ? 'movie' : 'series',
    );
    expect(selection.recommendations).toHaveLength(2);
    expect(
      selection.recommendations.every(
        (item) =>
          item.type === selection.featured?.type &&
          item.key !== selection.featured?.key,
      ),
    ).toBe(true);
  }
  const sameGenre = {
    ...items[0]!,
    id: 'similar',
    key: 'demo/similar',
    year: 2030,
  };
  const varied = categorySelection([items[0]!, sameGenre, items[3]!], 'series');
  expect(varied.recommendations[0]?.key).toBe(items[3]!.key);
  await plugin.dispose();
});

test('empty categories contain no invented featured title or recommendations', () => {
  expect(categorySelection([], 'movies')).toEqual({
    featured: undefined,
    recommendations: [],
    total: 0,
    services: 0,
  });
});

test('category tiles share a complete aligned grid without overlaps or overflow', () => {
  const rects = Object.values(categoryCells);
  for (const [index, a] of rects.entries()) {
    expect(a.left + a.width).toBeLessThanOrEqual(categoryGrid.width + 0.001);
    expect(a.top + a.height).toBeLessThanOrEqual(categoryGrid.height + 0.001);
    for (const b of rects.slice(index + 1)) {
      expect(
        a.left >= b.left + b.width ||
          b.left >= a.left + a.width ||
          a.top >= b.top + b.height ||
          b.top >= a.top + a.height,
      ).toBe(true);
    }
  }
  expect(categoryCells.services.width).toBe(categoryCells.services.height);
  expect(categoryCells.featured.height).toBe(categoryGrid.height);
  expect(categoryCells.recommendation0.width).toBe(
    categoryCells.recommendation1.width,
  );
  const area = rects.reduce((sum, rect) => sum + rect.width * rect.height, 0);
  expect(area).toBeGreaterThan(categoryGrid.width * categoryGrid.height * 0.94);
});
