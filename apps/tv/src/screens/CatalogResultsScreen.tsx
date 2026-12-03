import React, { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import type { CatalogItem } from '@skyplay/plugin-sdk';
import { MetroTile, theme } from '@skyplay/metro-ui';
import { Button, Copy, MediaCard } from '../components/Primitives';
import { PhysicalSearchInput } from '../navigation/PhysicalSearchInput';
import { SearchKeyboard } from '../components/SearchKeyboard';
import { fr } from '../configuration/strings';
import type { HubPosition, MediaFilter } from '../navigation/rail';
import { searchCatalog } from './exploreCatalog';
import { searchSuggestions } from './searchSuggestions';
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
  const list = useRef<FlatList<CatalogItem>>(null);
  const initialOffset = useRef(position.scrollOffset);
  const restored = useRef(false);
  const prefetched = useRef(new Set<string>());
  const remotePage = useAddonSearch(query, enabled, mediaType === 'all' ? undefined : mediaType === 'movies' ? 'movie' : 'series', serviceId);
  const remoteResults = remotePage.items;
  const searchableItems = useMemo(() => [...new Map([...items.filter(item => !item.addonId && (!serviceId || item.instanceId === serviceId)), ...remoteResults].map(item => [item.key, item])).values()], [items, remoteResults, serviceId]);
  const results = useMemo(
    () => searchCatalog(searchableItems, query, mediaType),
    [searchableItems, query, mediaType],
  );
  const suggestions = useMemo(
    () =>
      searchSuggestions(
        items.filter(
          item =>
            (!serviceId || item.addonId === serviceId || item.instanceId === serviceId) &&
            (mediaType === 'all' || item.type === (mediaType === 'movies' ? 'movie' : 'series') || !!item.mediaTypes?.includes(mediaType === 'movies' ? 'movie' : 'series')),
        ),
        query,
      ),
    [items, query, mediaType, serviceId],
  );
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
          <Copy style={styles.count}>
            {fr.exploreResultCount(results.length)}
          </Copy>
          {results.length ? (
            <FlatList
            ListFooterComponent={remotePage.hasMore ? <Button id="search-more" title={remotePage.loading ? fr.addonBusy : fr.addonNext} onPress={() => remotePage.loadMore()} /> : null}
              ref={list}
              testID="explore-results"
              data={results}
              numColumns={4}
              initialNumToRender={8}
              maxToRenderPerBatch={4}
              windowSize={3}
              focusable={false}
              keyExtractor={item => item.key}
              removeClippedSubviews={false}
              showsVerticalScrollIndicator={false}
              ItemSeparatorComponent={Separator}
              contentContainerStyle={styles.grid}
              columnWrapperStyle={styles.row}
              getItemLayout={(_, row) => ({
                length: rowHeight,
                offset: 8 + row * rowHeight,
                index: row,
              })}
              initialScrollIndex={
                initialOffset.current > 0
                  ? Math.min(
                      Math.floor(initialOffset.current / rowHeight),
                      Math.ceil(results.length / 4) - 1,
                    )
                  : undefined
              }
              onContentSizeChange={() => {
                if (!restored.current) {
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
              renderItem={({ item, index }) => (
                <MediaCard
                  item={item}
                  portrait
                  style={styles.poster}
                  onPress={() => open(item)}
                  onFocused={() => {
                    const key = `${query}:${mediaType}:${results.length}`;
                    if (index >= results.length - 4 && remotePage.hasMore && !remotePage.loading && !prefetched.current.has(key)) {
                      prefetched.current.add(key); remotePage.loadMore();
                    }
                  }}
                />
              )}
            />
          ) : (
            <View style={styles.empty}>
              <Copy style={styles.emptyTitle}>
                {items.length ? fr.noResults : fr.emptyTitle}
              </Copy>
              <Copy style={styles.hint}>
                {items.length ? fr.searchHint : fr.emptySubtitle}
              </Copy>
            </View>
          )}
          {!results.length && remotePage.hasMore && <Button id="search-more" title={remotePage.loading ? fr.addonBusy : fr.addonNext} onPress={() => remotePage.loadMore()} />}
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
  results: { width: 808, flex: 1 },
  count: {
    fontSize: 14,
    color: theme.colors.muted,
    marginTop: 16,
    marginBottom: 10,
    paddingLeft: 8,
  },
  empty: { gap: 24, padding: 28, paddingTop: 56 },
  emptyTitle: { fontSize: 25, fontWeight: '300' },
  grid: { padding: 8, paddingBottom: 16 },
  row: { gap: 12 },
  poster: { width: posterWidth, height: posterHeight },
});
