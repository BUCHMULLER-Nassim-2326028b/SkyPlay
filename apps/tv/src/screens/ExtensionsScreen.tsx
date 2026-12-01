import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { theme } from '@skyplay/metro-ui';
import type {
  PluginInfo,
  PluginManager,
  PluginStatus,
} from '@skyplay/plugin-manager';
import { Button, Copy, Eyebrow, common } from '../components/Primitives';
import { fr } from '../configuration/strings';

const labels: Record<PluginStatus, string> = {
  installed: fr.disabled,
  initializing: fr.initializing,
  ready: fr.enabled,
  disabled: fr.disabled,
  error: fr.pluginError,
};
export function ExtensionsScreen({
  manager,
  plugins,
}: {
  manager: PluginManager;
  plugins: PluginInfo[];
}) {
  const [busy, setBusy] = useState(false);
  return (
    <View>
      <Copy style={common.pageTitle}>{fr.extensionsTitle}</Copy>
      <Copy style={[common.subtitle, { color: theme.colors.focus }]}>
        {fr.installed} / {plugins.length}
      </Copy>
      {plugins.map(plugin => (
        <View key={plugin.instanceId} style={styles.panel}>
          <View style={styles.icon}>
            <Copy style={{ fontSize: 64, fontWeight: '200' }}>s.</Copy>
          </View>
          <View style={styles.info}>
            <Eyebrow>{fr.builtIn}</Eyebrow>
            <View style={styles.heading}>
              <Copy style={styles.name}>{plugin.manifest.name}</Copy>
              <Copy
                style={{
                  color:
                    plugin.status === 'ready'
                      ? theme.colors.accent
                      : theme.colors.muted,
                }}
              >
                {labels[plugin.status]}
              </Copy>
            </View>
            <Copy style={styles.description}>
              {plugin.manifest.description}
            </Copy>
            <Copy style={styles.meta}>
              {plugin.manifest.author} · v{plugin.manifest.version} ·{' '}
              {plugin.manifest.license}
            </Copy>
            <Copy style={styles.label}>{fr.capabilities}</Copy>
            <Copy style={styles.detail}>
              {plugin.manifest.capabilities.join('  /  ')}
            </Copy>
            <Copy style={styles.label}>{fr.permissions}</Copy>
            <Copy style={styles.detail}>{fr.noPermissions}</Copy>
            <View style={{ marginTop: 22 }}>
              <Button
                id={`toggle-${plugin.instanceId}`}
                title={
                  busy
                    ? fr.initializing
                    : plugin.status === 'ready'
                    ? fr.disable
                    : plugin.status === 'error'
                    ? fr.retry
                    : fr.enable
                }
                primary={plugin.status !== 'ready'}
                onPress={() => {
                  if (busy) {
                    return;
                  }
                  setBusy(true);
                  manager
                    .setEnabled(plugin.instanceId, plugin.status !== 'ready')
                    .finally(() => setBusy(false));
                }}
              />
            </View>
          </View>
        </View>
      ))}
      <Copy style={styles.footer}>{fr.pluginFooter}</Copy>
    </View>
  );
}
const styles = StyleSheet.create({
  panel: {
    backgroundColor: theme.colors.surface,
    flexDirection: 'row',
    padding: 22,
    gap: 30,
  },
  icon: {
    height: 132,
    width: 132,
    backgroundColor: theme.colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  info: { flex: 1 },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    marginBottom: 14,
  },
  name: { fontSize: 33, fontWeight: '300' },
  description: {
    fontSize: 17,
    color: theme.colors.muted,
    maxWidth: 700,
    lineHeight: 26,
  },
  meta: { color: theme.colors.dim, fontSize: 12, marginTop: 10 },
  label: { fontSize: 15, marginTop: 12, marginBottom: 5 },
  detail: { fontSize: 13, color: theme.colors.muted },
  footer: { fontSize: 13, color: theme.colors.dim, marginTop: 18 },
});
