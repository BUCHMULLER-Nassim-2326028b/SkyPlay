import {mediaMetadata} from '../components/mediaMetadata';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import {
  createTileGrid,
  MetroIcon,
  MetroTile,
  TileLayer,
  theme,
} from '@skyplay/metro-ui';
import type { CatalogItem } from '@skyplay/plugin-sdk';
import { Artwork } from '../components/Artwork';
import { Copy } from '../components/Primitives';
import { fr } from '../configuration/strings';

const grid = createTileGrid(1104, 6, 2, 8);
const cells = {
  featured: grid.place({ column: 1, row: 0, columnSpan: 3, rowSpan: 2 }),
  services: grid.place({ column: 0, row: 0 }),
  catalog: grid.place({ column: 0, row: 1 }),
  recent0: grid.place({ column: 4, row: 0, columnSpan: 2 }),
  recent1: grid.place({ column: 4, row: 1, columnSpan: 2 }),
};
export function DiscoveryScreen({
  items,
  recentItems,
  open,
  services,
  catalog,
}: {
  items: CatalogItem[];
  recentItems: CatalogItem[];
  open: (item: CatalogItem) => void;
  services: () => void;
  catalog: () => void;
}) {
  const featured = items[0];
  const recent = recentItems
    .filter(item => item.key !== featured?.key)
    .slice(0, 2);
  return (
    <View testID="discovery-screen" style={styles.page}>
      <View style={styles.heading}>
        <Copy style={styles.title}>{fr.exploreFeatured}</Copy>
        <Copy style={styles.recentHeading}>{fr.recentAdditions}</Copy>
      </View>
      <TileLayer style={{ width: grid.width, height: grid.height }}>
        {featured ? (
          <MetroTile
            id={featured.key}
            label={`${fr.exploreResumeDemo} · ${featured.title}`}
            intent="content"
            onPress={() => open(featured)}
            style={cells.featured}
          >
            <View style={styles.art}>
              <Artwork kind={featured.artwork} />
            </View>
            <View style={styles.badge}>
              <Copy style={styles.badgeText}>{featured.addonId ? fr.discover : fr.exploreResumeDemo}</Copy>
            </View>
            <View style={styles.heroCaption}>
              <Copy lines={1} style={styles.heroTitle}>
                {featured.title}
              </Copy>
              <View style={styles.playRow}>
                <MetroIcon name="play" size={24} />
                <Copy lines={1} style={styles.heroMeta}>
                  {featured.episode ??
                    mediaMetadata(featured, true)}
                </Copy>
              </View>
            </View>
          </MetroTile>
        ) : (
          <View style={[cells.featured, styles.empty]}>
            <Copy style={styles.emptyTitle}>{fr.emptyTitle}</Copy>
            <Copy style={styles.emptyCopy}>{fr.emptySubtitle}</Copy>
          </View>
        )}
        <MetroTile
          id="explore-services"
          label={fr.exploreServices}
          onPress={services}
          style={[cells.services, styles.services]}
        >
          <View style={styles.icon}>
            <MetroIcon name="apps" size={46} />
          </View>
          <Copy style={styles.accessTitle}>{fr.exploreServices}</Copy>
        </MetroTile>
        <MetroTile
          id="explore-catalog"
          label={fr.exploreCatalog}
          onPress={catalog}
          style={[cells.catalog, styles.catalog]}
        >
          <View style={styles.icon}>
            <MetroIcon name="catalog" size={46} />
          </View>
          <Copy lines={2} style={styles.accessTitle}>
            {fr.exploreCatalog}
          </Copy>
        </MetroTile>
        {recent.map((item, index) => (
          <MetroTile
            key={item.key}
            id={item.key}
            label={`${fr.recentAdditions} · ${item.title}`}
            intent="content"
            onPress={() => open(item)}
            style={index === 0 ? cells.recent0 : cells.recent1}
          >
            <View style={styles.art}>
              <Artwork kind={item.artwork} />
            </View>
            <View style={styles.recentCaption}>
              <Copy lines={1} style={styles.recentTitle}>
                {item.title}
              </Copy>
              <Copy lines={1} style={styles.meta}>
                {mediaMetadata(item)}
              </Copy>
            </View>
          </MetroTile>
        ))}
      </TileLayer>
    </View>
  );
}
const styles = StyleSheet.create({
  page: { width: grid.width, paddingTop: 16 },
  heading: { height: 46 },
  title: {
    marginLeft: cells.featured.left,
    fontSize: 28,
    fontWeight: '200',
    lineHeight: 36,
  },
  recentHeading: {
    position: 'absolute',
    left: cells.recent0.left,
    top: 9,
    fontSize: 15,
    color: theme.colors.dim,
  },
  art: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  badge: {
    position: 'absolute',
    top: 18,
    left: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: theme.colors.accent,
  },
  badgeText: { fontSize: 11 },
  heroCaption: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 22,
    backgroundColor: theme.colors.overlay,
  },
  heroTitle: {
    fontSize: 38,
    fontWeight: '200',
    lineHeight: 48,
    marginBottom: 8,
  },
  playRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  heroMeta: { flex: 1, fontSize: 14, color: theme.colors.muted },
  services: { backgroundColor: theme.colors.blue },
  catalog: { backgroundColor: theme.colors.surfaceLight },
  icon: { position: 'absolute', top: 28, left: 22 },
  accessTitle: {
    position: 'absolute',
    bottom: 18,
    left: 18,
    right: 12,
    fontSize: 20,
    lineHeight: 25,
    fontWeight: '300',
  },
  recentCaption: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 62,
    paddingHorizontal: 15,
    justifyContent: 'center',
    gap: 3,
    backgroundColor: theme.colors.overlay,
  },
  recentTitle: { fontSize: 22, fontWeight: '300', lineHeight: 27 },
  meta: { fontSize: 11, color: theme.colors.muted },
  empty: {
    backgroundColor: theme.colors.surface,
    padding: 30,
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 34, fontWeight: '200', marginBottom: 18 },
  emptyCopy: { fontSize: 16, lineHeight: 24, color: theme.colors.muted },
});
