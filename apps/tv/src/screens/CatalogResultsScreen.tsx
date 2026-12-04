import {ResultTile} from '../components/ResultTile';
import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import type {ViewToken} from 'react-native';
import type { CatalogItem } from '@skyplay/plugin-sdk';
import { MetroTile, theme } from '@skyplay/metro-ui';
import { Button, Copy } from '../components/Primitives';
import { PhysicalSearchInput } from '../navigation/PhysicalSearchInput';
import { SearchKeyboard } from '../components/SearchKeyboard';
import { fr } from '../configuration/strings';
import type { HubPosition, MediaFilter } from '../navigation/rail';
import { compareCatalogOrder, searchCatalog } from './exploreCatalog';
import { searchSuggestions } from './searchSuggestions';
import type {MetadataWindow} from '../metadata/hooks';
import {useAddonSearch} from '../addons/useAddonSearch';

const posterWidth = (808 - 16 - 3 * 12) / 4;
const posterHeight = posterWidth * 1.5 + 66;
const rowHeight = posterHeight + 12;
const Separator = () => <View style={{ height: 12 }} />;
const types: readonly MediaFilter[] = ['all', 'movies', 'series'];
const typeLabels = { all: fr.all, movies: fr.movies, series: fr.seriesPlural };
export function CatalogResultsScreen({
  items,
  position,
  open,
  restoreFocus,
  enabled,
  canInput,
  serviceId,
}: {
  items: CatalogItem[];
  position: HubPosition;
  open: (item: CatalogItem) => void;
  restoreFocus: () => void;
  enabled: boolean;
  canInput: () => boolean;
  serviceId?: string;
}) {
  const [query, setQuery] = useState(position.query);
  const [mediaType, setMediaType] = useState<MediaFilter>(
    position.mediaType ?? 'all',
  );
  const queryRef = useRef(query);
  const firstKey = useRef<View>(null);
  const list = useRef<FlatList<CatalogItem | null>>(null);
  const initialOffset = useRef(position.scrollOffset);
  const restored = useRef(false);
  const [viewportHeight, setViewportHeight] = useState(400);
  const requesting = useRef(false);
  const focusedIndex = useRef(-1);
  const [visible, setVisible] = useState<MetadataWindow>({start: 0, end: 8});
  const remotePage = useAddonSearch(query, enabled, mediaType === 'all' ? undefined : mediaType === 'movies' ? 'movie' : 'series', serviceId, visible);
  const deferredQuery = useDeferredValue(query);
  const remoteResults = remotePage.items;
  const localResults = useMemo(() => searchCatalog(items.filter(item => !item.addonId && (!serviceId || item.instanceId === serviceId)), deferredQuery, mediaType), [items, serviceId, deferredQuery, mediaType]);
  // Sort original catalogue identities once per page, never when TMDB translates a title.
  const originalRemote = remotePage.sourceItems ?? remoteResults;
  const orderedKeys = useMemo(() => [...new Map([...localResults, ...originalRemote].map(item => [item.key, item])).values()].sort(compareCatalogOrder).map(item => item.key), [localResults, originalRemote]);
  const results = useMemo(() => {
    const current = new Map([...localResults, ...remoteResults].map(item => [item.key, item]));
    return orderedKeys.flatMap(key => {const item = current.get(key); return item ? [item] : [];});
  }, [localResults, remoteResults, orderedKeys]);
  const suggestions = useMemo(
    () =>
      searchSuggestions(
        items.filter(
          item =>
            (!serviceId || item.addonId === serviceId || item.instanceId === serviceId) &&
            (mediaType === 'all' || item.type === (mediaType === 'movies' ? 'movie' : 'series') || !!item.mediaTypes?.includes(mediaType === 'movies' ? 'movie' : 'series')),
        ),
        deferredQuery,
      ),
    [items, deferredQuery, mediaType, serviceId],
  );
  const slots = useMemo<Array<CatalogItem | null>>(() => {
    if (remotePage.settling || (!results.length && remotePage.initialLoading)) return Array.from({length: 8}, () => null);
    return remotePage.loading && results.length ? [...results, null, null, null, null] : results;
  }, [results, remotePage.settling, remotePage.initialLoading, remotePage.loading]);
  const live = useRef({open, query, mediaType, results, remotePage});
  live.current = {open, query, mediaType, results, remotePage};
  const openSlot = useCallback((item: CatalogItem) => live.current.open(item), []);
  useEffect(() => {focusedIndex.current = -1; setVisible({start: 0, end: 8});}, [query, mediaType, serviceId]);
  const loadNext = useCallback(() => {
    const state = live.current;
    if (!enabled || requesting.current || !state.remotePage.hasMore || state.remotePage.loading || state.remotePage.initialLoading || state.remotePage.failed.length) return;
    requesting.current = true;
    Promise.resolve(state.remotePage.loadMore()).catch(() => {}).finally(() => {requesting.current = false;});
  }, [enabled]);
  const focusSlot = useCallback((index: number) => {
    focusedIndex.current = index;
    if (index >= live.current.results.length - 12) loadNext();
  }, [loadNext]);
  useEffect(() => {
    if (!results.length || remotePage.loading || remotePage.initialLoading) return;
    if (results.length < 8 || focusedIndex.current >= results.length - 12) loadNext();
  }, [results.length, remotePage.loading, remotePage.initialLoading, remotePage.hasMore, loadNext]);
  const onViewableItemsChanged = useRef(({viewableItems}: {viewableItems: ViewToken<CatalogItem | null>[]}) => {
    const indices = viewableItems.filter(item => item.isViewable && item.index !== null).map(item => item.index!);
    if (!indices.length) return;
    const start = Math.min(...indices);
    const end = Math.max(...indices) + 1;
    const keys = viewableItems.flatMap(item => item.isViewable && item.item ? [item.item.key] : []);
    setVisible(previous => previous.start === start && previous.end === end && previous.keys?.join() === keys.join() ? previous : {start, end, keys});
  }).current;
  useEffect(() => {if (visible.end >= results.length - 12 && results.length) loadNext();}, [visible.end, results.length, remotePage.loading, remotePage.hasMore, loadNext]);
  const renderSlot = useCallback(({item, index}: {item: CatalogItem | null; index: number}) => <ResultTile item={item} index={index} width={posterWidth} height={posterHeight} artworkEnabled={index >= Math.max(0, visible.start - 4) && index < visible.end + 8} open={openSlot} focus={focusSlot} />, [openSlot, focusSlot, visible.start, visible.end]);
  useEffect(() => {
    if (remotePage.initialLoading || !results.length || restored.current) return;
    const timer = setTimeout(() => {restored.current = true; if (initialOffset.current) list.current?.scrollToOffset({offset: initialOffset.current, animated: false});}, 0);
    return () => clearTimeout(timer);
  }, [remotePage.initialLoading, results.length]);
  const changeQuery = useCallback(
    (value: string) => {
      const next = value.slice(0, 80);
      if (next === queryRef.current) return;
      queryRef.current = next;
      position.query = next;
      position.scrollOffset = 0;
      initialOffset.current = 0;
      setQuery(next);
      list.current?.scrollToOffset({ offset: 0, animated: false });
    },
    [position],
  );
  const character = useCallback(
    (value: string) => changeQuery(queryRef.current + value),
    [changeQuery],
  );
  const space = useCallback(
    () => changeQuery(queryRef.current + ' '),
    [changeQuery],
  );
  const erase = useCallback(
    () => changeQuery(Array.from(queryRef.current).slice(0, -1).join('')),
    [changeQuery],
  );
  const choose = (value: string) => {
    // Transfer before a completion/clear action removes its own focused control.
    restoreFocus();
    firstKey.current?.requestTVFocus?.();
    changeQuery(value);
  };
  const physicalInsert = useCallback(
    (value: string) => {
      restoreFocus();
      firstKey.current?.requestTVFocus?.();
      character(value);
    },
    [restoreFocus, character],
  );
  const physicalErase = useCallback(() => {
    restoreFocus();
    firstKey.current?.requestTVFocus?.();
    erase();
  }, [restoreFocus, erase]);
  return (
    <PhysicalSearchInput
      enabled={enabled}
      canInput={canInput}
      insert={physicalInsert}
      erase={physicalErase}
    >
      <View testID="catalog-results-screen" style={styles.page}>
        <View style={styles.sidebar}>
          <Copy style={styles.keyboardTitle}>{fr.searchKeyboard}</Copy>
          <SearchKeyboard
            firstKey={firstKey}
            character={character}
            space={space}
            erase={erase}
          />
          <View style={styles.types} testID="search-types">
            {types.map(type => (
              <MetroTile
                key={type}
                id={`type-${type}`}
                variant="control"
                focusRole="filter"
                rememberFocus={false}
                registerFocus
                label={typeLabels[type]}
                selected={mediaType === type}
                style={[styles.type, mediaType === type && styles.selectedType]}
                onPress={() => {
                  if (type === mediaType) return;
                  position.mediaType = type;
                  position.scrollOffset = 0;
                  initialOffset.current = 0;
                  setMediaType(type);
                  list.current?.scrollToOffset({ offset: 0, animated: false });
                }}
              >
                <Copy style={styles.typeText}>{typeLabels[type]}</Copy>
              </MetroTile>
            ))}
          </View>
          <View style={styles.suggestions} testID="search-suggestions">
            <Copy style={styles.suggestionTitle}>
              {query.trim()
                ? fr.searchSuggestions
                : fr.searchDiscoverSuggestions}
            </Copy>
            {suggestions.map(value => (
              <MetroTile
                key={value}
                id={`search-suggestion-${encodeURIComponent(value)}`}
                variant="control"
                focusRole="filter"
                rememberFocus={false}
                registerFocus
                label={value}
                onPress={() => choose(value)}
                style={styles.suggestion}
              >
                <Copy lines={1} style={styles.suggestionText}>
                  {value}
                </Copy>
              </MetroTile>
            ))}
            {!suggestions.length && (
              <Copy style={styles.hint}>{fr.searchNoSuggestions}</Copy>
            )}
          </View>
        </View>
        <View style={styles.results}>
          <View style={styles.search} testID="search-query-bar">
            <View
              testID="search-query"
              focusable={false}
              accessible
              accessibilityRole="text"
              accessibilityLabel={fr.search}
              accessibilityValue={{ text: query }}
              style={styles.query}
            >
              <Copy
                lines={1}
                style={[styles.queryText, !query && styles.placeholder]}
              >
                {query || fr.searchPlaceholder}
              </Copy>
            </View>
            {!!query.length && (
              <MetroTile
                id="search-clear"
                variant="control"
                focusRole="filter"
                rememberFocus={false}
                registerFocus
                label={fr.clearSearch}
                onPress={() => choose('')}
                style={styles.clear}
              >
                <Copy style={styles.clearText}>{fr.clearSearch}</Copy>
              </MetroTile>
            )}
          </View>
          <View style={styles.status} accessibilityLiveRegion="polite"><Copy style={styles.count}>{remotePage.initialLoading ? fr.searchLoading : fr.exploreResultCount(results.length)}</Copy>{!remotePage.initialLoading && remotePage.loading && <Copy style={styles.loadingMore}>{fr.searchLoadingMore}</Copy>}</View>
          <View style={styles.viewport} onLayout={event => {const height = Math.round(event.nativeEvent.layout.height); if (height > 0) setViewportHeight(height);}}>
            <FlatList<CatalogItem | null>
              style={{height: viewportHeight, flex: 0}}
              ListEmptyComponent={!remotePage.initialLoading ? <View style={styles.empty}><Copy style={styles.emptyTitle}>{remotePage.failed.length ? fr.addonError : items.length ? fr.noResults : fr.emptyTitle}</Copy><Copy style={styles.hint}>{items.length ? fr.searchHint : fr.emptySubtitle}</Copy>{!!remotePage.failed.length && <Button id="search-retry" title={fr.retry} onPress={() => remotePage.loadMore()} />}</View> : null}
              ref={list}
              testID="explore-results"
              data={slots}
              numColumns={4}
              initialNumToRender={8}
              maxToRenderPerBatch={4}
              windowSize={3}
              focusable={false}
              keyExtractor={(_, index) => `result-slot-${index}`}
              removeClippedSubviews={false}
              showsVerticalScrollIndicator={false}
              onEndReached={loadNext}
              onEndReachedThreshold={2}
              onViewableItemsChanged={onViewableItemsChanged}
              ItemSeparatorComponent={Separator}
              contentContainerStyle={styles.grid}
              columnWrapperStyle={styles.row}
              getItemLayout={(_, row) => ({
                length: rowHeight,
                offset: 8 + row * rowHeight,
                index: row,
              })}
              initialScrollIndex={
                !remotePage.initialLoading && initialOffset.current > 0
                  ? Math.min(
                      Math.floor(initialOffset.current / rowHeight),
                      Math.max(0, Math.ceil(slots.length / 4) - 1),
                    )
                  : undefined
              }
              onContentSizeChange={() => {
                if (!restored.current && !remotePage.initialLoading && results.length) {
                  restored.current = true;
                  if (initialOffset.current)
                    list.current?.scrollToOffset({
                      offset: initialOffset.current,
                      animated: false,
                    });
                }
              }}
              onScroll={event => {
                if (restored.current)
                  position.scrollOffset = event.nativeEvent.contentOffset.y;
              }}
              scrollEventThrottle={100}
              renderItem={renderSlot}
            />
          </View>
          {!!remotePage.failed.length && <Copy>{fr.addonError}</Copy>}
        </View>
      </View>
    </PhysicalSearchInput>
  );
}
const styles = StyleSheet.create({
  page: {
    flex: 1,
    width: 1104,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 32,
  },
  sidebar: { width: 264, paddingTop: 10 },
  keyboardTitle: { height: 40, fontSize: 15, color: theme.colors.muted },
  types: { flexDirection: 'row', gap: 4, marginTop: 16 },
  type: { flex: 1, height: 36, backgroundColor: theme.colors.surface },
  selectedType: { backgroundColor: theme.colors.blue },
  typeText: { fontSize: 15, textAlign: 'center', paddingTop: 7 },
  suggestions: { marginTop: 16, gap: 4 },
  suggestionTitle: { fontSize: 14, color: theme.colors.dim, marginBottom: 6 },
  suggestion: { height: 32, justifyContent: 'center' },
  suggestionText: { fontSize: 17, paddingHorizontal: 8 },
  search: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 8,
  },
  query: { flex: 1, minWidth: 0, justifyContent: 'center' },
  queryText: { fontSize: 29, fontWeight: '300' },
  placeholder: { color: theme.colors.dim },
  clear: { height: 38, justifyContent: 'center', paddingHorizontal: 10 },
  clearText: { fontSize: 13, color: theme.colors.muted },
  hint: {
    fontSize: 17,
    lineHeight: 26,
    color: theme.colors.muted,
    maxWidth: 560,
  },
  results: { width: 808, flex: 1, minHeight: 0 },
  viewport: {flex: 1, minHeight: 0},
  status: {height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8},
  loadingMore: {fontSize: 14, color: theme.colors.dim},
  count: {
    fontSize: 14,
    color: theme.colors.muted,

    paddingLeft: 8,
  },
  empty: { gap: 24, padding: 28, paddingTop: 56 },
  emptyTitle: { fontSize: 25, fontWeight: '300' },
  grid: { padding: 8, paddingBottom: 16 },
  row: { gap: 12 },
  poster: { width: posterWidth, height: posterHeight },
});
