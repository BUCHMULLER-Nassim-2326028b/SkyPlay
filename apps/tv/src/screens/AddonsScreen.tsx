import {AddonPreferencesPanel} from '../components/AddonPreferencesPanel';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { theme } from '@skyplay/metro-ui';
import { HttpsUrlSchema, RepositorySchema } from '@skyplay/plugin-sdk';
import type { InstalledAddon } from '@skyplay/plugin-sdk';
import { providerHttp } from '@skyplay/plugin-manager';
import { addons } from '../addons/client';
import { Button, Copy } from '../components/Primitives';
import {
  DomainPermissions,
  ManagementList,
  ManagementTabs,
  management,
} from '../components/Management';
import { fr } from '../configuration/strings';

type RepositoryAddon = {
  id: string;
  name: string;
  version: string;
  url: string;
  sha256: string;
};
export function AddonsScreen({
  restoreFocus,
  onOpenCatalog,
}: {
  restoreFocus: (id: string) => void;
  onOpenCatalog: (id: string) => void;
}) {
  const [preferences, setPreferences] = useState<string>();
  const preferencesRef = useRef<View>(null);
  const restorePreferences = useRef(false);
  useEffect(() => {if (!preferences && restorePreferences.current) {restorePreferences.current = false; const timer = setTimeout(() => preferencesRef.current?.requestTVFocus?.(), 0); return () => clearTimeout(timer);}}, [preferences]);
  const [installed, setInstalled] = useState<InstalledAddon[]>([]);
  const [selected, setSelected] = useState<string>();
  const [tab, setTab] = useState('installed');
  const [repository, setRepository] = useState('');
  const [available, setAvailable] = useState<RepositoryAddon[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const alive = useRef(false);
  const working = useRef(false);
  const repoRequest = useRef<AbortController | null>(null);
  const listRevision = useRef(0);
  const refresh = useCallback(async () => {
    const request = ++listRevision.current;
    const result = await addons.list();
    if (alive.current && request === listRevision.current) setInstalled(result);
  }, []);
  useEffect(() => {
    alive.current = true;
    refresh().catch(() => {
      if (alive.current) setFailed(true);
    });
    const unsubscribe = addons.subscribe(() => {
      refresh().catch(() => {});
    });
    return () => {
      alive.current = false;
      repoRequest.current?.abort();
      unsubscribe();
    };
  }, [refresh]);
  const run = async (task: () => Promise<void>) => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setFailed(false);
    try {
      await task();
    } catch {
      if (alive.current) setFailed(true);
    } finally {
      working.current = false;
      if (alive.current) setBusy(false);
    }
  };
  const importZip = () =>
    run(async () => {
      const item = await addons.importZip();
      if (!alive.current || !item) return;
      await refresh();
      if (!alive.current) return;
      setSelected(item.id);
      setTab('installed');
      restoreFocus('addon-toggle');
    });
  const current = installed.find(item => item.id === selected) ?? installed[0];
  const loadRepository = () =>
    run(async () => {
      const url = new URL(HttpsUrlSchema.parse(repository));
      const request = new AbortController();
      repoRequest.current?.abort();
      repoRequest.current = request;
      const timer = setTimeout(() => request.abort(), 8000);
      try {
        const raw = await providerHttp([url.hostname]).getText(
          url.href,
          request.signal,
        );
        if (request.signal.aborted || !alive.current) return;
        const index = RepositorySchema.parse(JSON.parse(raw));
        if (index.addons.some(item => new URL(item.url).origin !== url.origin))
          throw new Error('Repository origin mismatch');
        setAvailable(index.addons);
        if (index.addons[0])
          restoreFocus(`addon-download-${index.addons[0].id}`);
      } finally {
        clearTimeout(timer);
        if (repoRequest.current === request) repoRequest.current = null;
      }
    });
  return (
    <View style={management.page} testID="addon-manager">
      <View style={management.heading}>
        <Copy style={management.title}>{fr.addonsTitle}</Copy>
        <Button id="addon-import" title={fr.addonImport} onPress={importZip} />
      </View>
      <Copy style={management.hint}>{fr.extensionManagerHint}</Copy>
      <ManagementTabs
        items={[
          {
            id: 'addon-tab-installed',
            label: fr.addonInstalledHeading,
            value: 'installed',
          },
          {
            id: 'addon-tab-repository',
            label: fr.addonInstallTab,
            value: 'repository',
          },
        ]}
        active={tab}
        select={value => {
          if (!working.current) {
            setTab(value);
            setFailed(false);
          }
        }}
      />
      {tab === 'installed' ? (
        <View style={management.body}>
          <ManagementList
            items={installed.map(item => ({
              id: `addon-${item.id}`,
              key: item.id,
              name: item.name,
              caption: `${fr.addonCategories[item.category]} / ${
                item.enabled ? fr.enabled : fr.disabled
              }`,
            }))}
            selected={current?.id}
            select={value => {setPreferences(undefined); setSelected(value);}}
            empty={fr.addonEmpty}
          />
          <View style={management.detail} testID="addon-details">
            {current && preferences === current.id ? <AddonPreferencesPanel key={current.id} addon={current} close={() => {restorePreferences.current = true; setPreferences(undefined);}} /> : current ? (
              <>
                <Copy lines={1} style={management.detailTitle}>
                  {current.name}
                </Copy>
                <Copy lines={1} style={management.caption}>{`v${
                  current.version
                } / ${current.license} / ${
                  current.enabled ? fr.enabled : fr.disabled
                }`}</Copy>
                <View style={management.actions} testID="addon-primary-actions">
                  <Button id="addon-configure" focusRef={preferencesRef} title={fr.settings} onPress={() => setPreferences(current.id)} />
                  <Button
                    id="addon-toggle"
                    primary={!current.enabled}
                    title={
                      busy
                        ? fr.addonBusy
                        : current.enabled
                        ? fr.addonDisable
                        : fr.addonEnable
                    }
                    onPress={() =>
                      run(async () => {
                        await addons.enable(current.id, !current.enabled);
                        await refresh();
                      })
                    }
                  />
                    {current.enabled && (current.category === 'video' || current.category === 'live-tv') && (
                    <Button
                      id="addon-browse"
                      primary
                        title={current.category === 'live-tv' ? fr.tvOpen : fr.serviceOpenCatalog}
                      onPress={() => {
                        if (!working.current) onOpenCatalog(current.id);
                      }}
                    />
                  )}
                  <Button
                    id="addon-remove"
                    title={fr.addonRemove}
                    onPress={() =>
                      run(async () => {
                        await addons.remove(current.id);
                        await refresh();
                        if (alive.current) {
                          setSelected(undefined);
                          restoreFocus('addon-import');
                        }
                      })
                    }
                  />
                </View>
                <Copy lines={2} style={management.hint}>
                  {fr.addonReview}
                </Copy>
                <DomainPermissions
                  key={current.id}
                  domains={current.domains}
                  id="addon"
                />
              </>
            ) : (
              <Copy style={management.hint}>{fr.addonSelectHint}</Copy>
            )}
          </View>
        </View>
      ) : (
        <View style={management.detail}>
          <Copy style={management.sectionTitle}>{fr.addonInstallTab}</Copy>
          <Copy lines={2} style={management.hint}>
            {fr.addonRepositoryHelp}
          </Copy>
          <View style={management.actions}>
            <TextInput
              testID="addon-repository"
              accessibilityLabel={fr.addonRepository}
              placeholder={fr.addonRepository}
              placeholderTextColor={theme.colors.dim}
              value={repository}
              onChangeText={setRepository}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
            />
            <Button
              id="addon-repository-load"
              title={fr.addonLoadRepository}
              primary
              onPress={loadRepository}
            />
          </View>
          <ScrollView
            focusable={false}
            style={styles.results}
            contentContainerStyle={styles.downloads}
            removeClippedSubviews={false}
          >
            {available.map(item => (
              <Button
                key={item.id}
                id={`addon-download-${item.id}`}
                title={`${fr.addonInstall} / ${item.name} v${item.version}`}
                onPress={() =>
                  run(async () => {
                    const itemInstalled = await addons.download(
                      item.url,
                      item.sha256,
                      item.id,
                      item.version,
                    );
                    await refresh();
                    if (alive.current) {
                      setSelected(itemInstalled.id);
                      setTab('installed');
                      restoreFocus('addon-toggle');
                    }
                  })
                }
              />
            ))}
          </ScrollView>
        </View>
      )}
      <Copy style={management.notice}>
        {failed ? fr.addonError : busy ? fr.addonBusy : ''}
      </Copy>
    </View>
  );
}
const styles = StyleSheet.create({
  input: {
    flex: 1,
    height: 48,
    paddingHorizontal: 14,
    color: theme.colors.text,
    backgroundColor: theme.colors.surface,
    fontFamily: theme.typography.family,
  },
  results: { flex: 1, minHeight: 0 },
  downloads: { gap: 12, padding: 6 },
});
