import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { IPTVSourceSchema } from '@skyplay/plugin-sdk';
import type { IPTVSource } from '@skyplay/plugin-sdk';
import { MetroIcon, MetroTile, theme } from '@skyplay/metro-ui';
import { addons } from '../addons/client';
import { CredentialEditor } from './CredentialEditor';
import { Button, Copy } from './Primitives';
import { fr } from '../configuration/strings';

type Draft = {
  id: string;
  type: 'm3u' | 'xtream';
  name: string;
  url: string;
  country: string;
  epgUrl: string;
  username: string;
  password: string;
};
export function TVSourceManager({
  addonId,
  close,
  backRef,
}: {
  addonId: string;
  close: () => void;
  backRef?: MutableRefObject<(() => boolean) | null>;
}) {
  const [sources, setSources] = useState<IPTVSource[]>([]);
  const [draft, setDraft] = useState<Draft>();
  const [field, setField] = useState<keyof Draft>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [sourceStatus, setSourceStatus] = useState<
    'loading' | 'ready' | 'error'
  >('loading');
  const [confirm, setConfirm] = useState(false);
  const alive = useRef(true);
  const sourceRequest = useRef(0);
  const loadSources = useCallback(async () => {
    const request = ++sourceRequest.current;
    setSourceStatus('loading');
    try {
      const value = await addons.tvSources(addonId);
      if (alive.current && sourceRequest.current === request) {
        setSources(value);
        setSourceStatus('ready');
      }
    } catch {
      if (alive.current && sourceRequest.current === request)
        setSourceStatus('error');
    }
  }, [addonId]);
  useEffect(() => {
    alive.current = true;
    void loadSources();
    return () => {
      alive.current = false;
      sourceRequest.current += 1;
      if (backRef) backRef.current = null;
    };
  }, [backRef, loadSources]);
  if (backRef)
    backRef.current = () => {
      if (busy) return true;
      if (field) {
        setField(undefined);
        return true;
      }
      if (draft) {
        setDraft(undefined);
        setConfirm(false);
        return true;
      }
      return false;
    };
  const edit = (value: IPTVSource) => {
    setConfirm(false);
    setError(false);
    setDraft({
      id: value.id,
      type: value.type,
      name: value.name,
      country: value.country,
      url: value.url,
      epgUrl: value.epgUrl ?? '',
      username: value.type === 'xtream' ? value.username : '',
      password: value.type === 'xtream' ? value.password : '',
    });
  };
  const add = (type: 'm3u' | 'xtream') => {
    setError(false);
    setConfirm(false);
    setDraft({
      id: `s${Date.now().toString(36)}${Math.random()
        .toString(36)
        .slice(2, 8)}`,
      type,
      name: '',
      country: 'FR',
      url: '',
      epgUrl: '',
      username: '',
      password: '',
    });
  };
  const labels: Partial<Record<keyof Draft, string>> = {
    name: fr.tvSourceName,
    url: draft?.type === 'xtream' ? fr.tvServerUrl : fr.tvSourceUrl,
    country: fr.tvSourceCountry,
    epgUrl: fr.tvXmltvUrl,
    username: fr.tvUsername,
    password: fr.tvPassword,
  };
  if (draft && field)
    return (
      <CredentialEditor
        key={field}
        title={labels[field]}
        help={fr.tvSourcePrivate}
        initialValue={draft[field]}
        raw
        secret={field === 'password' || field === 'url' || field === 'epgUrl'}
        save={async value => {
          setDraft(old =>
            old
              ? {
                  ...old,
                  [field]:
                    field === 'country' ? value.trim().toUpperCase() : value,
                }
              : old,
          );
        }}
        close={() => setField(undefined)}
      />
    );
  return (
    <ScrollView
      focusable={false}
      contentContainerStyle={{ gap: 20, padding: 6, paddingBottom: 28 }}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <Copy style={{ fontSize: 32, fontWeight: '300' }}>
          {draft
            ? draft.type === 'xtream'
              ? fr.tvAddXtream
              : fr.tvAddM3u
            : fr.tvLists}
        </Copy>
        <Button
          id="tv-sources-back"
          title={fr.back}
          onPress={() => (draft ? setDraft(undefined) : close())}
        />
      </View>
      {draft ? (
        <>
          {(Object.keys(labels) as (keyof Draft)[])
            .filter(
              key =>
                draft.type === 'xtream' ||
                (key !== 'username' && key !== 'password'),
            )
            .map(key => (
              <Button
                key={key}
                id={`tv-source-field-${key}`}
                title={`${labels[key]}${
                  draft[key]
                    ? ` · ${
                        key === 'name' || key === 'country'
                          ? draft[key]
                          : fr.tvSourceFieldSet
                      }`
                    : ''
                }`}
                onPress={() => {
                  setField(key);
                  setConfirm(false);
                }}
              />
            ))}
          <Copy style={{ color: theme.colors.dim }}>{fr.tvSourcePrivate}</Copy>
          <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap' }}>
            <Button
              id="tv-source-save"
              primary
              title={busy ? fr.loading : fr.tvSourceSave}
              onPress={() => {
                if (busy) return;
                setBusy(true);
                setError(false);
                const base = {
                  id: draft.id,
                  name: draft.name.trim(),
                  country: draft.country,
                  url: draft.url.trim(),
                  ...(draft.epgUrl.trim()
                    ? { epgUrl: draft.epgUrl.trim() }
                    : {}),
                };
                Promise.resolve()
                  .then(() =>
                    IPTVSourceSchema.parse(
                      draft.type === 'xtream'
                        ? {
                            ...base,
                            type: 'xtream',
                            username: draft.username,
                            password: draft.password,
                          }
                        : { ...base, type: 'm3u' },
                    ),
                  )
                  .then(value => addons.saveTVSource(addonId, value))
                  .then(() => loadSources())
                  .then(() => {
                    if (alive.current) {
                      setDraft(undefined);
                    }
                  })
                  .catch(() => {
                    if (alive.current) setError(true);
                  })
                  .finally(() => {
                    if (alive.current) setBusy(false);
                  });
              }}
            />
            {sources.some(value => value.id === draft.id) && (
              <Button
                id="tv-source-remove"
                title={confirm ? fr.tvSourceDeleteConfirm : fr.tvSourceRemove}
                onPress={() => {
                  if (!confirm) {
                    setConfirm(true);
                    return;
                  }
                  if (busy) return;
                  setBusy(true);
                  addons
                    .removeTVSource(addonId, draft.id)
                    .then(() => {
                      if (alive.current) {
                        setSources(old =>
                          old.filter(value => value.id !== draft.id),
                        );
                        setDraft(undefined);
                      }
                    })
                    .catch(() => {
                      if (alive.current) setError(true);
                    })
                    .finally(() => {
                      if (alive.current) setBusy(false);
                    });
                }}
              />
            )}
          </View>
        </>
      ) : (
        <>
          <Copy style={{ color: theme.colors.muted }}>{fr.tvSourceHelp}</Copy>
          <Copy style={{ fontSize: 20, fontWeight: '300' }}>
            {fr.tvSourceBuiltin}
          </Copy>
          <View
            testID="tv-source-public"
            style={{
              width: 250,
              height: 150,
              backgroundColor: theme.colors.surface,
              padding: 20,
              justifyContent: 'space-between',
            }}
          >
            <MetroIcon name="tv" size={40} />
            <View style={{ gap: 4 }}>
              <Copy style={{ fontSize: 23, fontWeight: '300' }}>
                {fr.tvPublicList}
              </Copy>
              <Copy lines={2} style={{ color: theme.colors.dim }}>
                {fr.tvPublicListDescription}
              </Copy>
            </View>
          </View>
          <Copy style={{ fontSize: 20, fontWeight: '300' }}>
            {fr.tvSourcePersonal}
          </Copy>
          {sourceStatus === 'loading' && (
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
              accessibilityLiveRegion="polite"
            >
              <ActivityIndicator color={theme.colors.accent} />
              <Copy>{fr.tvSourceLoading}</Copy>
            </View>
          )}
          {sourceStatus === 'error' && (
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}
            >
              <Copy>{fr.tvSourceLoadError}</Copy>
              <Button
                id="tv-sources-retry"
                title={fr.retry}
                onPress={() => void loadSources()}
              />
            </View>
          )}
          {sourceStatus === 'ready' && sources.length === 0 && (
            <Copy style={{ color: theme.colors.dim }}>{fr.tvSourceEmpty}</Copy>
          )}
          <ScrollView
            horizontal
            contentContainerStyle={{ gap: 16, padding: 4 }}
          >
            {sources.map(value => (
              <View key={value.id} style={{ width: 250, gap: 8 }}>
                <MetroTile
                  id={`tv-source-${value.id}`}
                  label={value.name}
                  onPress={() => edit(value)}
                  style={{
                    width: 250,
                    height: 150,
                    backgroundColor: theme.colors.surface,
                    padding: 20,
                    justifyContent: 'space-between',
                  }}
                >
                  <Copy style={{ color: theme.colors.dim }}>
                    {value.type === 'xtream' ? 'Xtream' : 'M3U'} ·{' '}
                    {value.country}
                  </Copy>
                  <Copy lines={2} style={{ fontSize: 25, fontWeight: '300' }}>
                    {value.name}
                  </Copy>
                </MetroTile>
                <Button
                  id={`tv-source-edit-${value.id}`}
                  title={fr.tvSourceEdit}
                  onPress={() => edit(value)}
                />
              </View>
            ))}
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap' }}>
            <Button
              id="tv-source-add-m3u"
              primary
              title={fr.tvAddM3u}
              onPress={() => add('m3u')}
            />
            <Button
              id="tv-source-add-xtream"
              title={fr.tvAddXtream}
              onPress={() => add('xtream')}
            />
          </View>
        </>
      )}
      {busy && <ActivityIndicator color={theme.colors.accent} />}
      {error && <Copy>{fr.tvSourceInvalid}</Copy>}
    </ScrollView>
  );
}
