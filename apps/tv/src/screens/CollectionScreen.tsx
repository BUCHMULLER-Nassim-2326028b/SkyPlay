import {ResultTile} from '../components/ResultTile';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import type {ViewToken} from 'react-native';
import type {MetadataWindow} from '../metadata/hooks';
import { FlatList, StyleSheet, View } from 'react-native';
import type { CatalogItem, CatalogQuery } from '@skyplay/plugin-sdk';
import { theme } from '@skyplay/metro-ui';
import { Button, Copy, EmptyState } from '../components/Primitives';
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
  sorts,
}: {
  sorts?: string[];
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
  const [sort, setSort] = useState<NonNullable<CatalogQuery['sort']>>(position.catalogSort && (!sorts || sorts.includes(position.catalogSort)) ? position.catalogSort : genre ? 'titre' : 'ajout');
  const [visible, setVisible] = useState<MetadataWindow>({start: 0, end: 6});
  const page = usePagedCatalog({mediaType: filter === 'all' ? undefined : filter === 'movies' ? 'movie' : 'series', genres: genre ? [genre] : undefined, sort}, true, serviceId, visible);
  const results = useMemo(
    () => {
      const local = items.filter(item => !item.addonId && (!serviceId || item.instanceId === serviceId));
      const eligible = filter === 'all' ? local : collectionItems(local, filter, genre);
      return [...eligible, ...page.items.filter(item => filter === 'all' || item.type === (filter === 'movies' ? 'movie' : 'series') || !!item.mediaTypes?.includes(filter === 'movies' ? 'movie' : 'series'))];
    },
    [items, filter, genre, page.items, serviceId],
  );
  const [viewport, setViewport] = useState(380);
  const slots = useMemo<Array<CatalogItem | null>>(() => !results.length && page.initialLoading ? Array.from({length: 6}, () => null) : page.loading && results.length ? [...results, null, null] : results, [results, page.initialLoading, page.loading]);
  const list = useRef<FlatList<CatalogItem | null>>(null);
  const offset = useRef(position.scrollOffset);
  const restored = useRef(false);
  const prefetched = useRef(new Set<string>());
  const live = useRef({results, filter, sort, page, position, open});
  live.current = {results, filter, sort, page, position, open};
  const openSlot = useCallback((item: CatalogItem) => live.current.open(item), []);
  const focusSlot = useCallback((index: number) => {
    const state = live.current;
    const item = state.results[index]; if (!item) return;
    state.position.focusId = item.key;
    const key = `${state.filter}:${state.sort}:${state.results.length}`;
    if (index >= state.results.length - 3 && state.page.hasMore && !state.page.loading && !state.page.initialLoading && !prefetched.current.has(key)) {
      prefetched.current.add(key); state.page.loadMore();
    }
  }, []);
  const onViewableItemsChanged = useRef(({viewableItems}: {viewableItems: ViewToken<CatalogItem | null>[]}) => {
    const indices = viewableItems.filter(item => item.isViewable && item.index !== null).map(item => item.index!);
    if (!indices.length) return;
    const start = Math.min(...indices); const end = Math.max(...indices) + 1;
    const keys = viewableItems.flatMap(item => item.isViewable && item.item ? [item.item.key] : []);
    setVisible(previous => previous.start === start && previous.end === end && previous.keys?.join() === keys.join() ? previous : {start, end, keys});
  }).current;
  const renderSlot = useCallback(({item, index}: {item: CatalogItem | null; index: number}) => <ResultTile item={item} index={index} width={184} height={342} artworkEnabled={index >= Math.max(0, visible.start - 4) && index < visible.end + 8} open={openSlot} focus={focusSlot} />, [openSlot, focusSlot, visible.start, visible.end]);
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
        {(['ajout', 'recent', 'note', 'titre'] as const).filter(value => !sorts || sorts.includes(value)).map(value => <Button key={value} id={`service-sort-${value}`} primary={sort === value} title={fr.catalogSorts[value]} onPress={() => {position.catalogSort = value; position.scrollOffset = 0; setSort(value); list.current?.scrollToOffset({offset: 0, animated: false});}} />)}
      </View>}
      <View style={{flex: 1, minHeight: 0}} onLayout={event => {const height = Math.round(event.nativeEvent.layout.height); if (height > 0) setViewport(height);}}>
        <FlatList<CatalogItem | null>
          style={{height: viewport, flex: 0}}
          ListEmptyComponent={!page.initialLoading ? <EmptyState title={fr.emptyTitle} description={fr.emptySubtitle} action={services} actionTitle={fr.exploreServices} /> : null}
          ref={list}
          data={slots}
          testID="collection-posters"
          horizontal
          initialNumToRender={6}
          maxToRenderPerBatch={4}
          windowSize={3}
          focusable={false}
          keyExtractor={(_, index) => `collection-slot-${index}`}
          showsHorizontalScrollIndicator={false}
          removeClippedSubviews={false}
          ItemSeparatorComponent={Separator}
          contentContainerStyle={{ padding: 8 }}
          onViewableItemsChanged={onViewableItemsChanged}
          onEndReached={() => {if (page.hasMore && !page.loading && !page.initialLoading && !page.failed.length) page.loadMore();}}
          onEndReachedThreshold={2}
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
          renderItem={renderSlot}
        />
      </View>
      {(page.loading || page.initialLoading) && <Copy>{page.initialLoading ? fr.searchLoading : fr.searchLoadingMore}</Copy>}
      {!!page.failed.length && <Button id="collection-retry" title={fr.retry} onPress={() => page.loadMore()} />}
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
