import React from 'react';
import { View } from 'react-native';
import { theme } from '@skyplay/metro-ui';
import { Button, Copy, common } from '../components/Primitives';
import { fr } from '../configuration/strings';

export function SettingsScreen({
  reduced,
  debug,
  toggleMotion,
  toggleDebug,
  extensions,
}: {
  reduced: boolean;
  debug: boolean;
  toggleMotion: () => void;
  toggleDebug: () => void;
  extensions: () => void;
}) {
  return (
    <View>
      <Copy style={common.pageTitle}>{fr.settingsTitle}</Copy>
      <Copy style={common.subtitle}>{fr.version}</Copy>
      <View
        style={{ padding: 28, backgroundColor: theme.colors.surface, gap: 22 }}
      >
        <Copy style={{ fontSize: 24, fontWeight: '300' }}>
          {fr.reducedMotion}
        </Copy>
        <Button
          id="settings-motion"
          title={`${fr.reducedMotion} : ${reduced ? fr.on : fr.off}`}
          onPress={toggleMotion}
        />
        <Copy style={{ fontSize: 24, fontWeight: '300' }}>
          {fr.focusDebug}
        </Copy>
        <Button
          id="settings-debug"
          title={`${fr.focusDebug} : ${debug ? fr.on : fr.off}`}
          onPress={toggleDebug}
        />
        <Button
          id="settings-extensions"
          title={fr.extensions}
          onPress={extensions}
        />
      </View>
      <Copy style={{ marginTop: 26, color: theme.colors.dim }}>
        {fr.sessionNotice}
      </Copy>
    </View>
  );
}
