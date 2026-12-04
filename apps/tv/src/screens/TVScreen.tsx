import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import {
  ActivityIndicator,
  AppState,
  DeviceEventEmitter,
  FlatList,
  findNodeHandle,
  ScrollView,
  StyleSheet,
  View,
  useTVEventHandler,
} from 'react-native';
import {
  MetroIcon,
  MetroTile,
  playCategorySound,
  theme,
} from '@skyplay/metro-ui';
import type { FocusNavigator } from '@skyplay/metro-ui';
import type {
  Channel,
  TVChannel,
  TVCountry,
  TVProgram,
  IPTVSource,
} from '@skyplay/plugin-sdk';
import { addons } from '../addons/client';
import { Artwork } from '../components/Artwork';
import { Copy } from '../components/Primitives';
import { TVLivePreview } from '../components/TVLivePreview';
import { TVSourceSidebar } from '../components/TVSourceSidebar';
import { fr } from '../configuration/strings';
import { LiveScreen } from './LiveScreen';
import { tvClock } from './tvGuideModel';
import { TVHomeRails } from './TVHomeRails';
import { coreTV } from '../tv/core';
import { CategoryRailBar } from '../navigation/CategoryRailBar';
import {
  nativeCategoryBar,
  parseCategorySelectionFor,
} from '../navigation/NativeCategoryBar';

export type TVView = 'home' | 'countries' | 'channels' | 'guide';
const tvRailPages = ['home', 'channels', 'guide'] as const;
type TVRailPage = (typeof tvRailPages)[number];
const tvRailLabels: Record<TVRailPage, string> = {
  home: fr.tvForYou,
  channels: fr.tvChannels,
  guide: fr.tvGuideTitle,
};
export type TVPosition = {
  view: TVView;
  country: string;
  group?: string;
  providerId?: string;
  sourceId?: string;
  homeScrollOffset?: number;
  accounts?: Record<string, {country: string; group?: string}>;
  last?: TVChannel;
  focus?: string;
  focusByView?: Partial<Record<TVView, string>>;
  selections?: Record<string, string>;
};
export const createTVPosition = (): TVPosition => ({
  view: 'home',
  country: 'FR',
});
function Command({
  id,
  title,
  action,
  selected = false,
}: {
  id: string;
  title: string;
  action: () => void;
  selected?: boolean;
}) {
  return (
    <MetroTile
      id={id}
      label={title}
      variant="control"
      registerFocus
      onPress={action}
      style={[
        styles.command,
        selected && { borderBottomColor: theme.colors.accent },
      ]}
    >
      <Copy
        style={{
          fontSize: 23,
          fontWeight: '300',
          color: selected ? theme.colors.text : theme.colors.muted,
          textShadowColor: 'rgba(0, 0, 0, 0.9)',
          textShadowOffset: {width: 1, height: 1},
          textShadowRadius: 3,
        }}
      >
        {title}
      </Copy>
    </MetroTile>
  );
}
const currentProgram = (programs: TVProgram[] | undefined, now: number) =>
  programs?.find(program => program.startsAt <= now && program.endsAt > now);
const ChannelCard = React.memo(function ChannelCardView({
  channel,
  programs,
  pending,
  play,
  remember,
  onFocus,
  now,
}: {
  channel: TVChannel;
  programs?: TVProgram[];
  pending: boolean;
  play: (channel: TVChannel) => void;
  remember: (id: string) => void;
  onFocus?: () => void;
  now: number;
}) {
  const program = currentProgram(programs, now);
  const progress = program
    ? Math.min(
        1,
        Math.max(
          0,
          (now - program.startsAt) / (program.endsAt - program.startsAt),
        ),
      )
    : 0;
  return (
    <MetroTile
      id={`tv-channel-${channel.id}`}
      label={`${channel.name}, ${program?.title ?? fr.tvNoProgram}`}
      onFocused={() => {
        remember(channel.id);
        onFocus?.();
      }}
      onPress={() => play(channel)}
      style={styles.card}
    >
      <View style={styles.cardArt}>
        {program?.imageUrl ? (
          <Artwork kind={{ uri: program.imageUrl }} fit="cover" />
        ) : channel.logo ? (
          <View style={styles.cardLogo}>
            <Artwork kind={{ uri: channel.logo }} fit="contain" />
          </View>
        ) : (
          <MetroIcon name="tv" size={46} />
        )}
      </View>
      <View style={styles.progress}>
        <View
          style={{
            height: 3,
            width: `${progress * 100}%`,
            backgroundColor: theme.colors.accent,
          }}
        />
      </View>
      <View style={styles.cardCaption}>
        <Copy lines={1} style={{ fontSize: 19 }}>
          {channel.name}
        </Copy>
        <Copy lines={1} style={styles.muted}>
          {program?.title ?? (pending ? fr.tvLoadingGuide : fr.tvNoProgram)}
        </Copy>
      </View>
    </MetroTile>
  );
});

export function TVScreen({
  headerInset = 0,
  position,
  services,
  restoreFocus,
  backHandlerRef,
  sourcePickerRef,
  navigator,
  initialFocus,
  onRailFocus,
  enabled,
}: {
  headerInset?: number;
  position: TVPosition;
  services: () => void;
  restoreFocus: (id: string) => void;
  backHandlerRef: MutableRefObject<(() => boolean) | null>;
  sourcePickerRef: MutableRefObject<(() => void) | null>;
  navigator: React.RefObject<FocusNavigator | null>;
  initialFocus: string;
  onRailFocus: () => void;
  enabled: boolean;
}) {
  const provider = coreTV;
  const id = provider?.id;
  const [sourceId, setSourceId] = useState(position.sourceId);
  const [accounts, setAccounts] = useState<IPTVSource[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [accountsError, setAccountsError] = useState(false);
  const [sourcePickerOpen, setSourcePickerOpen] = useState(false);
  const accountHydrated = useRef(false);
  const [view, setView] = useState(position.view);
  const [railRevision, setRailRevision] = useState(0);
  const railRevisionRef = useRef(0);
  const viewRailRef = useRef<View>(null);
  const viewRailFocused = useRef(false);
  const railPressed = useRef(new Set<string>());
  const focusIntent = useRef<string | undefined>(initialFocus);
  const [country, setCountry] = useState(position.country);
  const [group, setGroup] = useState(position.group);
  const switchAccount = (next: string | undefined, defaultCountry: string) => {
    (position.accounts ??= {})[sourceId ?? 'public'] = {country, group};
    const saved = position.accounts[next ?? 'public'];
    accountHydrated.current = true;
    setLast(undefined);
    position.last = undefined;
    setGroup(saved?.group);
    setCountry(saved?.country ?? defaultCountry);
    setSourceId(next);
    position.sourceId = next;
    setSourcePickerOpen(false);
    requestAnimationFrame(() => restoreFocus('tv-source-picker'));
  };
  const closeSourcePicker = () => {
    setSourcePickerOpen(false);
    requestAnimationFrame(() => restoreFocus('tv-source-picker'));
  };
  useEffect(() => {
    sourcePickerRef.current = () => setSourcePickerOpen(true);
    return () => {
      sourcePickerRef.current = null;
    };
  }, [sourcePickerRef]);
  const [countries, setCountries] = useState<TVCountry[]>([]);
  const [channels, setChannels] = useState<TVChannel[]>([]);
  const [groups, setGroups] = useState<string[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [revision, retry] = useState(0);
  useEffect(() => {
    let current = true;
    if (id === coreTV.id && enabled) {
      setAccountsLoading(true);
      setAccountsError(false);
      addons
        .tvSources(id)
        .then(value => {
          if (current) {
            setAccounts(value);
            if (sourceId && !value.some(account => account.id === sourceId)) {
              setSourceId(undefined);
              setLast(undefined);
              setGroup(undefined);
            }
          }
        })
        .catch(() => {
          if (current) setAccountsError(true);
        })
        .finally(() => {
          if (current) setAccountsLoading(false);
        });
    } else {
      setAccounts([]);
      setAccountsLoading(false);
    }
    return () => {
      current = false;
    };
  }, [id, enabled, revision, sourceId]);
  const [last, setLast] = useState(position.last);
  const [previewUnavailable, setPreviewUnavailable] = useState(false);
  const [programs, setPrograms] = useState<Record<string, TVProgram[]>>({});
  const [guidePending, setGuidePending] = useState(false);
  const [guideUnavailable, setGuideUnavailable] = useState(false);
  const [visible, setVisible] = useState<string[]>([]);
  const [now, setNow] = useState(Date.now);
  const focusRequested = useRef(true);
  const alive = useRef(true);
  const pendingPage = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const loadedScope = useRef('');
  const providerRef = useRef(id);
  providerRef.current = id;
  const previousProvider = useRef(id);
  const scope = `${id}:${sourceId ?? ''}:${country}:${group ?? ''}`;
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const previewSession =
    last && id
      ? JSON.stringify({providerId: id, channel: last, channels: [last]})
      : undefined;
  useEffect(() => {
    setPreviewUnavailable(false);
    const subscription = DeviceEventEmitter.addListener(
      'skyplayTVPreviewError',
      (event: unknown) => {
        if (
          event &&
          typeof event === 'object' &&
          'channelId' in event &&
          event.channelId === last?.id
        )
          setPreviewUnavailable(true);
      },
    );
    return () => subscription.remove();
  }, [last?.id]);
  const remember = useCallback(
    (key: string) => {
      position.focus = `tv-channel-${key}`;
      (position.selections ??= {})[scope] = key;
    },
    [position, scope],
  );
  const syncRailRevision = useCallback((received?: number) => {
    if (received !== undefined && received <= railRevisionRef.current)
      return false;
    const next = received ?? railRevisionRef.current + 1;
    railRevisionRef.current = next;
    setRailRevision(next);
    return true;
  }, []);
  const selectRailView = useCallback(
    (next: TVRailPage, receivedRevision?: number) => {
      if (!syncRailRevision(receivedRevision)) return;
      const nextView: TVView = next === 'channels' ? 'countries' : next;
      focusIntent.current = undefined;
      focusRequested.current = false;
      position.view = nextView;
      setView(nextView);
    },
    [position, syncRailRevision],
  );
  useEffect(() => {
    if (!enabled) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [enabled]);
  useEffect(() => {
    if (previousProvider.current !== id) {
      setLast(undefined);
      previousProvider.current = id;
    }
  }, [id]);
  useEffect(() => {
    position.providerId = id;
    position.sourceId = sourceId;
    position.view = view;
    position.country = country;
    position.group = group;
    position.last = last;
  }, [position, id, sourceId, view, country, group, last]);
  const go = useCallback(
    (next: TVView) => {
      const currentRail = view === 'home' ? 'home' : view === 'guide' ? 'guide' : 'channels';
      const nextRail = next === 'home' ? 'home' : next === 'guide' ? 'guide' : 'channels';
      if (currentRail !== nextRail) syncRailRevision();
      position.view = next;
      focusIntent.current = undefined;
      focusRequested.current = true;
      setView(next);
      requestAnimationFrame(() => viewRailRef.current?.requestTVFocus?.());
    },
    [position, view, syncRailRevision],
  );
  backHandlerRef.current = () => {
    if (sourcePickerOpen) {
      closeSourcePicker();
      return true;
    }
    if (view === 'home') return false;
    go(view === 'channels' ? 'countries' : 'home');
    return true;
  };
  useEffect(() => {
    if (!enabled) setSourcePickerOpen(false);
  }, [enabled]);
  useEffect(() => {
    if (!nativeCategoryBar) return;
    const subscription = DeviceEventEmitter.addListener(
      'skyplayCategoryChanged',
      (value: unknown) => {
        const selection = parseCategorySelectionFor(value, tvRailPages);
        if (selection) selectRailView(selection.group, selection.revision);
      },
    );
    return () => subscription.remove();
  }, [selectRailView]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      controller.current?.abort();
      backHandlerRef.current = null;
    };
  }, [backHandlerRef]);
  useEffect(() => {
    const refresh = () => {
      addons
        .lastTV()
        .then(value => {
          if (
            alive.current &&
            providerRef.current === id &&
            value &&
            (value.providerId === id || (id === coreTV.id && value.providerId === 'org.skyplay.iptv-org')) &&
            (value.channel.sourceId === sourceId || !accountHydrated.current)
          ) {
            if (!accountHydrated.current && position.sourceId === undefined) {setSourceId(value.channel.sourceId); setCountry(value.channel.country); position.sourceId = value.channel.sourceId;}
            accountHydrated.current = true;
            setLast(value.channel);
            position.last = value.channel;
          }
        })
        .catch(() => {});
    };
    refresh();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [id, position, sourceId]);
  useEffect(() => {
    const abort = new AbortController();
    if (id && enabled)
      addons
        .tvCountries(id, abort.signal, sourceId)
        .then(value => {
          if (!abort.signal.aborted) setCountries(value);
        })
        .catch(() => {
          if (!abort.signal.aborted) setError(fr.tvLoadError);
        });
    return () => abort.abort();
  }, [id, enabled, revision, sourceId]);
  useEffect(() => {
    const abort = new AbortController();
    controller.current = abort;
    pendingPage.current = false;
    if (!id || !enabled) {
      setBusy(false);
      return () => abort.abort();
    }
    if (loadedScope.current === `${scope}:${revision}`)
      return () => abort.abort();
    setChannels([]);
    setCursor(null);
    setGroups([]);
    setPrograms({});
    setError('');
    setBusy(true);
    addons
      .tvChannels(
        id,
        { country, group, ...(sourceId ? { sourceId } : {}) },
        abort.signal,
      )
      .then(page => {
        if (abort.signal.aborted) return;
        loadedScope.current = `${scope}:${revision}`;
        setChannels(page.items);
        setGroups(page.groups);
        setCursor(page.nextCursor);
        setVisible(page.items.slice(0, 8).map(channel => channel.id));
      })
      .catch(() => {
        if (!abort.signal.aborted) setError(fr.tvLoadError);
      })
      .finally(() => {
        if (!abort.signal.aborted) setBusy(false);
      });
    return () => abort.abort();
  }, [id, country, group, enabled, revision, scope, sourceId]);
  useEffect(() => {
    if (!enabled || !focusRequested.current) return;
    let target: string | undefined;
    const requested = focusIntent.current;
    if (requested === 'tv-view-rail') {
      focusRequested.current = false;
      return;
    }
    const requestedTarget = requested;
    if (requestedTarget && navigator.current?.target(requestedTarget)) {
      target = requestedTarget;
    }
    if (!target && view === 'countries') {
      if (!countries.length && !error) return;
      target = countries.length
        ? `tv-country-${
            countries.some(value => value.code === country)
              ? country
              : countries[0]!.code
          }`
        : error
          ? 'tv-retry'
          : 'tv-view-rail';
    }
    if (
      !target &&
      view === 'channels' &&
      loadedScope.current === `${scope}:${revision}`
    ) {
      target = channels.length
        ? `tv-channel-${
            channels.find(value => value.id === position.selections?.[scope])
              ?.id ?? channels[0]!.id
          }`
        : error
          ? 'tv-retry'
          : 'tv-change-country';
    }
    if (!target && view === 'home') {
      if (
        requested?.startsWith('tv-channel-') &&
        loadedScope.current !== `${scope}:${revision}`
      )
        return;
      target = id ? 'tv-home-play' : 'tv-view-rail';
    }
    if (!target && view === 'guide') {
      if (!channels.length && loadedScope.current !== `${scope}:${revision}`)
        return;
      target = channels.length ? 'tv-now' : 'empty-extensions';
    }
    if (!target) return;
    if (target === 'tv-view-rail') {
      focusRequested.current = false;
      requestAnimationFrame(() => viewRailRef.current?.requestTVFocus?.());
      return;
    }
    const fallbackTarget = target;
    const timer = requestAnimationFrame(() => {
      focusRequested.current = false;
      restoreFocus(
        requestedTarget && navigator.current?.target(requestedTarget)
          ? requestedTarget
          : fallbackTarget,
      );
    });
    return () => cancelAnimationFrame(timer);
  }, [
    enabled,
    view,
    countries,
    channels,
    country,
    scope,
    revision,
    position,
    id,
    navigator,
    restoreFocus,
  ]);
  const loadMore = () => {
    if (!id || busy || !cursor || pendingPage.current || !enabled) return;
    pendingPage.current = true;
    const requested = scope;
    setBusy(true);
    addons
      .tvChannels(
        id,
        { country, group, cursor, ...(sourceId ? { sourceId } : {}) },
        controller.current?.signal,
      )
      .then(page => {
        if (
          !alive.current ||
          requested !== scopeRef.current ||
          controller.current?.signal.aborted
        )
          return;
        setChannels(old => [
          ...old,
          ...page.items.filter(
            item => !old.some(value => value.id === item.id),
          ),
        ]);
        setCursor(page.nextCursor);
      })
      .catch(() => {
        if (
          alive.current &&
          requested === scopeRef.current &&
          !controller.current?.signal.aborted
        )
          setError(fr.tvLoadError);
      })
      .finally(() => {
        if (alive.current && requested === scopeRef.current) {
          pendingPage.current = false;
          setBusy(false);
        }
      });
  };
  const requestedIds = (
    view === 'home'
      ? [last?.id, ...channels.slice(0, 8).map(channel => channel.id)].filter(
          (value): value is string => !!value,
        )
      : visible
  )
    .filter(value => programs[value] === undefined)
    .slice(0, 8)
    .sort()
    .join('\n');
  useEffect(() => {
    const abort = new AbortController();
    if (
      !id ||
      !requestedIds ||
      !enabled ||
      view === 'countries'
    ) {
      setGuidePending(false);
      return () => abort.abort();
    }
    setGuidePending(true);
    const ids = [...new Set(requestedIds.split('\n'))];
    addons
      .tvGuide(id, ids, abort.signal, sourceId)
      .then(result => {
        if (abort.signal.aborted) return;
        setPrograms(old => ({
          ...old,
          ...Object.fromEntries(
            ids.map(key => [
              key,
              result.channels.find(row => row.id === key)?.programs ?? [],
            ]),
          ),
        }));
        setGuideUnavailable(result.unavailable);
      })
      .catch(() => {
        if (!abort.signal.aborted) {
          setPrograms(old => ({
            ...old,
            ...Object.fromEntries(ids.map(key => [key, []])),
          }));
          setGuideUnavailable(true);
        }
      })
      .finally(() => {
        if (!abort.signal.aborted) setGuidePending(false);
      });
    return () => abort.abort();
  }, [id, requestedIds, enabled, view, sourceId]);
  const play = useCallback(
    (channel: TVChannel) => {
      if (!id) return;
      setError('');
      addons
        .playTV(id, channel, channels)
        .then(() => {
          if (alive.current && providerRef.current === id) setLast(channel);
        })
        .catch(() => {
          if (alive.current && providerRef.current === id)
            setError(fr.tvStreamError);
        });
    },
    [id, channels],
  );
  const viewability = useRef(
    ({ viewableItems }: { viewableItems: { item: TVChannel }[] }) =>
      setVisible(viewableItems.map(value => value.item.id)),
  ).current;
  const guideChannels: Channel[] = useMemo(
    () =>
      channels.map((channel, index) => {
        const schedule = programs[channel.id] ?? [];
        const current = currentProgram(schedule, now);
        const image = current?.imageUrl ?? channel.logo;
        return {
          id: channel.id,
          key: channel.id,
          pluginId: id ?? '',
          instanceId: id ?? '',
          name: channel.name.slice(0, 80),
          number: index + 1,
          artwork: image ? { uri: image } : null,
          current: current?.title ?? fr.tvNoProgram,
          next: '',
          start: current ? tvClock(current.startsAt) : '00:00',
          end: current ? tvClock(current.endsAt) : '00:00',
          programs: schedule,
        };
      }),
    [channels, programs, now, id],
  );
  const activeRailPage: TVRailPage =
    view === 'countries' ? 'channels' : view;
  const rememberedViewFocus = position.focusByView?.[view];
  const selectedCountry = countries.some(value => value.code === country)
    ? country
    : countries[0]?.code;
  const railEntryCandidates = [
    ...(rememberedViewFocus ? [rememberedViewFocus] : []),
    ...(view === 'home'
      ? ['tv-home-play']
      : view === 'countries'
        ? selectedCountry
          ? [`tv-country-${selectedCountry}`]
          : error
            ? ['tv-retry']
            : []
        : view === 'channels'
          ? [
              ...(position.selections?.[scope]
                ? [`tv-channel-${position.selections[scope]}`]
                : []),
              ...(channels[0] ? [`tv-channel-${channels[0].id}`] : []),
              'tv-change-country',
            ]
          : channels.length
            ? ['tv-now']
            : ['empty-extensions']),
  ];
  const railEntryId =
    railEntryCandidates.find(candidate =>
      navigator.current?.target(candidate),
    ) ?? railEntryCandidates[0];
  const railDestination = useRef<((tag?: number) => void) | null>(null);
  useEffect(() => {
    const target = railEntryId
      ? navigator.current?.target(railEntryId)
      : undefined;
    const tag = target ? findNodeHandle(target) : null;
    railDestination.current?.(tag ?? undefined);
  }, [navigator, railEntryId, channels, countries, view, error]);
  useTVEventHandler(event => {
    if (nativeCategoryBar || !enabled || !viewRailFocused.current) return;
    if (event.eventType === 'down') {
      if (event.eventKeyAction === 1 && railPressed.current.delete('down'))
        return;
      if (event.eventKeyAction === 0) railPressed.current.add('down');
      if (railEntryId) navigator.current?.request(railEntryId);
      return;
    }
    if (
      event.eventKeyAction === 1 &&
      railPressed.current.delete(event.eventType)
    )
      return;
    if (event.eventKeyAction === 0)
      railPressed.current.add(event.eventType);
    const step =
      event.eventType === 'right' ? 1 : event.eventType === 'left' ? -1 : 0;
    const next = tvRailPages[tvRailPages.indexOf(activeRailPage) + step];
    if (step && next) {
      playCategorySound(
        tvRailPages.indexOf(activeRailPage),
        tvRailPages.indexOf(next),
      );
      selectRailView(next);
    }
  });
  const backdrop =
    last ? currentProgram(programs[last.id], now)?.imageUrl : undefined;
  const showLiveBackdrop = view === 'home' && !!last;
  return (
    <View style={styles.viewport}>
      {showLiveBackdrop && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {backdrop && <Artwork kind={{ uri: backdrop }} />}
          {previewSession && (
            <TVLivePreview
              style={StyleSheet.absoluteFill}
              session={previewSession}
              active={enabled && !sourcePickerOpen}
            />
          )}
          <View style={styles.backdropShade} />
        </View>
      )}
      <View style={[styles.page, { paddingTop: headerInset }]}>
        <CategoryRailBar
          pages={tvRailPages}
          labels={tvRailLabels}
          testID="tv-view-rail"
          active={activeRailPage}
          barRef={viewRailRef}
          preferred={initialFocus === 'tv-view-rail'}
          destinationRef={railDestination}
          entryIds={tvRailPages.map(page =>
            page === activeRailPage ? railEntryId ?? '' : '',
          )}
          focusScope={navigator.current?.group}
          revision={railRevision}
          enabled={enabled}
          onSelect={selectRailView}
          onFocus={() => {
            viewRailFocused.current = true;
            if (focusIntent.current === 'tv-view-rail')
              focusRequested.current = false;
            position.focus = 'tv-view-rail';
            onRailFocus();
          }}
          onBlur={() => {
            viewRailFocused.current = false;
            railPressed.current.clear();
          }}
          style={styles.tabs}
        />
        {!provider ? (
          <View style={styles.empty}>
            <Copy style={styles.heading}>{fr.television}</Copy>
            <Copy>{fr.tvProviderMissing}</Copy>
          </View>
        ) : (
          <>
            {!!error && (
              <View style={styles.status} accessibilityLiveRegion="polite">
                <Copy>{error}</Copy>
                <Command
                  id="tv-retry"
                  title={fr.retry}
                  action={() => retry(value => value + 1)}
                />
              </View>
            )}
            {view === 'countries' ? (
              <FlatList
                data={countries}
                key="countries"
                numColumns={5}
                initialScrollIndex={Math.max(
                  0,
                  Math.floor(
                    countries.findIndex(item => item.code === country) / 5,
                  ),
                )}
                getItemLayout={(_, index) => ({
                  index,
                  length: 128,
                  offset: index * 128,
                })}
                keyExtractor={item => item.code}
                columnWrapperStyle={{ gap: 12 }}
                contentContainerStyle={{ gap: 12, padding: 5 }}
                renderItem={({ item }) => (
                  <MetroTile
                    id={`tv-country-${item.code}`}
                    label={item.name}
                    onPress={() => {
                      setCountry(item.code);
                      setGroup(undefined);
                      go('channels');
                    }}
                    style={styles.country}
                  >
                    <Copy style={styles.heading}>{item.code}</Copy>
                    <Copy lines={1}>{item.name}</Copy>
                  </MetroTile>
                )}
              />
            ) : view === 'guide' ? (
              <>
                <LiveScreen
                  channels={guideChannels}
                  guide
                  immersive
                  active={enabled}
                  extensions={services}
                  onMore={loadMore}
                  onVisibleChannels={ids =>
                    setVisible(old =>
                      old.join('\n') === ids.join('\n') ? old : ids,
                    )
                  }
                  onPlay={key => {
                    const channel = channels.find(value => value.id === key);
                    if (channel) play(channel);
                  }}
                />
              </>
            ) : view === 'channels' ? (
              <>
                <View style={styles.groups}>
                  <Command
                    id="tv-change-country"
                    title={`${country} · ${fr.tvCountries}`}
                    action={() => go('countries')}
                  />
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8 }}
                  >
                    <Command
                      id="tv-group-all"
                      title={fr.tvAllChannels}
                      action={() => setGroup(undefined)}
                    />
                    {groups.map(value => (
                      <Command
                        key={value}
                        id={`tv-group-${value}`}
                        title={value}
                        action={() => setGroup(value)}
                      />
                    ))}
                  </ScrollView>
                </View>
                <FlatList
                  key={`${country}-${group ?? ''}`}
                  data={channels}
                  numColumns={4}
                  initialScrollIndex={Math.max(
                    0,
                    Math.floor(
                      channels.findIndex(
                        item => item.id === position.selections?.[scope],
                      ) / 4,
                    ),
                  )}
                  getItemLayout={(_, index) => ({
                    index,
                    length: 220,
                    offset: index * 220,
                  })}
                  keyExtractor={channel => channel.id}
                  columnWrapperStyle={{ gap: 12 }}
                  contentContainerStyle={{ gap: 12, padding: 5 }}
                  initialNumToRender={8}
                  maxToRenderPerBatch={4}
                  windowSize={3}
                  onViewableItemsChanged={viewability}
                  onEndReached={loadMore}
                  onEndReachedThreshold={0.6}
                  renderItem={({ item }) => (
                    <ChannelCard
                      channel={item}
                      programs={programs[item.id]}
                      pending={guidePending}
                      now={now}
                      play={play}
                      remember={remember}
                    />
                  )}
                  ListEmptyComponent={
                    !busy ? (
                      <View style={styles.status}>
                        <Copy>{fr.tvNoChannels}</Copy>
                      </View>
                    ) : null
                  }
                  ListFooterComponent={
                    busy ? (
                      <ActivityIndicator color={theme.colors.accent} />
                    ) : null
                  }
                />
              </>
            ) : (
              <TVHomeRails
                enabled={enabled}
                loading={busy}
                last={last}
                previewActive={!!previewSession && enabled && !sourcePickerOpen}
                previewError={previewUnavailable}
                now={now}
                programs={programs}
                channels={channels}
                groups={groups}
                homeScrollOffset={position.homeScrollOffset ?? 0}
                onHomeScroll={offset => {
                  position.homeScrollOffset = offset;
                }}
                resume={() => {
                  if (last) play(last);
                  else if (channels[0]) play(channels[0]);
                  else go('countries');
                }}
                countries={() => go('countries')}
                guide={() => go('guide')}
                chooseGroup={value => {
                  setGroup(value);
                  go('channels');
                }}
                renderChannel={(channel, onFocused) => (
                  <ChannelCard
                    channel={channel}
                    programs={programs[channel.id]}
                    pending={guidePending}
                    now={now}
                    play={play}
                    onFocus={onFocused}
                    remember={key => {
                      remember(key);
                    }}
                  />
                )}
              />
            )}
            {(busy || guidePending) && (
              <View style={styles.loading}>
                <ActivityIndicator color={theme.colors.accent} size="small" />
                <Copy style={styles.muted}>
                  {busy ? fr.tvLoadingChannels : fr.tvLoadingGuide}
                </Copy>
              </View>
            )}
            {guideUnavailable && (
              <View style={styles.status}>
                <Copy style={styles.muted}>{fr.tvUnavailableGuide}</Copy>
              </View>
            )}
          </>
        )}
      </View>
      {sourcePickerOpen && (
        <TVSourceSidebar
          enabled={enabled}
          selectedSourceId={sourceId}
          accounts={accounts}
          loading={accountsLoading}
          error={accountsError}
          close={closeSourcePicker}
          select={switchAccount}
          manage={() => {
            setSourcePickerOpen(false);
            services();
          }}
          retry={() => retry(value => value + 1)}
        />
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  viewport: { width: '100%', flex: 1 },
  page: { width: 1104, flex: 1, alignSelf: 'center' },
  backdropShade: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.34)',
  },
  tabs: { marginTop: 0, marginBottom: 12, height: 56 },
  command: {
    height: 42,
    paddingHorizontal: 4,
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  heading: { fontSize: 26, fontWeight: '300' },
  muted: { fontSize: 14, color: theme.colors.muted },
  empty: {
    gap: 18,
    marginTop: 24,
    padding: 20,
    alignSelf: 'flex-start',
    backgroundColor: theme.colors.videoSurface,
  },
  status: {
    flexDirection: 'row',
    gap: 20,
    alignItems: 'center',
    marginBottom: 12,
    padding: 10,
    alignSelf: 'flex-start',
    backgroundColor: theme.colors.videoSurface,
  },
  country: {
    width: 208,
    height: 116,
    padding: 18,
    justifyContent: 'space-between',
    backgroundColor: theme.colors.surface,
  },
  groups: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  card: { width: 264, height: 190, backgroundColor: theme.colors.surface },
  cardArt: {
    height: 118,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  cardLogo: { width: 148, height: 76 },
  cardCaption: { padding: 8, gap: 3 },
  progress: { height: 3, backgroundColor: theme.colors.line },
  loading: {
    height: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 10,
    backgroundColor: theme.colors.videoSurface,
    alignSelf: 'flex-start',
  },
});
