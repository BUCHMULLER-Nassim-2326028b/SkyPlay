import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { MetroTile, theme } from '@skyplay/metro-ui';
import type { PluginManifest } from '@skyplay/plugin-sdk';
import type {
  PluginInfo,
  PluginManager,
  PluginStatus,
} from '@skyplay/plugin-manager';
import { Button, Copy } from '../components/Primitives';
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
  available,
  add,
  initialTab = 'installed',
  initialId,
}: {
  manager: PluginManager;
  plugins: PluginInfo[];
  available: PluginManifest[];
  add: (id: string) => Promise<void>;
  initialTab?: 'installed' | 'available';
  initialId?: string;
}) {
  const [tab, setTab] = useState(initialTab);
  const [selected, setSelected] = useState(
    plugins.find(
      plugin =>
        plugin.instanceId === initialId || plugin.manifest.id === initialId,
    )?.manifest.id ??
      initialId ??
      plugins[0]?.manifest.id,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const busyRef = useRef(false);
  const installed = plugins.find(
    plugin => plugin.manifest.id === selected || plugin.instanceId === selected,
  );
  const choices =
    tab === 'installed'
      ? plugins.map(plugin => plugin.manifest)
      : available.filter(
          value =>
            !plugins.some(plugin => plugin.manifest.id === value.id) ||
            (busy && value.id === selected),
        );
  const manifest = choices.find(value => value.id === selected) ?? choices[0];
  const current = manifest
    ? plugins.find(plugin => plugin.manifest.id === manifest.id)
    : installed;
  const run = (action: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(false);
    action()
      .catch(() => setError(true))
      .finally(() => {
        busyRef.current = false;
        setBusy(false);
      });
  };
  return (
    <View style={styles.page} testID="service-manager">
      <Copy style={styles.title}>{fr.manageServices}</Copy>
      <View style={styles.tabs}>
        <Button
          id="extensions-installed"
          title={fr.installedServices}
          primary={tab === 'installed'}
          onPress={() => {
            setTab('installed');
            setSelected(plugins[0]?.manifest.id);
          }}
        />
        <Button
          id="extensions-available"
          title={fr.availableServices}
          primary={tab === 'available'}
          onPress={() => {
            setTab('available');
            setSelected(
              available.find(
                value =>
                  !plugins.some(plugin => plugin.manifest.id === value.id),
              )?.id,
            );
          }}
        />
      </View>
      <View style={styles.body}>
        <ScrollView
          style={styles.list}
          contentContainerStyle={{ gap: 10, padding: 6 }}
          focusable={false}
          removeClippedSubviews={false}
        >
          {choices.map(value => (
            <MetroTile
              key={value.id}
              id={`extension-${value.id}`}
              variant="control"
              label={value.name}
              selected={manifest?.id === value.id}
              onPress={() => setSelected(value.id)}
              style={[styles.row, manifest?.id === value.id && styles.selected]}
            >
              <Copy lines={1} style={styles.name}>
                {value.name}
              </Copy>
              <Copy style={styles.meta}>{fr.builtIn}</Copy>
            </MetroTile>
          ))}
          {!choices.length && (
            <Copy style={styles.description}>{fr.noAvailableServices}</Copy>
          )}
        </ScrollView>
        {manifest && (
          <View style={styles.detail}>
            <Copy style={styles.detailTitle}>{manifest.name}</Copy>
            <Copy style={styles.description}>{manifest.description}</Copy>
            <Copy style={styles.meta}>
              {manifest.author} · v{manifest.version} · {manifest.license}
            </Copy>
            <View style={styles.permissions}>
              <Copy style={styles.label}>{fr.permissions}</Copy>
              <Copy style={styles.description}>{fr.noPermissions}</Copy>
            </View>
            <Copy style={styles.description}>
              {current ? labels[current.status] : fr.availableServices}
            </Copy>
            {current ? (
              <Button
                id={`toggle-${current.instanceId}`}
                title={
                  busy
                    ? fr.initializing
                    : current.status === 'ready'
                    ? fr.disable
                    : current.status === 'error'
                    ? fr.retry
                    : fr.enable
                }
                primary={current.status !== 'ready'}
                onPress={() =>
                  run(() =>
                    manager.setEnabled(
                      current.instanceId,
                      current.status !== 'ready',
                    ),
                  )
                }
              />
            ) : (
              <Button
                id={`add-${manifest.id}`}
                title={busy ? fr.initializing : fr.addBuiltIn}
                primary
                onPress={() => {
                  setSelected(manifest.id);
                  run(async () => {
                    await add(manifest.id);
                    setSelected(manifest.id);
                    setTab('installed');
                  });
                }}
              />
            )}
          </View>
        )}
      </View>
      <Copy style={styles.notice}>{error ? fr.error : fr.builtInOnly}</Copy>
    </View>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, width: 1104, alignSelf: 'center' },
  title: { fontSize: 34, fontWeight: '200', marginBottom: 20 },
  tabs: { flexDirection: 'row', gap: 12, marginBottom: 22 },
  body: { flex: 1, flexDirection: 'row', gap: 28 },
  list: { width: 320, flexGrow: 0 },
  row: { height: 88, padding: 16, backgroundColor: theme.colors.surface },
  selected: { backgroundColor: theme.colors.accent },
  name: { fontSize: 20, fontWeight: '300' },
  meta: { fontSize: 11, color: theme.colors.dim, marginTop: 8 },
  detail: {
    flex: 1,
    padding: 26,
    backgroundColor: theme.colors.surface,
    gap: 16,
  },
  detailTitle: { fontSize: 32, fontWeight: '200' },
  description: { fontSize: 16, lineHeight: 24, color: theme.colors.muted },
  permissions: { gap: 8 },
  label: { fontSize: 18 },
  notice: { fontSize: 11, color: theme.colors.dim, marginTop: 16 },
});
