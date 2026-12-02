import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { MetroTile, theme } from '@skyplay/metro-ui';
import type { RemoteMedia, RemotePlaybackSource } from '@skyplay/plugin-sdk';
import { HttpsUrlSchema } from '@skyplay/plugin-sdk';
import { providerHttp } from '@skyplay/plugin-manager';
import { addons, RepositorySchema } from '../addons/client';
import type { InstalledAddon } from '../addons/client';
import { Button, Copy } from '../components/Primitives';
import { fr } from '../configuration/strings';

type RepositoryAddon = {
  id: string;
  name: string;
  version: string;
  url: string;
  sha256: string;
};

type BrowseView = 'manager' | 'catalog' | 'sources';

export function AddonsScreen({
  restoreFocus: requestFocus,
  backHandlerRef,
}: {
  restoreFocus: (id: string) => void;
  backHandlerRef?: React.MutableRefObject<(() => boolean) | null>;
}) {
  const [installed, setInstalled] = useState<InstalledAddon[]>([]);
  const [selected, setSelected] = useState<string>();
  const [tab, setTab] = useState<'installed' | 'repository'>('installed');
  const [repository, setRepository] = useState('');
  const [available, setAvailable] = useState<RepositoryAddon[]>([]);
  const [browseView, setBrowseView] = useState<BrowseView>('manager');
  const [browsingAddon, setBrowsingAddon] = useState<string>();
  const [catalog, setCatalog] = useState<RemoteMedia[]>([]);
  const [catalogCursor, setCatalogCursor] = useState<string | null>(null);
  const [selectedMedia, setSelectedMedia] = useState<RemoteMedia>();
  const [selectedMediaIndex, setSelectedMediaIndex] = useState(0);
  const [sources, setSources] = useState<RemotePlaybackSource[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const revision = useRef(0);
  const alive = useRef(true);
  const working = useRef(false);
  const repoRequest = useRef<AbortController | null>(null);

  const restoreFocus = useCallback((id: string) => {
    if (alive.current) requestFocus(id);
  }, [requestFocus]);

  const run = async (task: () => Promise<void>) => {
    if (working.current) return;
    working.current = true;
    const epoch = revision.current;
    setBusy(true);
    setFailed(false);
    try {
      await task();
    } catch {
      if (epoch === revision.current) setFailed(true);
    } finally {
      if (epoch === revision.current) {
        working.current = false;
        setBusy(false);
      }
    }
  };

  const refresh = async () => {
    const epoch = revision.current;
    const result = await addons.list();
    if (epoch === revision.current) setInstalled(result);
    return result;
  };

  useEffect(() => {
    alive.current = true;
    run(async () => {
      await refresh();
    });
    return () => {
      alive.current = false;
      repoRequest.current?.abort();
      // eslint-disable-next-line react-hooks/exhaustive-deps -- Request epoch, not a native view ref.
      revision.current++;
      working.current = false;
    };
  }, []);

  useEffect(() => {
    if (!backHandlerRef) return;
    backHandlerRef.current = () => {
      if (browseView === 'sources') {
        setBrowseView('catalog');
        restoreFocus(`addon-item-${selectedMediaIndex}`);
        return true;
      }
      if (browseView === 'catalog') {
        setBrowseView('manager');
        restoreFocus('addon-browse');
        return true;
      }
      return false;
    };
    return () => {
      backHandlerRef.current = null;
    };
  }, [backHandlerRef, browseView, restoreFocus, selectedMediaIndex]);

  const current =
    installed.find(item => item.id === selected) ?? installed[0];

  const openCatalog = (addonId: string) => {
    run(async () => {
      const page = await addons.catalog(addonId);
      if (!alive.current) return;
      setBrowsingAddon(addonId);
      setCatalog(page.items);
      setCatalogCursor(page.nextCursor);
      setSelectedMedia(undefined);
      setBrowseView('catalog');
      if (page.items.length) restoreFocus('addon-item-0');
    });
  };

  const loadNextPage = () => {
    if (!browsingAddon || !catalogCursor) return;
    run(async () => {
      const page = await addons.catalog(browsingAddon, catalogCursor);
      if (!alive.current) return;
      setCatalog(items => [...items, ...page.items]);
      setCatalogCursor(page.nextCursor);
    });
  };

  const openSources = (item: RemoteMedia, index: number) => {
    if (!browsingAddon) return;
    run(async () => {
      const result = await addons.sources(browsingAddon, item.id);
      if (!alive.current) return;
      setSelectedMedia(item);
      setSelectedMediaIndex(index);
      setSources(result);
      setBrowseView('sources');
      if (result.length) restoreFocus('addon-source-0');
    });
  };

  return (
    <View style={styles.page}>
      <Copy style={styles.title}>{fr.addonsTitle}</Copy>
      {browseView === 'catalog' ? (
        <View style={styles.panel}>
          <View style={styles.actions}>
            <Button
              id="addon-back-catalog"
              title={fr.addonBack}
              onPress={() => {
                setBrowseView('manager');
                restoreFocus('addon-browse');
              }}
            />
            <Copy style={styles.sectionTitle}>
              {installed.find(item => item.id === browsingAddon)?.name}
            </Copy>
          </View>
          <ScrollView
            focusable={false}
            contentContainerStyle={styles.list}
            removeClippedSubviews={false}
          >
            {!catalog.length && <Copy>{fr.noResults}</Copy>}
            {catalog.map((item, index) => (
              <MetroTile
                key={item.id}
                id={`addon-item-${index}`}
                label={`${item.title}, ${item.type === 'movie' ? fr.movie : fr.series}`}
                variant="control"
                selected={selectedMedia?.id === item.id}
                style={styles.row}
                onPress={() => openSources(item, index)}
              >
                <Copy style={styles.name} lines={1}>
                  {item.title}
                </Copy>
                <Copy style={styles.meta}>
                  {item.year ?? ''} · {item.type === 'movie' ? fr.movie : fr.series}
                </Copy>
              </MetroTile>
            ))}
            {catalogCursor && (
              <Button
                id="addon-next"
                title={fr.addonNext}
                onPress={loadNextPage}
              />
            )}
          </ScrollView>
        </View>
      ) : browseView === 'sources' ? (
        <View style={styles.panel}>
          <View style={styles.actions}>
            <Button
              id="addon-back-sources"
              title={fr.addonBack}
              onPress={() => {
                setBrowseView('catalog');
                restoreFocus(`addon-item-${selectedMediaIndex}`);
              }}
            />
            <Copy style={styles.sectionTitle}>{selectedMedia?.title}</Copy>
          </View>
          <ScrollView focusable={false} contentContainerStyle={styles.list}>
            {!sources.length && <Copy>{fr.readerUnavailable}</Copy>}
            {sources.map((source, index) => (
              <Button
                key={source.id}
                id={`addon-source-${index}`}
                title={`${source.label} · ${source.format.toUpperCase()}${
                  source.quality ? ` · ${source.quality}` : ''
                }`}
                onPress={() => {
                  run(async () => {
                    await addons.play(source);
                  });
                }}
              />
            ))}
          </ScrollView>
        </View>
      ) : (
        <>
          <Copy style={styles.explanation}>{fr.addonCatalogExplanation}</Copy>
          <View style={styles.actions}>
            <Button
              id="addon-tab-installed"
              title={fr.addonInstalledHeading}
              primary={tab === 'installed'}
              onPress={() => setTab('installed')}
            />
            <Button
              id="addon-tab-repository"
              title={fr.addonInstallTab}
              primary={tab === 'repository'}
              onPress={() => setTab('repository')}
            />
          </View>
          {tab === 'installed' ? (
            <View style={styles.managerBody}>
              <View style={styles.listPane}>
                <View style={styles.paneHeader}>
                  <Copy style={styles.paneTitle}>{fr.addonInstalledHeading}</Copy>
                  <Button
                    id="addon-import"
                    title={fr.addonImport}
                    onPress={() => {
                      run(async () => {
                        const item = await addons.importZip();
                        await refresh();
                        if (item) {
                          setSelected(item.id);
                          restoreFocus(`addon-${item.id}`);
                        }
                      });
                    }}
                  />
                </View>
                <Copy style={styles.hint}>{fr.addonInstalledHint}</Copy>
                <ScrollView
                  style={styles.installedList}
                  contentContainerStyle={styles.list}
                  focusable={false}
                  removeClippedSubviews={false}
                >
                  {!installed.length && (
                    <Copy style={styles.hint}>{fr.addonEmpty}</Copy>
                  )}
                  {installed.map(item => (
                    <MetroTile
                      key={item.id}
                      id={`addon-${item.id}`}
                      label={`${item.name}, ${item.enabled ? fr.enabled : fr.disabled}`}
                      variant="control"
                      selected={current?.id === item.id}
                      style={styles.row}
                      onPress={() => setSelected(item.id)}
                    >
                      <Copy style={styles.name} lines={1}>
                        {item.name}
                      </Copy>
                      <Copy style={styles.meta}>
                        v{item.version} · {item.enabled ? fr.enabled : fr.disabled}
                      </Copy>
                    </MetroTile>
                  ))}
                </ScrollView>
              </View>
              <View style={styles.detailPane} testID="addon-details">
                {current ? (
                  <>
                    <Copy style={styles.detailTitle}>{current.name}</Copy>
                    <Copy style={styles.meta}>
                      v{current.version} · {current.license}
                    </Copy>
                    <Copy style={styles.hint}>{fr.addonReview}</Copy>
                    <View style={styles.permissions}>
                      <Copy style={styles.paneTitle}>{fr.addonDomainsHeading}</Copy>
                      <Copy style={styles.domains}>
                        {current.domains.join('\n')}
                      </Copy>
                    </View>
                    <Copy style={styles.status}>
                      {current.enabled ? fr.enabled : fr.disabled}
                    </Copy>
                    <View style={styles.detailActions}>
                      <Button
                        id="addon-toggle"
                        title={
                          current.enabled ? fr.addonDisable : fr.addonEnable
                        }
                        primary={!current.enabled}
                        onPress={() => {
                          run(async () => {
                            await addons.enable(current.id, !current.enabled);
                            await refresh();
                          });
                        }}
                      />
                      {current.enabled && (
                        <Button
                          id="addon-browse"
                          title={fr.addonBrowse}
                          onPress={() => openCatalog(current.id)}
                        />
                      )}
                      <Button
                        id="addon-remove"
                        title={fr.addonRemove}
                        onPress={() => {
                          run(async () => {
                            await addons.remove(current.id);
                            await refresh();
                            setSelected(undefined);
                            restoreFocus('addon-import');
                          });
                        }}
                      />
                    </View>
                  </>
                ) : (
                  <Copy style={styles.hint}>{fr.addonSelectHint}</Copy>
                )}
              </View>
            </View>
          ) : (
            <View style={styles.repositoryPane}>
              <Copy style={styles.paneTitle}>{fr.addonInstallTab}</Copy>
              <Copy>{fr.addonRepositoryHelp}</Copy>
              <View style={styles.actions}>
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
                  onPress={() => {
                    run(async () => {
                      const url = new URL(HttpsUrlSchema.parse(repository));
                      repoRequest.current?.abort();
                      const request = new AbortController();
                      repoRequest.current = request;
                      const timer = setTimeout(() => request.abort(), 8000);
                      let raw: string;
                      try {
                        raw = await providerHttp([url.hostname]).getText(
                          url.href,
                          request.signal,
                        );
                      } finally {
                        clearTimeout(timer);
                        if (repoRequest.current === request) {
                          repoRequest.current = null;
                        }
                      }
                      if (request.signal.aborted || !alive.current) return;
                      const index = RepositorySchema.parse(JSON.parse(raw));
                      if (
                        index.addons.some(
                          item => new URL(item.url).origin !== url.origin,
                        )
                      ) {
                        throw new Error('Repository origin mismatch');
                      }
                      setAvailable(index.addons);
                    });
                  }}
                />
              </View>
              <ScrollView
                style={styles.repositoryResults}
                contentContainerStyle={styles.list}
                focusable={false}
                removeClippedSubviews={false}
              >
                {available.map(item => (
                  <MetroTile
                    key={item.id}
                    id={`addon-download-${item.id}`}
                    label={`${fr.addonInstall} · ${item.name} ${item.version}`}
                    variant="control"
                    style={styles.repositoryAddon}
                    onPress={() => {
                      run(async () => {
                        const manifest = await addons.download(
                          item.url,
                          item.sha256,
                          item.id,
                          item.version,
                        );
                        await refresh();
                        setSelected(manifest.id);
                        setTab('installed');
                        restoreFocus(`addon-${manifest.id}`);
                      });
                    }}
                  >
                    <Copy style={styles.name} lines={1}>
                      {item.name}
                    </Copy>
                    <Copy style={styles.meta}>
                      {item.id} · v{item.version}
                    </Copy>
                    <Copy style={styles.installLabel}>{fr.addonInstall}</Copy>
                  </MetroTile>
                ))}
              </ScrollView>
            </View>
          )}
        </>
      )}
      {busy && <Copy>{fr.addonBusy}</Copy>}
      {failed && (
        <View accessibilityLiveRegion="polite">
          <Copy>{fr.addonError}</Copy>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, width: 1104, alignSelf: 'center' },
  title: { fontSize: 34, fontWeight: '200', marginBottom: 20 },
  explanation: { color: theme.colors.muted, marginBottom: 20 },
  sectionTitle: { fontSize: 24, fontWeight: '300' },
  paneTitle: { fontSize: 22, fontWeight: '300' },
  detailTitle: { fontSize: 32, fontWeight: '200' },
  status: { fontSize: 18, color: theme.colors.accent },
  hint: { color: theme.colors.muted, lineHeight: 23 },
  domains: { color: theme.colors.text, lineHeight: 24 },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    minWidth: 250,
    height: 48,
    color: theme.colors.text,
    backgroundColor: theme.colors.surface,
    fontFamily: theme.typography.family,
    paddingHorizontal: 12,
  },
  managerBody: {
    flex: 1,
    minHeight: 0,
    flexDirection: 'row',
    gap: 20,
  },
  listPane: {
    width: 410,
    minHeight: 0,
    padding: 18,
    backgroundColor: theme.colors.surface,
  },
  paneHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  installedList: { flex: 1, minHeight: 0 },
  detailPane: {
    flex: 1,
    minWidth: 0,
    padding: 24,
    backgroundColor: theme.colors.surface,
    gap: 16,
  },
  detailActions: { gap: 12, marginTop: 'auto', alignItems: 'flex-start' },
  panel: {
    flex: 1,
    minHeight: 0,
    padding: 18,
    backgroundColor: theme.colors.surface,
  },
  repositoryPane: {
    flex: 1,
    minHeight: 0,
    padding: 24,
    backgroundColor: theme.colors.surface,
    gap: 16,
  },
  repositoryResults: { flex: 1, minHeight: 0 },
  repositoryAddon: {
    width: '100%',
    minHeight: 88,
    padding: 16,
    backgroundColor: theme.colors.surfaceLight,
  },
  installLabel: {
    position: 'absolute',
    right: 16,
    top: 31,
    color: theme.colors.accent,
  },
  list: { gap: 12, padding: 8 },
  row: {
    minHeight: 72,
    padding: 16,
    backgroundColor: theme.colors.surfaceLight,
  },
  name: { fontSize: 25, fontWeight: '300' },
  meta: { fontSize: 15, color: theme.colors.muted },
  permissions: { gap: 12, paddingVertical: 16 },
});
