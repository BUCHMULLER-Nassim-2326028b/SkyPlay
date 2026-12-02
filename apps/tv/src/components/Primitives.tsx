import {mediaMetadata} from './mediaMetadata';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { StyleProp, TextStyle, ViewStyle } from 'react-native';
import { MetroTile, theme } from '@skyplay/metro-ui';
import type { CatalogItem } from '@skyplay/plugin-sdk';
import { Artwork } from './Artwork';
import { fr } from '../configuration/strings';

export function Copy({
  children,
  style,
  lines,
}: React.PropsWithChildren<{ style?: StyleProp<TextStyle>; lines?: number }>) {
  const flattened = StyleSheet.flatten(style);
  const weight = Number(flattened?.fontWeight ?? 400);
  const family =
    weight <= 200
      ? theme.typography.thin
      : weight <= 300
      ? theme.typography.light
      : weight >= 500
      ? theme.typography.medium
      : theme.typography.family;
  return (
    <Text
      numberOfLines={lines}
      style={[styles.text, style, { fontFamily: family, fontWeight: 'normal' }]}
    >
      {children}
    </Text>
  );
}
export function Eyebrow({ children }: React.PropsWithChildren) {
  return <Copy style={styles.eyebrow}>{children}</Copy>;
}
export function Button({
  id,
  title,
  onPress,
  primary = false,
  style,
  rememberFocus = true,
}: {
  id: string;
  title: string;
  onPress: () => void;
  primary?: boolean;
  style?: StyleProp<ViewStyle>;
  rememberFocus?: boolean;
}) {
  return (
    <MetroTile
      id={id}
      variant="control"
      rememberFocus={rememberFocus}
      registerFocus
      label={title}
      onPress={onPress}
      style={[styles.button, primary && styles.primary, style]}
    >
      <Copy style={styles.buttonText}>{title}</Copy>
    </MetroTile>
  );
}
export function MediaCard({
  item,
  onPress,
  id,
  wide = false,
  portrait = false,
  onFocused,
  style,
  unavailable = false,
}: {
  item: CatalogItem;
  onPress: () => void;
  id?: string;
  wide?: boolean;
  portrait?: boolean;
  onFocused?: () => void;
  style?: StyleProp<ViewStyle>;
  unavailable?: boolean;
}) {
  return (
    <MetroTile
      id={id ?? item.key}
      intent="content"
      label={`${item.title}, ${item.year}, ${
        item.type === 'movie' ? fr.movie : fr.series
      }${unavailable ? `, ${fr.libraryUnavailable}` : ''}`}
      onPress={onPress}
      onFocused={onFocused}
      style={[
        styles.mediaCard,
        wide && styles.wide,
        portrait && styles.portrait,
        style,
      ]}
    >
      <View style={styles.cardArtwork}>
        <Artwork kind={item.artwork} />
        {unavailable && (
          <View style={styles.unavailable}>
            <Copy style={styles.unavailableText} lines={2}>
              {fr.libraryUnavailable}
            </Copy>
          </View>
        )}
      </View>
      <View style={[styles.cardText, portrait && styles.posterText]}>
        <Copy
          style={[styles.cardTitle, portrait && styles.posterTitle]}
          lines={portrait ? 2 : 1}
        >
          {item.title}
        </Copy>
        <Copy lines={1} style={styles.cardMeta}>
          {mediaMetadata(item)}
        </Copy>
      </View>
    </MetroTile>
  );
}
export function EmptyState({
  title,
  description,
  action,
  actionId = 'empty-extensions',
  actionTitle = fr.extensions,
}: {
  title: string;
  description: string;
  action?: () => void;
  actionId?: string;
  actionTitle?: string;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptySymbol}>
        <Copy style={{ fontSize: 44, color: theme.colors.accent }}>＋</Copy>
      </View>
      <Copy style={styles.emptyTitle}>{title}</Copy>
      <Copy style={styles.emptyDescription}>{description}</Copy>
      {action && (
        <Button id={actionId} title={actionTitle} onPress={action} primary />
      )}
    </View>
  );
}
export const common = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  pageTitle: { fontSize: 46, fontWeight: '200', marginBottom: 8 },
  subtitle: { color: theme.colors.muted, fontSize: 16, marginBottom: 26 },
  sectionTitle: { fontSize: 22, fontWeight: '300' },
  muted: { color: theme.colors.muted },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
});
const styles = StyleSheet.create({
  text: {
    color: theme.colors.text,
    fontSize: 16,
    fontFamily: theme.typography.family,
    includeFontPadding: false,
  },
  eyebrow: {
    fontSize: 11,
    letterSpacing: 2,
    color: theme.colors.muted,
    fontWeight: '500',
  },
  button: {
    height: 48,
    minWidth: 170,
    paddingHorizontal: 2,
    backgroundColor: theme.colors.surfaceLight,
    alignSelf: 'flex-start',
  },
  primary: { backgroundColor: theme.colors.accent },
  buttonText: {
    paddingHorizontal: 20,
    textAlignVertical: 'center',
    paddingTop: 13,
    fontSize: 16,
  },
  mediaCard: {
    width: 220.8,
    height: 140,
    backgroundColor: theme.colors.surface,
  },
  wide: { width: 263, height: 178 },
  portrait: { width: 184, height: 342 },
  posterText: { height: 66, paddingHorizontal: 12 },
  posterTitle: { fontSize: 16, lineHeight: 20 },
  cardArtwork: { flex: 1, overflow: 'hidden' },
  unavailable: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    padding: 8,
    backgroundColor: theme.colors.overlay,
  },
  unavailableText: { fontSize: 12, color: theme.colors.muted },
  cardText: {
    height: 62,
    paddingHorizontal: 14,
    justifyContent: 'center',
    gap: 3,
    backgroundColor: theme.colors.overlay,
  },
  cardTitle: { fontSize: 18, lineHeight: 23, fontWeight: '300' },
  cardMeta: { fontSize: 11, lineHeight: 15, color: theme.colors.muted },
  empty: { paddingTop: 48, alignItems: 'flex-start', maxWidth: 800, gap: 18 },
  emptySymbol: {
    width: 76,
    height: 76,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 42, fontWeight: '200' },
  emptyDescription: {
    fontSize: 19,
    lineHeight: 30,
    color: theme.colors.muted,
    maxWidth: 700,
  },
});
