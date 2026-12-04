import {AddonPreferencesPanel} from '../components/AddonPreferencesPanel';
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import type { InstalledAddon, PluginManifest } from '@skyplay/plugin-sdk';
import type {
  PluginInfo,
  PluginManager,
  PluginStatus,
} from '@skyplay/plugin-manager';
import { Button, Copy } from '../components/Primitives';
import {
  DomainPermissions,
  ManagementList,
  ManagementTabs,
  management,
} from '../components/Management';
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
  const [preferences, setPreferences] = useState<string>();
  const preferencesRef = useRef<View>(null);
  const restorePreferences = useRef(false);
  useEffect(() => {if (!preferences && restorePreferences.current) {restorePreferences.current = false; const timer = setTimeout(() => preferencesRef.current?.requestTVFocus?.(), 0); return () => clearTimeout(timer);}}, [preferences]);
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
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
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
    .filter(value => !plugins.some(plugin => plugin.manifest.id === value.id))
    .map(manifest => ({
      kind: 'plugin' as const,
      key: `plugin:${manifest.id}`,
      manifest,
    }));
  const choices = tab === 'installed' ? installedChoices : availableChoices;
  const current = choices.find(value => value.key === selected) ?? choices[0];
  const currentPlugin = current?.kind === 'plugin' ? current.plugin : undefined;
  const run = (action: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(false);
    action()
      .catch(() => {
        if (alive.current) setError(true);
      })
      .finally(() => {
        busyRef.current = false;
        if (alive.current) setBusy(false);
      });
  };
  const name =
    current?.kind === 'addon' ? current.addon.name : current?.manifest.name;
  const status =
    current?.kind === 'addon'
      ? current.addon.enabled
        ? fr.enabled
        : fr.disabled
      : currentPlugin
      ? labels[currentPlugin.status]
      : fr.availableServices;
  return (
    <View style={management.page} testID="service-manager">
      <View style={management.heading}>
        <Copy style={management.title}>{fr.manageServices}</Copy>
        {openAddons && (
          <Button
            id="extensions-packages"
            title={fr.addonManager}
            onPress={openAddons}
          />
        )}
      </View>
      <Copy style={management.hint}>{fr.serviceManagerNotice}</Copy>
      <ManagementTabs
        items={[
          {
            id: 'extensions-installed',
            value: 'installed',
            label: fr.installedServices,
          },
          {
            id: 'extensions-available',
            value: 'available',
            label: fr.availableServices,
          },
        ]}
        active={tab}
        select={value => {
          if (busyRef.current) return;
          setTab(value === 'available' ? 'available' : 'installed');
          setSelected(
            (value === 'available' ? availableChoices : installedChoices)[0]
              ?.key,
          );
        }}
      />
      <View style={management.body}>
        <ManagementList
          items={choices.map(choice => ({
            key: choice.key,
            id: `extension-${
              choice.kind === 'addon'
                ? 'addon-' + choice.addon.id
                : choice.manifest.id
            }`,
            name:
              choice.kind === 'addon'
                ? choice.addon.name
                : choice.manifest.name,
            caption:
              choice.kind === 'addon'
                ? `${fr.addonCategories[choice.addon.category]} / ${
                    choice.addon.enabled ? fr.enabled : fr.disabled
                  }`
                : fr.builtIn,
          }))}
          selected={current?.key}
          select={value => {setPreferences(undefined); setSelected(value);}}
          empty={fr.noAvailableServices}
        />
        <View style={management.detail} testID="service-details">
          {current?.kind === 'addon' && preferences === current.addon.id ? <AddonPreferencesPanel key={current.addon.id} addon={current.addon} close={() => {restorePreferences.current = true; setPreferences(undefined);}} /> : current ? (
            <>
              <Copy lines={1} style={management.detailTitle}>
                {name}
              </Copy>
              <Copy lines={1} style={management.caption}>
                {status} / v
                {current.kind === 'addon'
                  ? current.addon.version
                  : current.manifest.version}{' '}
                /{' '}
                {current.kind === 'addon'
                  ? current.addon.license
                  : current.manifest.license}
              </Copy>
              <View style={management.actions} testID="service-primary-actions">
                {current.kind === 'addon' && <Button id={`configure-addon-${current.addon.id}`} focusRef={preferencesRef} title={fr.settings} onPress={() => setPreferences(current.addon.id)} />}
                {current.kind === 'addon' ? (
                  <>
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
                    {current.addon.enabled &&
                      (current.addon.category === 'video' || current.addon.category === 'live-tv') && (
                        <Button
                          id={`browse-addon-${current.addon.id}`}
                          title={current.addon.category === 'live-tv' ? fr.tvOpen : fr.serviceOpenCatalog}
                          primary
                          onPress={() => openAddonCatalog(current.addon.id)}
                        />
                      )}
                  </>
                ) : currentPlugin ? (
                  <>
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
                      onPress={() =>
                        run(() =>
                          manager.setEnabled(
                            currentPlugin.instanceId,
                            currentPlugin.status !== 'ready',
                          ),
                        )
                      }
                    />
                    {currentPlugin.status === 'ready' && (
                      <Button
                        id={`browse-${currentPlugin.instanceId}`}
                        title={currentPlugin.manifest.capabilities.includes('catalog') ? fr.serviceOpenCatalog : fr.tvGuideTitle}
                        primary
                        onPress={() =>
                          openAddonCatalog(currentPlugin.instanceId)
                        }
                      />
                    )}
                  </>
                ) : (
                  <Button
                    id={`add-${current.manifest.id}`}
                    title={busy ? fr.initializing : fr.addBuiltIn}
                    primary
                    onPress={() =>
                      run(async () => {
                        await add(current.manifest.id);
                        if (alive.current) {
                          setSelected(current.key);
                          setTab('installed');
                        }
                      })
                    }
                  />
                )}
              </View>
              <Copy lines={2} style={management.hint}>
                {current.kind === 'addon'
                  ? fr.addonReview
                  : current.manifest.description}
              </Copy>
              {current.kind === 'addon' ? (
                <DomainPermissions
                  key={current.addon.id}
                  domains={current.addon.domains}
                  id="service"
                />
              ) : (
                <View style={management.permissions}>
                  <Copy style={management.sectionTitle}>{fr.permissions}</Copy>
                  <Copy style={management.hint}>{fr.noPermissions}</Copy>
                </View>
              )}
            </>
          ) : (
            <Copy style={management.hint}>{fr.noAvailableServices}</Copy>
          )}
        </View>
      </View>
      <Copy style={management.notice}>
        {error ? fr.error : busy ? fr.initializing : ''}
      </Copy>
    </View>
  );
}
