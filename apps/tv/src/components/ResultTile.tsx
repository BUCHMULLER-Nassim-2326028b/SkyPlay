import React from 'react';
import {StyleSheet, View} from 'react-native';
import {MetroTile, theme} from '@skyplay/metro-ui';
import type {CatalogItem} from '@skyplay/plugin-sdk';
import {Artwork, ArtworkScope} from './Artwork';
import {Copy} from './Primitives';
import {mediaMetadata} from './mediaMetadata';
import {fr} from '../configuration/strings';

/** A persistent grid cell: loading only replaces its content, never its geometry. */
export const ResultTile = React.memo(function ResultTileView({item, index, width, height, open, focus, artworkEnabled = true}: {
  artworkEnabled?: boolean; item: CatalogItem | null; index: number; width: number; height: number;
  open: (item: CatalogItem) => void; focus: (index: number) => void;
}) {
  return <View style={{width, height}} importantForAccessibility={item ? 'auto' : 'no-hide-descendants'}>
    <MetroTile id={item?.key ?? `result-loading-${index}`} label={item ? `${item.title}, ${mediaMetadata(item)}` : fr.searchLoading} focusable={!!item} rememberFocus={!!item} registerFocus={!!item} intent="content" onPress={() => {if (item) open(item);}} onFocused={() => {if (item) focus(index);}} style={styles.tile}>
      <View style={styles.image}>{item ? <ArtworkScope value={artworkEnabled}><Artwork kind={item.artwork} /></ArtworkScope> : <View testID="result-skeleton" style={styles.skeletonImage} />}</View>
      <View style={styles.caption}>{item ? <><Copy lines={2} style={styles.title}>{item.title}</Copy><Copy lines={1} style={styles.meta}>{mediaMetadata(item)}</Copy></> : <><View style={styles.skeletonTitle} /><View style={styles.skeletonMeta} /></>}</View>
    </MetroTile>
  </View>;
});
const styles = StyleSheet.create({
  tile: {width: '100%', height: '100%'}, image: {flex: 1, overflow: 'hidden'},
  skeletonImage: {flex: 1, backgroundColor: theme.colors.surface},
  caption: {height: 66, paddingHorizontal: 12, justifyContent: 'center', gap: 5, backgroundColor: theme.colors.overlay},
  title: {fontSize: 17, fontWeight: '300'}, meta: {fontSize: 11, lineHeight: 15, color: theme.colors.muted},
  skeletonTitle: {width: '78%', height: 12, backgroundColor: theme.colors.surfaceLight},
  skeletonMeta: {width: '48%', height: 8, backgroundColor: theme.colors.surface},
});
