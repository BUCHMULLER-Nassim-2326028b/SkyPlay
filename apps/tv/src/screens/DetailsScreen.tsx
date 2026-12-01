import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { CatalogItem } from '@skyplay/plugin-sdk';
import { MetroTile, theme } from '@skyplay/metro-ui';
import { Artwork } from '../components/Artwork';
import { Button, Copy, Eyebrow, common } from '../components/Primitives';
import { fr } from '../configuration/strings';

export function DetailsScreen({
  item,
  favorite,
  toggleFavorite,
  available,
}: {
  item: CatalogItem;
  favorite: boolean;
  toggleFavorite: () => void;
  available: boolean;
}) {
  const [selectedSource, setSelectedSource] = useState(item.sources[0]?.id);
  const [showPreview, setShowPreview] = useState(false);
  return (
    <View testID="standalone-detail" style={styles.layout}>
      <View style={styles.art}>
        <Artwork kind={item.artwork} />
        <View style={styles.artFooter}>
          <Eyebrow>{fr.studioName}</Eyebrow>
          <Copy style={styles.artTitle}>{item.title.toLowerCase()}</Copy>
          <Copy style={styles.fiction}>{fr.fictitiousCreation}</Copy>
        </View>
      </View>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 24 }}
        removeClippedSubviews={false}
        focusable={false}
      >
        <Eyebrow>
          {item.type === 'movie'
            ? fr.movie.toUpperCase()
            : fr.series.toUpperCase()}{' '}
          · {fr.demonstration}
        </Eyebrow>
        <Copy style={styles.title}>{item.title}</Copy>
        <Copy style={styles.meta}>
          {item.year} · {item.durationMinutes} {fr.min} ·{' '}
          {item.genres.join(' / ')}
        </Copy>
        {item.episode && <Copy style={styles.episode}>{item.episode}</Copy>}
        <Copy style={styles.description}>{item.description}</Copy>
        <View style={[common.row, { marginBottom: 26 }]}>
          <Button
            id="detail-primary"
            title={fr.noPlayback}
            onPress={() => setShowPreview(value => !value)}
            primary
          />
          <Button
            id="detail-favorite"
            title={favorite ? `✓  ${fr.unfavorite}` : `＋  ${fr.favorite}`}
            onPress={toggleFavorite}
          />
        </View>
        <Copy style={{ fontSize: 20, marginBottom: 12 }}>{fr.sources}</Copy>
        {available ? (
          item.sources.map(source => (
            <MetroTile
              key={source.id}
              id={`source-${source.id}`}
              variant="control"
              label={`${source.label}, ${source.quality}, ${source.language}, ${fr.fictionalSource}`}
              onPress={() => {
                setSelectedSource(source.id);
                setShowPreview(true);
              }}
              selected={source.id === selectedSource}
              style={[
                styles.source,
                source.id === selectedSource && styles.selectedSource,
              ]}
            >
              <View style={styles.sourceRow}>
                <Copy>
                  {source.id === selectedSource ? '◉' : '○'} {source.label}
                </Copy>
                <Copy style={styles.sourceMeta}>
                  {source.quality} · {source.language.toUpperCase()} ·{' '}
                  {fr.demoBadge}
                </Copy>
              </View>
            </MetroTile>
          ))
        ) : (
          <Copy style={common.muted}>{fr.noSources}</Copy>
        )}
        <Copy style={styles.notice}>
          {showPreview ? fr.previewInfo : fr.sourceMock}
        </Copy>
      </ScrollView>
    </View>
  );
}
const styles = StyleSheet.create({
  layout: { flex: 1, flexDirection: 'row', gap: 48, paddingTop: 18 },
  art: { width: 365, height: 474, overflow: 'hidden' },
  artFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 26,
    backgroundColor: theme.colors.surface,
  },
  artTitle: { fontSize: 42, fontWeight: '200', marginVertical: 12 },
  fiction: { fontSize: 9, letterSpacing: 2, color: theme.colors.muted },
  title: { fontSize: 50, fontWeight: '200', marginTop: 14, marginBottom: 14 },
  meta: { color: theme.colors.muted, fontSize: 14, marginBottom: 14 },
  episode: { fontSize: 16, color: theme.colors.focus, marginBottom: 12 },
  description: {
    fontSize: 18,
    lineHeight: 29,
    color: theme.colors.muted,
    marginBottom: 25,
  },
  source: {
    height: 53,
    backgroundColor: theme.colors.surface,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
  },
  selectedSource: { borderLeftColor: theme.colors.accent },
  sourceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    height: 50,
  },
  sourceMeta: { fontSize: 12, color: theme.colors.muted },
  notice: {
    fontSize: 13,
    lineHeight: 21,
    color: theme.colors.dim,
    marginTop: 8,
  },
});
