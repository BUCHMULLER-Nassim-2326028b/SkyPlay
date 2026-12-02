import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Channel } from '@skyplay/plugin-sdk';
import { MetroTile, theme } from '@skyplay/metro-ui';
import { Artwork } from '../components/Artwork';
import { Button, Copy, EmptyState, common } from '../components/Primitives';
import { fr } from '../configuration/strings';

export function LiveScreen({
  channels,
  guide,
  extensions,
  onGuide,
}: {
  channels: Channel[];
  guide: boolean;
  extensions: () => void;
  onGuide?: () => void;
}) {
  const [selected, setSelected] = useState<string>();
  return (
    <View>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Copy style={common.pageTitle}>{guide ? fr.guide : fr.liveTitle}</Copy>
        {!guide && onGuide && (
          <Button
            id="live-guide"
            title={fr.guide}
            onPress={onGuide}
            style={{ height: 44 }}
          />
        )}
      </View>
      <Copy style={common.subtitle}>{fr.liveDemo}</Copy>
      {channels.length === 0 ? (
        <EmptyState
          title={fr.emptyTitle}
          description={fr.emptySubtitle}
          action={extensions}
        />
      ) : guide ? (
        <View>
          <View style={styles.guideHeader}>
            <Copy style={{ width: 200 }}>{fr.channels}</Copy>
            <Copy style={{ flex: 1 }}>{fr.fictionalProgram}</Copy>
            <Copy style={{ width: 300 }}>{fr.next.toUpperCase()}</Copy>
          </View>
          {channels.map(channel => (
            <MetroTile
              key={channel.key}
              id={channel.key}
              label={`${channel.name}, ${channel.current}`}
              variant="control"
              onPress={() => setSelected(channel.key)}
              style={styles.guideRow}
            >
              <View style={styles.guideInner}>
                <Copy style={{ width: 200, fontSize: 22 }}>
                  {String(channel.number).padStart(2, '0')} {channel.name}
                </Copy>
                <View style={{ flex: 1 }}>
                  <Copy style={{ fontSize: 22 }}>{channel.current}</Copy>
                  <Copy style={styles.time}>
                    {channel.start} — {channel.end}
                  </Copy>
                </View>
                <Copy style={{ width: 300, color: theme.colors.muted }}>
                  {channel.next}
                </Copy>
              </View>
            </MetroTile>
          ))}
        </View>
      ) : (
        <View style={common.row}>
          {channels.map(channel => (
            <MetroTile
              key={channel.key}
              id={channel.key}
              label={`${channel.name}, ${channel.current}, ${fr.fictionalChannel}`}
              onPress={() => setSelected(channel.key)}
              style={styles.channel}
            >
              <Artwork kind={channel.artwork} />
              <View style={styles.channelTop}>
                <Copy style={{ fontSize: 34, fontWeight: '200' }}>
                  {String(channel.number).padStart(2, '0')}
                </Copy>
                <Copy style={{ fontSize: 10, letterSpacing: 2 }}>
                  {fr.demoBadge}
                </Copy>
              </View>
              <View style={styles.caption}>
                <Copy
                  style={{ fontSize: 30, fontWeight: '300', marginBottom: 15 }}
                >
                  {channel.name}
                </Copy>
                <Copy>{channel.current}</Copy>
                <Copy style={styles.time}>
                  {channel.start} — {channel.end}
                </Copy>
                <Copy
                  style={{
                    fontSize: 12,
                    marginTop: 15,
                    color: theme.colors.muted,
                  }}
                >
                  {fr.next} · {channel.next}
                </Copy>
              </View>
            </MetroTile>
          ))}
        </View>
      )}
      {selected && (
        <View style={styles.notice}>
          <Copy>{fr.previewInfo}</Copy>
        </View>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  channel: { width: 360, height: 330 },
  channelTop: {
    position: 'absolute',
    top: 20,
    left: 22,
    right: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  caption: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 24,
    backgroundColor: theme.colors.surface,
  },
  time: { fontSize: 12, color: theme.colors.focus, marginTop: 10 },
  guideHeader: {
    flexDirection: 'row',
    padding: 20,
    backgroundColor: theme.colors.surfaceLight,
  },
  guideRow: {
    height: 100,
    backgroundColor: theme.colors.surface,
    marginTop: 10,
  },
  guideInner: {
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  notice: { backgroundColor: theme.colors.surface, padding: 20, marginTop: 20 },
});
