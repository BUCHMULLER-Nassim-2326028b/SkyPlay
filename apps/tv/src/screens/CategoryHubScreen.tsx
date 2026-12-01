import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { MetroIcon, MetroTile, theme } from '@skyplay/metro-ui';
import type { CatalogItem } from '@skyplay/plugin-sdk';
import { Artwork } from '../components/Artwork';
import { Copy } from '../components/Primitives';
import { fr } from '../configuration/strings';
import { categoryCells, categoryGrid, categorySelection } from './categoryHub';
import type { MediaCategory } from './categoryHub';

export function CategoryHubScreen({
  items,
  category,
  open,
  services,
  catalog,
}: {
  items: CatalogItem[];
  category: MediaCategory;
  open: (item: CatalogItem) => void;
  services: () => void;
  catalog: () => void;
}) {
  const selection = useMemo(
    () => categorySelection(items, category),
    [items, category],
  );
  const featured = selection.featured;
  return (
    <View testID={`${category}-hub`} style={styles.page}>
      <View style={styles.heading}>
        <Copy style={styles.headingTitle}>
          {category === 'movies'
            ? fr.categoryMoviesTitle
            : fr.categorySeriesTitle}
        </Copy>
        <Copy style={styles.headingAside}>{fr.categoryDiscovery}</Copy>
      </View>
      <View style={styles.grid}>
        {featured ? (
          <MetroTile
            id={featured.key}
            intent="content"
            label={`${fr.categoryResumeDemo} · ${featured.title}`}
            onPress={() => open(featured)}
            style={categoryCells.featured}
          >
            <View style={styles.art}>
              <Artwork kind={featured.artwork} />
            </View>
            <View style={styles.resumeBadge}>
              <Copy style={styles.badgeText}>{fr.categoryResumeDemo}</Copy>
            </View>
            <View style={styles.featuredCaption}>
              <Copy lines={1} style={styles.featuredTitle}>
                {featured.title}
              </Copy>
              <View style={styles.playRow}>
                <View style={styles.play}>
                  <MetroIcon name="play" size={22} />
                </View>
                <View style={styles.playCopy}>
                  <Copy lines={1} style={styles.featuredEpisode}>
                    {featured.episode ??
                      `${featured.year} · ${featured.durationMinutes} ${fr.min}`}
                  </Copy>
                  <Copy lines={1} style={styles.meta}>
                    {featured.genres.join(' / ')}
                  </Copy>
                </View>
              </View>
            </View>
          </MetroTile>
        ) : (
          <View style={[categoryCells.featured, styles.empty]}>
            <Copy style={styles.emptyTitle}>{fr.emptyTitle}</Copy>
            <Copy style={styles.emptyCopy}>{fr.emptySubtitle}</Copy>
          </View>
        )}

        <MetroTile
          id={`${category}-services`}
          label={fr.categoryServices}
          onPress={services}
          style={[categoryCells.services, styles.services]}
        >
          <View style={styles.accessIcon}>
            <MetroIcon name="apps" size={46} />
          </View>
          <View style={styles.accessCaption}>
            <Copy style={styles.accessTitle}>{fr.categoryServices}</Copy>
            <Copy lines={1} style={styles.accessMeta}>
              {fr.categoryServiceCount(selection.services)}
            </Copy>
          </View>
        </MetroTile>
        <MetroTile
          id={`${category}-catalog`}
          label={fr.categoryFullCatalog}
          onPress={catalog}
          style={[categoryCells.catalog, styles.catalog]}
        >
          <View style={styles.accessIcon}>
            <MetroIcon
              name={category === 'movies' ? 'film' : 'series'}
              size={46}
            />
          </View>
          <View style={styles.accessCaption}>
            <Copy lines={2} style={styles.accessTitle}>
              {fr.categoryFullCatalog}
            </Copy>
            <Copy lines={1} style={styles.accessMeta}>
              {fr.categoryCount(selection.total, category)}
            </Copy>
          </View>
        </MetroTile>

        {selection.recommendations.map((item, index) => (
          <MetroTile
            key={item.key}
            id={item.key}
            intent="content"
            label={`${fr.discover} · ${item.title}, ${item.year}`}
            onPress={() => open(item)}
            style={
              index === 0
                ? categoryCells.recommendation0
                : categoryCells.recommendation1
            }
          >
            <View style={styles.art}>
              <Artwork kind={item.artwork} />
            </View>
            <View style={styles.recommendationBadge}>
              <Copy style={styles.recommendationEyebrow}>
                {index === 0
                  ? fr.categoryAnotherWorld
                  : fr.categoryAnotherStory}
              </Copy>
            </View>
            <View style={styles.recommendationCaption}>
              <Copy lines={1} style={styles.recommendationTitle}>
                {item.title}
              </Copy>
              <Copy lines={1} style={styles.meta}>
                {item.year} · {item.genres[0]}
              </Copy>
            </View>
          </MetroTile>
        ))}
        {!selection.recommendations.length && (
          <View
            style={[categoryCells.recommendation0, styles.recommendationsEmpty]}
          >
            <Copy style={styles.emptyCopy}>
              {fr.categoryRecommendationsEmpty}
            </Copy>
          </View>
        )}
      </View>
      <Copy style={styles.notice}>{fr.categoryDemoNotice}</Copy>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { width: categoryGrid.width, paddingTop: 16 },
  heading: { height: 46, flexDirection: 'row', alignItems: 'flex-start' },
  headingTitle: {
    marginLeft: categoryCells.featured.left,
    fontSize: 26,
    fontWeight: '200',
    lineHeight: 34,
  },
  headingAside: {
    position: 'absolute',
    left: categoryCells.recommendation0.left,
    paddingTop: 8,
    fontSize: 15,
    color: theme.colors.dim,
  },
  grid: { width: categoryGrid.width, height: categoryGrid.height },
  art: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  resumeBadge: {
    position: 'absolute',
    top: 18,
    left: 20,
    backgroundColor: theme.colors.accent,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badgeText: { fontSize: 11, lineHeight: 15 },
  featuredCaption: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 18,
    backgroundColor: theme.colors.overlay,
  },
  featuredTitle: {
    fontSize: 38,
    fontWeight: '200',
    lineHeight: 48,
    marginBottom: 8,
  },
  playRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  play: {
    width: 36,
    height: 36,
    backgroundColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCopy: { flex: 1, gap: 3 },
  featuredEpisode: { fontSize: 14, lineHeight: 19 },
  meta: { fontSize: 11, lineHeight: 15, color: theme.colors.muted },
  services: { backgroundColor: theme.colors.blue },
  catalog: { backgroundColor: theme.colors.surfaceLight },
  accessIcon: { position: 'absolute', top: 28, left: 22 },
  accessCaption: {
    position: 'absolute',
    bottom: 16,
    left: 18,
    right: 12,
    gap: 4,
  },
  accessTitle: { fontSize: 20, fontWeight: '300', lineHeight: 24 },
  accessMeta: { fontSize: 10, lineHeight: 14, color: theme.colors.muted },
  recommendationBadge: {
    position: 'absolute',
    top: 10,
    left: 12,
    backgroundColor: theme.colors.overlay,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  recommendationEyebrow: { fontSize: 10, lineHeight: 13 },
  recommendationCaption: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 59,
    paddingHorizontal: 15,
    justifyContent: 'center',
    gap: 3,
    backgroundColor: theme.colors.overlay,
  },
  recommendationTitle: { fontSize: 22, fontWeight: '300', lineHeight: 27 },
  notice: {
    marginLeft: categoryCells.featured.left,
    marginTop: 15,
    fontSize: 10,
    color: theme.colors.dim,
  },
  empty: {
    padding: 30,
    justifyContent: 'center',
    backgroundColor: theme.colors.surface,
  },
  emptyTitle: { fontSize: 34, fontWeight: '200', marginBottom: 18 },
  emptyCopy: { fontSize: 16, lineHeight: 24, color: theme.colors.muted },
  recommendationsEmpty: { justifyContent: 'center', paddingHorizontal: 24 },
});
