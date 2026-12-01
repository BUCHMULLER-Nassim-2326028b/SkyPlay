import React, { useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import type { CatalogItem } from '@skyplay/plugin-sdk';
import { MetroTile, theme } from '@skyplay/metro-ui';
import {
  Button,
  Copy,
  EmptyState,
  MediaCard,
  common,
} from '../components/Primitives';
import { fr } from '../configuration/strings';
import type { HubPosition } from '../navigation/rail';

const RowSeparator = () => <View style={{ height: 12 }} />;
const searchable = (value: string) =>
  value
    .toLocaleLowerCase('fr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export function CatalogScreen({
  items,
  mode,
  open,
  extensions,
  position,
  browse,
  restoreFocus,
  inputRef,
  onSearchFocus,
  enabled = true,
}: {
  items: CatalogItem[];
  mode: 'movies' | 'series' | 'search' | 'library' | 'catalog';
  open: (item: CatalogItem) => void;
  extensions: () => void;
  position?: HubPosition;
  browse?: () => void;
  restoreFocus?: () => void;
  inputRef?: React.RefObject<TextInput | null>;
  onSearchFocus?: () => void;
  enabled?: boolean;
}) {
  const [query, setQuery] = useState(position?.query ?? '');
  const [genre, setGenre] = useState(position?.genre ?? fr.all);
  const listRef = useRef<FlatList<CatalogItem>>(null);
  const restored = useRef(false);
  const eligible = useMemo(
    () =>
      items.filter(item =>
        mode === 'movies'
          ? item.type === 'movie'
          : mode === 'series'
          ? item.type === 'series'
          : true,
      ),
    [items, mode],
  );
  const genres = useMemo(
    () =>
      [fr.all, ...new Set(eligible.flatMap(item => item.genres))].slice(0, 7),
    [eligible],
  );
  const results = useMemo(
    () =>
      eligible.filter(
        item =>
          (genre === fr.all || item.genres.includes(genre)) &&
          searchable(`${item.title} ${item.genres.join(' ')}`).includes(
            searchable(query),
          ),
      ),
    [eligible, genre, query],
  );
  const title = {
    movies: fr.filmsTitle,
    series: fr.seriesTitle,
    search: fr.searchTitle,
    library: fr.libraryTitle,
    catalog: fr.catalogTitle,
  }[mode];
  return (
    <View style={{ flex: 1 }}>
      <Copy style={common.pageTitle}>{title}</Copy>
      {mode === 'search' ? (
        <TextInput
          ref={inputRef}
          testID="search-input"
          focusable={enabled}
          editable={enabled}
          onFocus={onSearchFocus}
          accessibilityLabel={fr.search}
          placeholder={fr.searchPlaceholder}
          placeholderTextColor={theme.colors.dim}
          value={query}
          onChangeText={value => {
            setQuery(value);
            if (position) {
              position.query = value;
              position.scrollOffset = 0;
            }
          }}
          style={styles.input}
          autoCorrect={false}
        />
      ) : (
        <Copy style={common.subtitle}>
          {mode === 'library'
            ? fr.sessionNotice
            : fr.demoCatalogSummary(eligible.length)}
        </Copy>
      )}
      {mode === 'catalog' && (
        <MetroTile
          id="catalog-extensions"
          label={fr.extensions}
          onPress={extensions}
          style={styles.provider}
        >
          <Copy style={{ fontSize: 21, fontWeight: '300' }}>
            ＋ {fr.extensions} →
          </Copy>
        </MetroTile>
      )}
      {eligible.length === 0 ? (
        <EmptyState
          title={mode === 'library' ? fr.libraryTitle : fr.emptyTitle}
          description={mode === 'library' ? fr.libraryEmpty : fr.emptySubtitle}
          action={mode === 'library' ? browse : extensions}
          actionId={mode === 'library' ? 'library-browse' : undefined}
          actionTitle={mode === 'library' ? fr.explore : undefined}
        />
      ) : (
        <>
          <View style={styles.filters}>
            {genres.map(label => (
              <MetroTile
                key={label}
                id={`genre-${label}`}
                variant="control"
                focusRole="filter"
                rememberFocus={false}
                registerFocus
                label={label}
                onPress={() => {
                  setGenre(label);
                  if (position) {
                    position.genre = label;
                    position.scrollOffset = 0;
                  }
                  listRef.current?.scrollToOffset({
                    offset: 0,
                    animated: false,
                  });
                }}
                selected={genre === label}
                style={[styles.filter, genre === label && styles.activeFilter]}
              >
                <Copy
                  style={{
                    fontSize: 14,
                    textAlign: 'center',
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                  }}
                >
                  {label}
                </Copy>
              </MetroTile>
            ))}
          </View>
          {results.length ? (
            <FlatList
              ref={listRef}
              key={mode}
              testID="catalog-list"
              data={results}
              keyExtractor={item => item.key}
              numColumns={4}
              // Horizontal camera motion must not detach the native focused cell.
              removeClippedSubviews={false}
              getItemLayout={(_data, row) => ({
                length: 190,
                offset: 6 + row * 190,
                index: row,
              })}
              initialScrollIndex={
                position && position.scrollOffset > 0
                  ? Math.min(
                      Math.floor(position.scrollOffset / 190),
                      Math.max(0, Math.ceil(results.length / 4) - 1),
                    )
                  : undefined
              }
              onContentSizeChange={() => {
                if (!restored.current) {
                  restored.current = true;
                  if (position?.scrollOffset) {
                    listRef.current?.scrollToOffset({
                      offset: position.scrollOffset,
                      animated: false,
                    });
                  }
                }
              }}
              onScroll={event => {
                if (position) {
                  position.scrollOffset = event.nativeEvent.contentOffset.y;
                }
              }}
              scrollEventThrottle={100}
              contentContainerStyle={{
                paddingTop: 10,
                paddingHorizontal: 8,
                paddingBottom: 16,
              }}
              columnWrapperStyle={{ gap: 12 }}
              ItemSeparatorComponent={RowSeparator}
              renderItem={({ item }) => (
                <MediaCard wide item={item} onPress={() => open(item)} />
              )}
            />
          ) : (
            <View>
              <Copy style={common.subtitle}>{fr.noResults}</Copy>
              <Button
                id={`${mode}-reset-filters`}
                title={fr.clearFilters}
                onPress={() => {
                  restoreFocus?.();
                  setGenre(fr.all);
                  setQuery('');
                  if (position) {
                    position.genre = fr.all;
                    position.query = '';
                    position.scrollOffset = 0;
                  }
                }}
              />
            </View>
          )}
        </>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  input: {
    fontFamily: theme.typography.family,
    height: 52,
    borderBottomWidth: 2,
    borderBottomColor: theme.colors.accent,
    color: theme.colors.text,
    fontSize: 22,
    marginBottom: 20,
    paddingHorizontal: 12,
    backgroundColor: theme.colors.surface,
  },
  filters: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  filter: { height: 42, backgroundColor: theme.colors.surface },
  activeFilter: { backgroundColor: theme.colors.accent },
  provider: {
    height: 58,
    width: 350,
    padding: 12,
    backgroundColor: theme.colors.surface,
    marginBottom: 18,
  },
});
