import React, { useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import type { CatalogItem } from '@skyplay/plugin-sdk';
import { MetroIcon, MetroTile, theme } from '@skyplay/metro-ui';
import { Button, Copy, MediaCard } from '../components/Primitives';
import { fr } from '../configuration/strings';
import { libraryEntry, libraryItems } from './libraryModel';
import type {
  LibraryFilter,
  LibraryPosition,
  LibraryState,
} from './libraryModel';

const columns = 6;
const posterWidth = (1104 - 16 - (columns - 1) * 12) / columns;
const posterHeight = posterWidth * 1.5 + 66;
const rowHeight = posterHeight + 12;
const RowSeparator = () => <View style={{ height: 12 }} />;
const filters: readonly LibraryFilter[] = ['all', 'movies', 'series'];
const labels = {
  all: fr.libraryAll,
  movies: fr.movies,
  series: fr.seriesPlural,
};

export function LibraryScreen({
  items,
  activeItems,
  enabledAddonIds = [],
  state,
  open,
  browse,
  restoreFocus,
}: {
  items: CatalogItem[];
  activeItems: CatalogItem[];
  enabledAddonIds?: string[];
  state: LibraryState;
  open: (item: CatalogItem) => void;
  browse: () => void;
  restoreFocus: (id: string) => void;
}) {
  const [filter, setFilter] = useState(state.filter);
  const active = useMemo(
    () => new Map([...items.filter(item => item.addonId && enabledAddonIds.includes(item.addonId)), ...activeItems].map(item => [item.key, item])),
    [activeItems, items, enabledAddonIds],
  );
  const favorites = useMemo(
    () => items.map(item => active.get(item.key) ?? item),
    [items, active],
  );
  const results = useMemo(
    () => libraryItems(favorites, filter),
    [favorites, filter],
  );
  const changeFilter = (next: LibraryFilter) => {
    if (next === filter) return;
    state.filter = next;
    setFilter(next);
    restoreFocus(libraryEntry(favorites, state));
  };
  return (
    <View style={styles.page} testID="library-screen">
      <View style={styles.heading}>
        <Copy style={styles.title}>{fr.libraryTitle}</Copy>
        <Copy style={styles.session}>{fr.librarySession}</Copy>
      </View>
      {!items.length ? (
        <View style={styles.empty} testID="library-empty">
          <View style={styles.emptyCopy}>
            <MetroIcon name="library" size={62} />
            <Copy style={styles.emptyTitle}>{fr.libraryEmptyTitle}</Copy>
            <Copy style={styles.description}>{fr.libraryEmpty}</Copy>
          </View>
          <MetroTile
            id="library-browse"
            focusRole="action"
            label={fr.explore}
            onPress={browse}
            style={styles.discover}
          >
            <MetroIcon name="search" size={46} />
            <Copy style={styles.discoverTitle}>{fr.explore}</Copy>
            <Copy style={styles.discoverHint}>{fr.libraryDiscoverHint}</Copy>
          </MetroTile>
        </View>
      ) : (
        <>
          <View style={styles.filters}>
            {filters.map(value => (
              <MetroTile
                key={value}
                id={`library-filter-${value}`}
                focusRole="filter"
                variant="control"
                rememberFocus={false}
                registerFocus
                selected={filter === value}
                label={fr.libraryFilterCount(
                  labels[value],
                  libraryItems(favorites, value).length,
                )}
                onPress={() => changeFilter(value)}
                style={[styles.filter, filter === value && styles.selected]}
              >
                <Copy style={styles.filterText}>
                  {fr.libraryFilterCount(
                    labels[value],
                    libraryItems(favorites, value).length,
                  )}
                </Copy>
              </MetroTile>
            ))}
          </View>
          {results.length ? (
            <LibraryGrid
              key={filter}
              items={results}
              active={active}
              position={state.positions[filter]}
              open={open}
            />
          ) : (
            <View style={styles.filteredEmpty}>
              <Copy style={styles.emptyTitle}>
                {filter === 'movies' ? fr.libraryNoMovies : fr.libraryNoSeries}
              </Copy>
              <Copy style={styles.description}>{fr.libraryFilterEmpty}</Copy>
              <Button
                id="library-reset"
                title={fr.libraryShowAll}
                primary
                onPress={() => changeFilter('all')}
              />
            </View>
          )}
        </>
      )}
    </View>
  );
}

function LibraryGrid({
  items,
  active,
  position,
  open,
}: {
  items: CatalogItem[];
  active: ReadonlyMap<string, CatalogItem>;
  position: LibraryPosition;
  open: (item: CatalogItem) => void;
}) {
  const list = useRef<FlatList<CatalogItem>>(null);
  const restored = useRef(false);
  const offset = useRef(position.scrollOffset);
  return (
    <FlatList
      ref={list}
      testID="library-posters"
      data={items}
      keyExtractor={item => item.key}
      numColumns={columns}
      focusable={false}
      removeClippedSubviews={false}
      showsVerticalScrollIndicator={false}
      initialNumToRender={6}
      maxToRenderPerBatch={6}
      windowSize={3}
      contentContainerStyle={styles.grid}
      columnWrapperStyle={styles.row}
      ItemSeparatorComponent={RowSeparator}
      getItemLayout={(_, row) => ({
        length: rowHeight,
        offset: 8 + row * rowHeight,
        index: row,
      })}
      initialScrollIndex={
        offset.current > 0
          ? Math.min(
              Math.floor(offset.current / rowHeight),
              Math.ceil(items.length / columns) - 1,
            )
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
          position.scrollOffset = event.nativeEvent.contentOffset.y;
      }}
      scrollEventThrottle={100}
      renderItem={({ item }) => (
        <MediaCard
          item={item}
          portrait
          unavailable={!active.has(item.key)}
          style={styles.poster}
          onPress={() => open(item)}
          onFocused={() => {
            position.focusId = item.key;
          }}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  heading: {
    height: 78,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 24,
  },
  title: { fontSize: 40, fontWeight: '200' },
  session: { fontSize: 12, color: theme.colors.dim },
  empty: {
    margin: 8,
    marginTop: 16,
    flexDirection: 'row',
    gap: 32,
    alignItems: 'center',
  },
  emptyCopy: { flex: 1, gap: 18, padding: 28 },
  emptyTitle: { fontSize: 30, fontWeight: '300' },
  description: {
    fontSize: 18,
    lineHeight: 28,
    color: theme.colors.muted,
    maxWidth: 550,
  },
  discover: {
    width: 330,
    height: 248,
    backgroundColor: theme.colors.blue,
    padding: 28,
    marginRight: 8,
  },
  discoverTitle: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '300',
    marginTop: 24,
  },
  discoverHint: { fontSize: 14, lineHeight: 21, marginTop: 12 },
  filters: {
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: 8,
    marginBottom: 10,
  },
  filter: { height: 40, backgroundColor: theme.colors.surface },
  selected: { backgroundColor: theme.colors.blue },
  filterText: { fontSize: 15, paddingHorizontal: 18, paddingVertical: 9 },
  grid: { padding: 8, paddingBottom: 16 },
  row: { gap: 12 },
  poster: { width: posterWidth, height: posterHeight },
  filteredEmpty: { padding: 28, gap: 18 },
});
