import React, { useMemo, useRef } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import type { CatalogItem } from '@skyplay/plugin-sdk';
import { theme } from '@skyplay/metro-ui';
import { Copy, EmptyState, MediaCard } from '../components/Primitives';
import { fr } from '../configuration/strings';
import type { HubPosition } from '../navigation/rail';
import { collectionItems } from './collectionModel';
import type { CollectionType } from './collectionModel';

const Separator = () => <View style={{ width: 12 }} />;
export function CollectionScreen({
  items,
  type,
  genre,
  position,
  open,
  services,
}: {
  items: CatalogItem[];
  type: CollectionType;
  genre?: string;
  position: HubPosition;
  open: (item: CatalogItem) => void;
  services: () => void;
}) {
  const results = useMemo(
    () => collectionItems(items, type, genre),
    [items, type, genre],
  );
  const list = useRef<FlatList<CatalogItem>>(null);
  const offset = useRef(position.scrollOffset);
  const restored = useRef(false);
  return (
    <View style={styles.page} testID="collection-screen">
      <View style={styles.heading}>
        <Copy style={styles.title}>
          {type === 'movies' ? fr.movies : fr.seriesPlural} ·{' '}
          {genre ?? fr.newReleases}
        </Copy>
        <Copy style={styles.count}>
          {fr.exploreResultCount(results.length)}
        </Copy>
      </View>
      {results.length ? (
        <FlatList
          ref={list}
          data={results}
          testID="collection-posters"
          horizontal
          focusable={false}
          keyExtractor={item => item.key}
          showsHorizontalScrollIndicator={false}
          removeClippedSubviews={false}
          ItemSeparatorComponent={Separator}
          contentContainerStyle={{ padding: 8 }}
          getItemLayout={(_, index) => ({
            length: 196,
            offset: 8 + index * 196,
            index,
          })}
          initialScrollIndex={
            offset.current > 0
              ? Math.min(Math.floor(offset.current / 196), results.length - 1)
              : undefined
          }
          onContentSizeChange={() => {
            if (!restored.current) {
              restored.current = true;
              if (offset.current)
                list.current?.scrollToOffset({
                  offset: offset.current,
                  animated: false,
                });
            }
          }}
          onScroll={event => {
            if (restored.current)
              position.scrollOffset = event.nativeEvent.contentOffset.x;
          }}
          scrollEventThrottle={100}
          renderItem={({ item }) => (
            <MediaCard item={item} portrait onPress={() => open(item)} />
          )}
        />
      ) : (
        <EmptyState
          title={fr.emptyTitle}
          description={fr.emptySubtitle}
          action={services}
          actionTitle={fr.exploreServices}
        />
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, width: 1104, alignSelf: 'center' },
  heading: {
    height: 70,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  title: { fontSize: 32, fontWeight: '200' },
  count: { fontSize: 13, color: theme.colors.muted },
});
