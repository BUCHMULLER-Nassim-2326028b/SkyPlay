import React, { useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import type { CatalogItem, CatalogQuery } from '@skyplay/plugin-sdk';
import { theme } from '@skyplay/metro-ui';
import { Button, Copy, EmptyState, MediaCard } from '../components/Primitives';
import {usePagedCatalog} from '../addons/usePagedCatalog';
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
  serviceId,
  serviceName,
}: {
  items: CatalogItem[];
  type?: CollectionType;
  serviceId?: string;
  serviceName?: string;
  genre?: string;
  position: HubPosition;
  open: (item: CatalogItem) => void;
  services: () => void;
}) {
  const [filter, setFilter] = useState<CollectionType | 'all'>(position.mediaType ?? type ?? 'all');
  const [sort, setSort] = useState<NonNullable<CatalogQuery['sort']>>(position.catalogSort ?? (genre ? 'titre' : 'ajout'));
  const page = usePagedCatalog({mediaType: filter === 'all' ? undefined : filter === 'movies' ? 'movie' : 'series', genres: genre ? [genre] : undefined, sort}, true, serviceId);
  const results = useMemo(
    () => {
      const local = items.filter(item => !item.addonId && (!serviceId || item.instanceId === serviceId));
      const eligible = filter === 'all' ? local : collectionItems(local, filter, genre);
      return [...eligible, ...page.items.filter(item => filter === 'all' || item.type === (filter === 'movies' ? 'movie' : 'series'))];
    },
    [items, filter, genre, page.items, serviceId],
  );
  const list = useRef<FlatList<CatalogItem>>(null);
  const offset = useRef(position.scrollOffset);
  const restored = useRef(false);
  const prefetched = useRef(new Set<string>());
  return (
    <View style={styles.page} testID="collection-screen">
      <View style={styles.heading}>
        <Copy style={styles.title}>
          {serviceName ?? (type === 'movies' ? fr.movies : fr.seriesPlural)} · {genre ?? fr.newReleases}
        </Copy>
        <Copy style={styles.count}>
          {fr.exploreResultCount(results.length)}
        </Copy>
      </View>
      {serviceId && <View style={styles.filters}>
        {(['all', 'movies', 'series'] as const).map(value => <Button key={value} id={`service-type-${value}`} primary={filter === value} title={value === 'all' ? fr.all : value === 'movies' ? fr.movies : fr.seriesPlural} onPress={() => {position.mediaType = value; position.scrollOffset = 0; setFilter(value); list.current?.scrollToOffset({offset: 0, animated: false});}} />)}
        <Button id="service-manage" title={fr.addonManageService} onPress={services} />
      </View>}
      {serviceId && <View style={styles.filters}>
        {(['ajout', 'recent', 'note', 'titre'] as const).map(value => <Button key={value} id={`service-sort-${value}`} primary={sort === value} title={fr.catalogSorts[value]} onPress={() => {position.catalogSort = value; position.scrollOffset = 0; setSort(value); list.current?.scrollToOffset({offset: 0, animated: false});}} />)}
      </View>}
      {results.length ? (
        <FlatList
          ref={list}
          data={results}
          testID="collection-posters"
          horizontal
          initialNumToRender={6}
          maxToRenderPerBatch={4}
          windowSize={3}
          focusable={false}
          keyExtractor={item => item.key}
          showsHorizontalScrollIndicator={false}
          removeClippedSubviews={false}
          ItemSeparatorComponent={Separator}
          contentContainerStyle={{ padding: 8 }}
          ListFooterComponent={page.hasMore ? <Button id="collection-more" title={page.loading ? fr.addonBusy : fr.addonNext} onPress={() => page.loadMore()} /> : null}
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
          renderItem={({ item, index }) => (
            <MediaCard item={item} portrait onPress={() => open(item)} onFocused={() => {
              position.focusId = item.key;
              const key = `${filter}:${sort}:${results.length}`;
              if (index >= results.length - 3 && page.hasMore && !page.loading && !prefetched.current.has(key)) {
                prefetched.current.add(key); page.loadMore();
              }
            }} />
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
      {!results.length && page.hasMore && <Button id="collection-more" title={page.loading ? fr.addonBusy : fr.addonNext} onPress={() => page.loadMore()} />}
      {!!page.failed.length && <Copy>{fr.addonError}</Copy>}
    </View>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, width: 1104, alignSelf: 'center' },
  filters: {flexDirection: 'row', gap: 12, marginBottom: 16},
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
