import React, { useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { CatalogItem } from '@skyplay/plugin-sdk';
import { MetroTile, theme } from '@skyplay/metro-ui';
import { Artwork } from '../components/Artwork';
import { Copy, EmptyState } from '../components/Primitives';
import { fr } from '../configuration/strings';
import type { HubPosition } from '../navigation/rail';
import { genreCollections } from './collectionModel';
import type { CollectionType } from './collectionModel';

export function GenresScreen({
  items,
  type,
  choose,
  position,
  services,
}: {
  items: CatalogItem[];
  type: CollectionType;
  choose: (genre: string) => void;
  position: HubPosition;
  services: () => void;
}) {
  const genres = useMemo(() => genreCollections(items, type), [items, type]);
  const initialOffset = useRef(position.scrollOffset);
  return (
    <View style={styles.page} testID="genres-screen">
      <Copy style={styles.title}>
        {fr.genres} · {type === 'movies' ? fr.movies : fr.seriesPlural}
      </Copy>
      {genres.length ? (
        <ScrollView
          focusable={false}
          removeClippedSubviews={false}
          contentContainerStyle={styles.grid}
          contentOffset={{ x: 0, y: initialOffset.current }}
          onScroll={event => {
            position.scrollOffset = event.nativeEvent.contentOffset.y;
          }}
          scrollEventThrottle={100}
        >
          {genres.map(value => (
            <MetroTile
              key={value.genre}
              id={value.genre}
              label={value.genre}
              onPress={() => choose(value.genre)}
              style={styles.card}
            >
              <Artwork kind={value.cover.artwork} />
              <View style={styles.label}>
                <Copy style={styles.genre} lines={2}>
                  {value.genre}
                </Copy>
              </View>
            </MetroTile>
          ))}
        </ScrollView>
      ) : (
        <EmptyState
          title={fr.genres}
          description={fr.emptySubtitle}
          action={services}
        />
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, width: 1104, alignSelf: 'center' },
  title: { fontSize: 40, fontWeight: '200', height: 70, paddingHorizontal: 8 },
  grid: {
    padding: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingBottom: 16,
  },
  card: {
    width: (1088 - 5 * 12) / 6,
    height: 257,
    backgroundColor: theme.colors.surface,
  },
  label: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 14,
    backgroundColor: theme.colors.overlay,
  },
  genre: { fontSize: 21, fontWeight: '300' },
});
