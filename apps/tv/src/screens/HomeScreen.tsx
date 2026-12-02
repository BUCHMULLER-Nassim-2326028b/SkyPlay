import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LiveTile, MetroIcon, MetroTile, theme } from '@skyplay/metro-ui';
import type { MetroIconName } from '@skyplay/metro-ui';
import type { CatalogItem, Channel } from '@skyplay/plugin-sdk';
import { Artwork } from '../components/Artwork';
import { Copy, EmptyState } from '../components/Primitives';
import { fr } from '../configuration/strings';
import { homeCells, homeGrid } from './homeGrid';

type Props = {
  active?: boolean;
  items: CatalogItem[];
  channels: Channel[];
  open: (item: CatalogItem) => void;
  extensions: () => void;
  guide: () => void;
  live: () => void;
  movies: () => void;
  series: () => void;
  explore: () => void;
  search: () => void;
  pluginCount: number;
};

function Shortcut({
  id,
  title,
  icon,
  color,
  onPress,
  cell,
}: {
  id: string;
  title: string;
  icon: MetroIconName;
  color: string;
  onPress: () => void;
  cell: keyof typeof homeCells;
}) {
  return (
    <MetroTile
      id={id}
      label={title}
      onPress={onPress}
      style={[styles.shortcut, homeCells[cell], { backgroundColor: color }]}
    >
      <View style={styles.shortcutIcon}>
        <MetroIcon name={icon} size={44} />
      </View>
      <Copy lines={2} style={styles.shortcutLabel}>
        {title}
      </Copy>
    </MetroTile>
  );
}

function Highlight({
  item,
  open,
  index,
}: {
  index: number;
  item: CatalogItem;
  open: (item: CatalogItem) => void;
}) {
  return (
    <MetroTile
      id={item.key}
      intent="content"
      label={`${item.title}, ${item.year}`}
      onPress={() => open(item)}
      style={
        homeCells[
          `highlight${index}` as 'highlight0' | 'highlight1' | 'highlight2'
        ]
      }
    >
      <View style={styles.clippedArtwork}>
        <Artwork kind={item.artwork} />
      </View>
      <View style={styles.highlightShade} />
      <View style={styles.highlightCaption}>
        <Copy lines={1} style={styles.highlightTitle}>
          {item.title}
        </Copy>
        <Copy lines={1} style={styles.highlightMeta}>
          {item.type === 'movie' ? fr.movie : fr.series} · {item.year} ·{' '}
          {item.genres[0]}
        </Copy>
      </View>
    </MetroTile>
  );
}

export function HomeScreen({
  active = true,
  items,
  channels,
  open,
  extensions,
  guide,
  live,
  movies,
  series,
  explore,
  search,
  pluginCount,
}: Props) {
  const [livePaused, setLivePaused] = useState(false);
  const hero = items[0];
  if (!hero) {
    return (
      <EmptyState
        title={fr.emptyTitle}
        description={fr.emptySubtitle}
        action={extensions}
      />
    );
  }
  const highlights = items.slice(1, 4);
  return (
    <View style={styles.dashboard}>
      <MetroTile
        id="hero"
        intent="content"
        label={`${fr.resumeDemo} ${hero.title}`}
        onPress={() => open(hero)}
        style={homeCells.hero}
      >
        <View style={styles.clippedArtwork}>
          <Artwork kind={hero.artwork} />
        </View>
        <View style={styles.resumeBadge}>
          <Copy style={styles.resumeBadgeText}>{fr.homeResume}</Copy>
        </View>
        <View style={styles.heroShade} />
        <View style={styles.heroCaption}>
          <MetroIcon name="play" size={28} />
          <View style={{ flex: 1 }}>
            <Copy lines={1} style={styles.heroTitle}>
              {hero.title}
            </Copy>
            <Copy lines={1} style={styles.heroEpisode}>
              {hero.episode ?? fr.resumeAction}
            </Copy>
          </View>
        </View>
      </MetroTile>

      <MetroTile
        id="home-live"
        label={fr.live}
        onPress={live}
        onFocused={() => setLivePaused(true)}
        onBlurred={() => setLivePaused(false)}
        style={[homeCells.live, styles.live]}
      >
        <LiveTile
          paused={!active || livePaused}
          front={
            <View style={styles.liveFace}>
              <View style={styles.shortcutIcon}>
                <MetroIcon name="tv" size={48} />
              </View>
              <Copy lines={1} style={styles.shortcutLabel}>
                {fr.live}
              </Copy>
            </View>
          }
          back={
            <View style={styles.liveFace}>
              <Copy lines={3} style={styles.liveProgram}>
                {channels[0]?.current ?? fr.live}
              </Copy>
              <Copy lines={1} style={styles.liveChannel}>
                {channels[0]?.name ?? fr.demoBadge}
              </Copy>
            </View>
          }
        />
      </MetroTile>
      <MetroTile
        id="home-extensions"
        label={fr.exploreServices}
        onPress={extensions}
        style={[homeCells.extensions, styles.extensions]}
      >
        <View style={styles.shortcutIcon}>
          <MetroIcon name="apps" size={44} />
        </View>
        <View style={styles.extensionsCaption}>
          <Copy lines={1} style={styles.extensionLabel}>
            {fr.exploreServices}
          </Copy>
          <Copy lines={1} style={styles.extensionMeta}>
            {fr.activeExtensions(pluginCount)}
          </Copy>
        </View>
      </MetroTile>

      <Shortcut
        id="home-movies"
        title={fr.movies}
        icon="film"
        color={theme.colors.orange}
        onPress={movies}
        cell="movies"
      />
      <Shortcut
        id="home-series"
        title={fr.seriesPlural}
        icon="series"
        color={theme.colors.purple}
        onPress={series}
        cell="series"
      />
      <Shortcut
        id="home-guide"
        title={fr.guide}
        icon="guide"
        color={theme.colors.teal}
        onPress={guide}
        cell="guide"
      />
      <Shortcut
        id="home-explore"
        title={fr.hubs.explore}
        icon="catalog"
        color={theme.colors.accent}
        onPress={explore}
        cell="explore"
      />
      <Shortcut
        id="home-search"
        title={fr.search}
        icon="search"
        color={theme.colors.blue}
        onPress={search}
        cell="search"
      />
      {highlights.map((item, index) => (
        <Highlight key={item.key} item={item} open={open} index={index} />
      ))}
    </View>
  );
}
const styles = StyleSheet.create({
  dashboard: { width: homeGrid.width, height: homeGrid.height, marginTop: 8 },
  clippedArtwork: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  resumeBadge: {
    position: 'absolute',
    top: 16,
    left: 18,
    backgroundColor: theme.colors.accent,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  resumeBadgeText: { fontSize: 11, lineHeight: 14 },
  heroShade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 78,
    backgroundColor: theme.colors.overlay,
    opacity: 0.88,
  },
  heroCaption: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 78,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    gap: 12,
  },
  heroTitle: { fontSize: 31, fontWeight: '300', lineHeight: 36 },
  heroEpisode: {
    fontSize: 12,
    lineHeight: 17,
    color: theme.colors.muted,
    marginTop: 3,
  },
  live: { backgroundColor: theme.colors.blue },
  liveFace: { flex: 1 },
  liveProgram: {
    position: 'absolute',
    top: 20,
    left: 14,
    right: 14,
    fontSize: 20,
    fontWeight: '300',
    lineHeight: 25,
  },
  liveChannel: {
    position: 'absolute',
    bottom: 14,
    left: 14,
    right: 14,
    fontSize: 13,
  },
  extensions: { backgroundColor: theme.colors.purple },
  extensionsCaption: { position: 'absolute', bottom: 12, left: 14, right: 12 },
  extensionLabel: { fontSize: 16, lineHeight: 20 },
  extensionMeta: {
    fontSize: 10,
    lineHeight: 14,
    color: theme.colors.muted,
    marginTop: 2,
  },
  shortcut: {},
  shortcutIcon: {
    position: 'absolute',
    top: 28,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  shortcutLabel: {
    position: 'absolute',
    bottom: 13,
    left: 14,
    right: 10,
    fontSize: 16,
    fontWeight: '300',
    lineHeight: 19,
  },
  highlightShade: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 53,
    backgroundColor: theme.colors.overlay,
    opacity: 0.88,
  },
  highlightCaption: {
    position: 'absolute',
    left: 15,
    right: 15,
    bottom: 10,
    gap: 3,
  },
  highlightTitle: { fontSize: 21, fontWeight: '300', lineHeight: 25 },
  highlightMeta: { fontSize: 10, lineHeight: 14, color: theme.colors.muted },
});
