import {mediaMetadata} from '../components/mediaMetadata';
﻿import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  LiveTile,
  MetroIcon,
  MetroTile,
  TileLayer,
  theme,
} from '@skyplay/metro-ui';
import type { CatalogItem, Channel } from '@skyplay/plugin-sdk';
import { Artwork } from '../components/Artwork';
import { Button, Copy, EmptyState } from '../components/Primitives';
import { fr } from '../configuration/strings';
import { homeCells, homeGrid } from './homeGrid';

type Props = {
  active?: boolean;
  items: CatalogItem[];
  channels: Channel[];
  open: (item: CatalogItem) => void;
  extensions: () => void;
  guide: (channel: Channel) => void;
};

function Highlight({
  item,
  open,
  cell,
  compact = false,
}: {
  cell: 'highlight0' | 'highlight1' | 'highlight2' | 'pick0' | 'pick1';
  compact?: boolean;
  item: CatalogItem;
  open: (item: CatalogItem) => void;
}) {
  return (
    <MetroTile
      id={item.key}
      intent="content"
      label={`${item.title}, ${mediaMetadata(item)}`}
      onPress={() => open(item)}
      style={homeCells[cell]}
    >
      <View style={styles.clippedArtwork}>
        <Artwork kind={item.artwork} />
      </View>
      <View style={[styles.highlightShade, compact && styles.compactShade]} />
      <View style={[styles.highlightCaption, compact && styles.compactCaption]}>
        <Copy
          lines={compact ? 2 : 1}
          style={[styles.highlightTitle, compact && styles.compactTitle]}
        >
          {item.title}
        </Copy>
        <Copy lines={1} style={styles.highlightMeta}>
          {mediaMetadata(item)}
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
}: Props) {
  const [livePaused, setLivePaused] = useState(false);
  const hero = items[0];
  if (!hero) {
    const channel = channels[0];
    if (channel) return <View style={{width: homeGrid.width, gap: 20}} testID="home-tv-only">
      <MetroTile id="home-program" label={`${fr.tvGuideTitle}, ${channel.name}`} onPress={() => guide(channel)} style={{width: homeGrid.width, height: 190}}>
        <Artwork kind={channel.artwork} />
        <View style={[styles.heroCaption, {backgroundColor: theme.colors.overlay}]}>
          <MetroIcon name="tv" size={36} /><View style={{gap: 5}}><Copy style={{fontSize: 28, fontWeight: '300'}}>{fr.tvGuideTitle}</Copy><Copy>{channel.name} · {channel.current}</Copy></View>
        </View>
      </MetroTile>
      <Copy>{fr.homeAddVideos}</Copy>
      <Button id="empty-extensions" title={fr.addService} onPress={extensions} />
    </View>;
    return (
      <EmptyState
        title={fr.emptyTitle}
        description={fr.emptySubtitle}
        action={extensions}
      />
    );
  }
  const highlights = items.slice(1, 4);
  const picks = items.slice(4, 6);
  const channel = channels[0];
  return (
    <TileLayer style={styles.dashboard}>
      <MetroTile
        id="hero"
        intent="content"
        label={`${fr.discover} ${hero.title}`}
        onPress={() => open(hero)}
        style={homeCells.hero}
      >
        <View style={styles.clippedArtwork}>
          <Artwork kind={hero.artwork} />
        </View>
        <View style={styles.resumeBadge}>
          <Copy style={styles.resumeBadgeText}>{fr.discover}</Copy>
        </View>
        <View style={styles.heroShade} />
        <View style={styles.heroCaption}>
          <MetroIcon name="play" size={28} />
          <View style={{ flex: 1 }}>
            <Copy lines={1} style={styles.heroTitle}>
              {hero.title}
            </Copy>
            <Copy lines={1} style={styles.heroEpisode}>
              {hero.episode ?? mediaMetadata(hero)}
            </Copy>
          </View>
        </View>
      </MetroTile>

      {picks.map((item, index) => (
        <Highlight
          key={item.key}
          item={item}
          open={open}
          compact
          cell={index === 0 ? 'pick0' : 'pick1'}
        />
      ))}
      {channel && (
        <MetroTile
          id="home-program"
          label={`${channel.current}, ${channel.name}, ${fr.fictionalProgram}`}
          onPress={() => guide(channel)}
          onFocused={() => setLivePaused(true)}
          onBlurred={() => setLivePaused(false)}
          style={[homeCells.program, styles.live]}
        >
          <LiveTile
            paused={!active || livePaused}
            front={
              <View style={styles.programFace}>
                <MetroIcon name="tv" size={48} />
                <View style={styles.programCopy}>
                  <Copy style={styles.programEyebrow}>{fr.homeOnNow}</Copy>
                  <Copy lines={1} style={styles.programTitle}>
                    {channel.current}
                  </Copy>
                  <Copy style={styles.programMeta}>
                    {channel.name} · {channel.start} — {channel.end}
                  </Copy>
                </View>
                <Copy style={styles.programAction}>{fr.guide}</Copy>
              </View>
            }
            back={
              <View style={styles.programFace}>
                <MetroIcon name="guide" size={48} />
                <View style={styles.programCopy}>
                  <Copy style={styles.programEyebrow}>{fr.homeUpNext}</Copy>
                  <Copy lines={1} style={styles.programTitle}>
                    {channel.next}
                  </Copy>
                  <Copy style={styles.programMeta}>{channel.name}</Copy>
                </View>
                <Copy style={styles.programAction}>{fr.guide}</Copy>
              </View>
            }
          />
        </MetroTile>
      )}
      {highlights.map((item, index) => (
        <Highlight
          key={item.key}
          item={item}
          open={open}
          cell={
            index === 0
              ? 'highlight0'
              : index === 1
              ? 'highlight1'
              : 'highlight2'
          }
        />
      ))}
    </TileLayer>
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
  programFace: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
    paddingHorizontal: 24,
  },
  programCopy: { flex: 1, gap: 6 },
  programEyebrow: { fontSize: 12, color: theme.colors.muted },
  programTitle: { fontSize: 29, lineHeight: 34, fontWeight: '300' },
  programMeta: { fontSize: 14, color: theme.colors.muted },
  programAction: { fontSize: 14, alignSelf: 'flex-end', marginBottom: 20 },
  compactCaption: { left: 12, right: 10, bottom: 10 },
  compactShade: { height: 74 },
  compactTitle: { fontSize: 16, lineHeight: 19 },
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
