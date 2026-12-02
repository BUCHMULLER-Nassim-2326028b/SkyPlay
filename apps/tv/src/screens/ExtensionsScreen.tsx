import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { MetroTile, theme } from '@skyplay/metro-ui';
import type { InstalledAddon, PluginManifest } from '@skyplay/plugin-sdk';
import type {
  PluginInfo,
  PluginManager,
  PluginStatus,
} from '@skyplay/plugin-manager';
import { Button, Copy } from '../components/Primitives';
import { fr } from '../configuration/strings';

type ServiceChoice =
  | {
      kind: 'plugin';
      key: string;
      manifest: PluginManifest;
      plugin?: PluginInfo;
    }
  | {
      kind: 'addon';
      key: string;
      addon: InstalledAddon;
    };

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
  installedAddons,
  add,
  setAddonEnabled,
  openAddonCatalog,
  initialTab = 'installed',
  initialId,
  openAddons,
}: {
  manager: PluginManager;
  plugins: PluginInfo[];
  available: PluginManifest[];
  installedAddons: InstalledAddon[];
  add: (id: string) => Promise<void>;
  setAddonEnabled: (id: string, enabled: boolean) => Promise<void>;
  openAddonCatalog: (id: string) => void;
  initialTab?: 'installed' | 'available';
  initialId?: string;
  openAddons?: () => void;
}) {
  const [tab, setTab] = useState(initialTab);
  const [selected, setSelected] = useState(
    (() => {
      const plugin = plugins.find(
        value =>
          value.instanceId === initialId || value.manifest.id === initialId,
      );
      if (plugin) return `plugin:${plugin.manifest.id}`;
      if (installedAddons.some(value => value.id === initialId))
        return `addon:${initialId}`;
      if (initialId) return `plugin:${initialId}`;
      return installedAddons[0]
        ? `addon:${installedAddons[0].id}`
        : plugins[0]
        ? `plugin:${plugins[0].manifest.id}`
        : undefined;
    })(),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const busyRef = useRef(false);
  const installedChoices: ServiceChoice[] = [
    ...installedAddons.map(addon => ({
      kind: 'addon' as const,
      key: `addon:${addon.id}`,
      addon,
    })),
    ...plugins.map(plugin => ({
      kind: 'plugin' as const,
      key: `plugin:${plugin.manifest.id}`,
      manifest: plugin.manifest,
      plugin,
    })),
  ];
  const availableChoices: ServiceChoice[] = available
    .filter(
      value => !plugins.some(plugin => plugin.manifest.id === value.id),
    )
    .map(manifest => ({
      kind: 'plugin' as const,
      key: `plugin:${manifest.id}`,
      manifest,
    }));
  const choices =
    tab === 'installed' ? installedChoices : availableChoices;
  const current =
    choices.find(value => value.key === selected) ?? choices[0];
  const currentPlugin =
    current?.kind === 'plugin' ? current.plugin : undefined;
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
        {openAddons && (
          <Button
            id="extensions-packages"
            title={fr.addonManager}
            onPress={openAddons}
          />
        )}
        <Button
          id="extensions-installed"
          title={fr.installedServices}
          primary={tab === 'installed'}
          onPress={() => {
            setTab('installed');
            setSelected(installedChoices[0]?.key);
          }}
        />
        <Button
          id="extensions-available"
          title={fr.availableServices}
          primary={tab === 'available'}
          onPress={() => {
            setTab('available');
            setSelected(availableChoices[0]?.key);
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
          {choices.map(choice => {
            const id =
              choice.kind === 'plugin'
                ? choice.manifest.id
                : choice.addon.id;
            const name =
              choice.kind === 'plugin'
                ? choice.manifest.name
                : choice.addon.name;
            const description =
              choice.kind === 'plugin'
                ? fr.builtIn
                : `${fr.addonService} · ${
                    fr.addonCategories[choice.addon.category]
                  }`;
            return (
              <MetroTile
                key={choice.key}
                id={`extension-${choice.kind === 'addon' ? 'addon-' : ''}${id}`}
                variant="control"
                label={name}
                selected={current?.key === choice.key}
                onPress={() => setSelected(choice.key)}
                style={[
                  styles.row,
                  current?.key === choice.key && styles.selected,
                ]}
              >
                <Copy lines={1} style={styles.name}>
                  {name}
                </Copy>
                <Copy style={styles.meta}>{description}</Copy>
              </MetroTile>
            );
          })}
          {!choices.length && (
            <Copy style={styles.description}>{fr.noAvailableServices}</Copy>
          )}
        </ScrollView>
        {current && (
          <View style={styles.detail}>
            {current.kind === 'addon' ? (
              <>
                <Copy style={styles.detailTitle}>{current.addon.name}</Copy>
                <Copy style={styles.description}>
                  {fr.addonService} ·{' '}
                  {fr.addonCategories[current.addon.category]}
                </Copy>
                <Copy style={styles.meta}>
                  {current.addon.id} · v{current.addon.version} ·{' '}
                  {current.addon.license}
                </Copy>
                <View style={styles.permissions}>
                  <Copy style={styles.label}>{fr.addonDomainsHeading}</Copy>
                  <Copy style={styles.description}>
                    {current.addon.domains.join('\n')}
                  </Copy>
                </View>
                <Copy style={styles.description}>{fr.addonReview}</Copy>
                <Copy style={styles.description}>
                  {current.addon.enabled ? fr.enabled : fr.disabled}
                </Copy>
                <Button
                  id={`toggle-addon-${current.addon.id}`}
                  title={
                    busy
                      ? fr.initializing
                      : current.addon.enabled
                      ? fr.addonDisable
                      : fr.addonEnable
                  }
                  primary={!current.addon.enabled}
                  onPress={() =>
                    run(() =>
                      setAddonEnabled(
                        current.addon.id,
                        !current.addon.enabled,
                      ),
                    )
                  }
                />
                {current.addon.enabled && (
                  <Button
                    id={`browse-addon-${current.addon.id}`}
                    title={fr.addonOpenCatalog}
                    onPress={() => openAddonCatalog(current.addon.id)}
                  />
                )}
              </>
            ) : (
              <>
                <Copy style={styles.detailTitle}>
                  {current.manifest.name}
                </Copy>
                <Copy style={styles.description}>
                  {current.manifest.description}
                </Copy>
                <Copy style={styles.meta}>
                  {current.manifest.author} · v{current.manifest.version} ·{' '}
                  {current.manifest.license}
                </Copy>
                <View style={styles.permissions}>
                  <Copy style={styles.label}>{fr.permissions}</Copy>
                  <Copy style={styles.description}>{fr.noPermissions}</Copy>
                </View>
                <Copy style={styles.description}>
                  {currentPlugin
                    ? labels[currentPlugin.status]
                    : fr.availableServices}
                </Copy>
                {currentPlugin ? (
                  <Button
                    id={`toggle-${currentPlugin.instanceId}`}
                    title={
                      busy
                        ? fr.initializing
                        : currentPlugin.status === 'ready'
                        ? fr.disable
                        : currentPlugin.status === 'error'
                        ? fr.retry
                        : fr.enable
                    }
                    primary={currentPlugin.status !== 'ready'}
                    onPress={() => {
                      const { instanceId, status } = currentPlugin;
                      run(() =>
                        manager.setEnabled(instanceId, status !== 'ready'),
                      );
                    }}
                  />
                ) : (
                  <Button
                    id={`add-${current.manifest.id}`}
                    title={busy ? fr.initializing : fr.addBuiltIn}
                    primary
                    onPress={() => {
                      setSelected(current.key);
                      run(async () => {
                        await add(current.manifest.id);
                        setSelected(current.key);
                        setTab('installed');
                      });
                    }}
                  />
                )}
              </>
            )}
          </View>
        )}
      </View>
      <Copy style={styles.notice}>
        {error ? fr.error : fr.serviceManagerNotice}
      </Copy>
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
