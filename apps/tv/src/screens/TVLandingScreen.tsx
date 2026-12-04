import React from 'react';
import { View } from 'react-native';
import { MetroIcon, MetroTile, theme } from '@skyplay/metro-ui';
import { Copy } from '../components/Primitives';
import { fr } from '../configuration/strings';

export function TVLandingScreen({ open }: { open: () => void }) {
  return (
    <View style={{ width: 1104, alignSelf: 'center' }}>
      <MetroTile
        id="tv-entry"
        label={fr.tvOpen}
        onPress={open}
        style={{
          width: 1104,
          height: 350,
          backgroundColor: theme.colors.blue,
          padding: 38,
          justifyContent: 'space-between',
        }}
      >
        <MetroIcon name="tv" size={110} />
        <View style={{ gap: 8 }}>
          <Copy style={{ fontSize: 46, fontWeight: '200' }}>
            {fr.television}
          </Copy>
          <Copy style={{ fontSize: 20 }}>{fr.tvOpen}</Copy>
        </View>
      </MetroTile>
    </View>
  );
}
