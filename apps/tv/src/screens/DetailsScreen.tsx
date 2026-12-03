import {mediaMetadata} from '../components/mediaMetadata';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  TVFocusGuideView,
  View,
} from 'react-native';
import type {
  CatalogItem,
  Media,
  MediaEpisode,
  PlaybackSource,
  RemoteEpisodePage,
  EpisodeSelection,
} from '@skyplay/plugin-sdk';
import {
  Fade,
  FocusScope,
  MetroIcon,
  MetroTile,
  Panorama,
  playInterfaceSound,
  slideEasing,
  theme,
  useMotion,
} from '@skyplay/metro-ui';
import type { FocusNavigator } from '@skyplay/metro-ui';
import {addons} from '../addons/client';
import {addonMedia} from '../addons/catalog';
import { Artwork } from '../components/Artwork';
import { Copy } from '../components/Primitives';
import { fr } from '../configuration/strings';
import { navigationPanelStyles as panelStyles } from '../navigation/panelStyles';

/** Full-bleed atmospheric artwork with dark Netflix-style scrim for legibility. */
export const DetailBackdrop = React.memo(function DetailBackdropView({
  artwork,
}: {
  artwork: Media['artwork'];
}) {
  const motion = useMotion();
  const fade = useRef(new Animated.Value(motion ? 0 : 1)).current;
  useEffect(() => {
    fade.setValue(motion ? 0 : 1);
    if (!motion) return;
    const animation = Animated.timing(fade, {
      toValue: 1,
      duration: theme.motion.panorama,
      easing: slideEasing,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [artwork, fade, motion]);
  return (
    <Animated.View
      pointerEvents="none"
      renderToHardwareTextureAndroid
      style={[styles.backdropRoot, { opacity: fade }]}
    >
      <View style={styles.backdropArtwork}>
        <Artwork kind={artwork} />
      </View>
      <Fade
        color={theme.colors.background}
        alphaStops={[1, 1, 0.94, 0.75, 0.35, 0.06, 0]}
        style={StyleSheet.absoluteFill}
      />
      <Fade
        color={theme.colors.background}
        alphaStops={[0.45, 0.12, 0]}
        vertical
        style={styles.scrimTop}
      />
      <Fade
        color={theme.colors.background}
        alphaStops={[0.6, 0.3, 0]}
        vertical
        reverse
        style={styles.scrimBottom}
      />
    </Animated.View>
  );
});

type PickerTarget = {
  triggerId: string;
  title: string;
  sources: PlaybackSource[];
  episode?: MediaEpisode;
};

export function DetailsScreen({
  item: initialItem,
  favorite,
  toggleFavorite,
  available,
  onSourcePickerChange,
  onRestoreFocus,
  backHandlerRef,
}: {
  item: CatalogItem;
  favorite: boolean;
  toggleFavorite: () => void;
  available: boolean;
  onSourcePickerChange: (picker: SourcePickerState | null) => void;
  onRestoreFocus?: (id: string) => void;
  backHandlerRef?: React.MutableRefObject<(() => boolean) | null>;
}) {
  const [item, setItem] = useState(initialItem);
  const [remoteBusy, setRemoteBusy] = useState(false);
  const [resolving, setResolving] = useState(false);
  const resolution = useRef<AbortController | null>(null);
  const resolutionTrigger = useRef('detail-primary');
  const [episodeCursor, setEpisodeCursor] = useState<string | null>(null);
  const sourceRequest = useRef(0);
  const episodeRequest = useRef(0);
  const episodeController = useRef<AbortController | null>(null);
  const [episodeInfo, setEpisodeInfo] = useState<RemoteEpisodePage>();
  const [episodesLoading, setEpisodesLoading] = useState(false);
  const [chosenSeason, setChosenSeason] = useState<string>();
  const [chosenVersion, setChosenVersion] = useState<string>();
  const seasonList = useRef<ScrollView>(null);
  const [episodeViewportHeight, setEpisodeViewportHeight] = useState(320);
  const remoteError = useCallback((error: unknown) => error instanceof Error && error.message.includes('HTTP_403') ? fr.readerBlocked : error instanceof Error && error.message.includes('ADDON_TIMEOUT') ? fr.readerTimeout : fr.readerUnavailable, []);
  const episodes = item.episodes ?? [];
  const hasEpisodes = item.type === 'series' && (episodes.length > 0 || !!item.addonId);
  const [activeEpisodeId, setActiveEpisodeId] = useState(episodes[0]?.id);
  const activeEpisode =
    episodes.find(episode => episode.id === activeEpisodeId) ?? episodes[0];
  const [view, setView] = useState<'overview' | 'episodes'>('overview');
  const hasSwitchedView = useRef(false);
  const [selectedSource, setSelectedSource] = useState(item.sources[0]?.id);
  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null);
  const pickerRef = useRef<PickerTarget | null>(null);
  const [notice, setNotice] = useState<string>();

  const loadEpisodes = useCallback(async (selection?: EpisodeSelection, cursor?: string) => {
    if (!initialItem.addonId || !available) return;
    episodeController.current?.abort();
    const controller = new AbortController(); episodeController.current = controller;
    const request = ++episodeRequest.current;
    setEpisodesLoading(true); setNotice(undefined);
    if (!cursor) {
      setItem(old => ({...old, episodes: []})); setEpisodeCursor(null); setActiveEpisodeId(undefined);
      if (selection?.seasonId) setChosenSeason(selection.seasonId);
      if (selection?.version) setChosenVersion(selection.version);
    }
    try {
      const page = await addons.episodes(initialItem.addonId, initialItem.id, cursor, selection, controller.signal);
      if (request !== episodeRequest.current || controller.signal.aborted) return;
      setEpisodeInfo(page); setChosenSeason(page.selectedSeasonId); setChosenVersion(page.selectedVersion); setEpisodeCursor(page.nextCursor);
      setItem(old => ({...old, episodes: [...(cursor ? old.episodes ?? [] : []), ...page.items.map(episode => ({...episode, durationMinutes: episode.durationMinutes ?? null}))]}));
    } catch (error) {if (request === episodeRequest.current && !controller.signal.aborted) setNotice(remoteError(error));}
    finally {if (request === episodeRequest.current) {setEpisodesLoading(false); episodeController.current = null;}}
  }, [initialItem.addonId, initialItem.id, available, remoteError]);
  useEffect(() => {
    if (!initialItem.addonId || !available) return;
    let active = true;
    const id = initialItem.addonId;
    addons.details(id, initialItem.id).then(details => {
      if (!active) return;
      const next = addonMedia(id, details);
      setItem(old => ({...old, ...next, type: old.type, artwork: next.artwork ?? old.artwork, episodes: old.episodes}));
    }).catch(() => {});
    if (initialItem.type === 'series') loadEpisodes();
    const invalidate = () => {episodeRequest.current++; episodeController.current?.abort(); sourceRequest.current++; resolution.current?.abort(); resolution.current = null;};
    return () => {active = false; invalidate();};
  }, [initialItem, available, loadEpisodes]);
  const playSource = async (source: PlaybackSource) => {
    if (source.kind !== 'remote') return;
    try {const {id, label, url, format, referer, language, quality} = source; await addons.play({id, label, url, format, referer, language, quality}, item.title);} catch (error) {setNotice(remoteError(error));}
  };
  const sourcesFor = (episode?: MediaEpisode) =>
    episode?.sources?.length ? episode.sources : item.sources;

  useEffect(
    () => () => {
      onSourcePickerChange(null);
    },
    [onSourcePickerChange],
  );

  const closePicker = (restore = true) => {
    const trigger = pickerRef.current?.triggerId;
    pickerRef.current = null;
    setPickerTarget(null);
    onSourcePickerChange(null);
    if (restore && trigger) onRestoreFocus?.(trigger);
  };

  const openPicker = (target: PickerTarget) => {
    pickerRef.current = target;
    setPickerTarget(target);
    onSourcePickerChange({
      target,
      selectedSource,
      onSelect: source => {
        setSelectedSource(source.id);
        if (target.episode) setActiveEpisodeId(target.episode.id);
        if (source.kind === 'remote') {playSource(source); closePicker(true); return;}
        setNotice(
          fr.playbackSelected(
            target.title,
            `${source.label} (${source.quality})`,
          ),
        );
        closePicker(true);
      },
      onClose: () => {
        playInterfaceSound('back');
        closePicker(true);
      },
    });
  };

  const activatePlay = async (triggerId: string, episode?: MediaEpisode) => {
    if (!available) {
      setNotice(item.addonId ? fr.providerUnavailable : fr.noSources);
      return;
    }
    if (item.addonId && item.type === 'series' && !episode) {openEpisodes(); return;}
    let candidateSources = sourcesFor(episode);
    if (item.addonId) {
      if (remoteBusy) return;
      const request = ++sourceRequest.current;
      const controller = new AbortController(); resolution.current = controller; resolutionTrigger.current = triggerId;
      setRemoteBusy(true); setResolving(true); setNotice(undefined);
      onRestoreFocus?.('detail-resolve-cancel');
      try {
        const result = await addons.sources(item.addonId, item.id, episode?.id, controller.signal);
        if (request !== sourceRequest.current) return;
        candidateSources = result.map(source => ({...source, kind: 'remote' as const}));
      } catch (error) {if (request === sourceRequest.current) setNotice(remoteError(error)); return;}
      finally {if (request === sourceRequest.current) {resolution.current = null; setRemoteBusy(false); setResolving(false); onRestoreFocus?.(triggerId);}}
    }
    if (!candidateSources.length) {setNotice(item.addonId ? fr.readerUnavailable : fr.noSources); return;}
    const targetTitle = episode
      ? `${item.title} · ${fr.episodeCode(episode.season, episode.number)}`
      : item.title;
    if (candidateSources.length === 1) {
      const single = candidateSources[0]!;
      setSelectedSource(single.id);
      if (episode) setActiveEpisodeId(episode.id);
      if (single.kind === 'remote') {await playSource(single); return;}
      setNotice(
        fr.playbackSelected(targetTitle, `${single.label} (${single.quality})`),
      );
      return;
    }
    openPicker({
      triggerId,
      title: targetTitle,
      sources: candidateSources,
      episode,
    });
  };

  const openEpisodes = () => {
    hasSwitchedView.current = true;
    setView('episodes');
    onRestoreFocus?.(
      activeEpisode ? `episode-${activeEpisode.id}` : 'episodes-back',
    );
  };

  const cancelResolution = () => {
    sourceRequest.current++; resolution.current?.abort(); resolution.current = null;
    setRemoteBusy(false); setResolving(false); onRestoreFocus?.(resolutionTrigger.current);
  };
  const closeEpisodes = () => {
    hasSwitchedView.current = true;
    setView('overview');
    onRestoreFocus?.('detail-episodes');
  };

  useEffect(() => {
    if (!backHandlerRef) return;
    backHandlerRef.current = () => {
      if (resolution.current) {playInterfaceSound('back'); cancelResolution(); return true;}
      if (pickerTarget) {
        playInterfaceSound('back');
        closePicker(true);
        return true;
      }
      if (view === 'episodes') {
        playInterfaceSound('back');
        closeEpisodes();
        return true;
      }
      return false;
    };
    return () => {
      backHandlerRef.current = null;
    };
  });

  const primaryLabel =
    hasEpisodes && activeEpisode
      ? fr.playEpisode(activeEpisode.season, activeEpisode.number)
      : fr.playContent;

  const overviewBody = (
    <View style={styles.heroColumn}>
      <Copy lines={2} style={styles.title}>
        {item.title}
      </Copy>
      <View style={styles.metaRow}>
        <Copy style={styles.meta}>
          {mediaMetadata(item, true)}
          {episodes.length > 0 && ` · ${episodesLoading ? fr.episodesLoading : fr.episodeCount(episodeInfo?.total ?? episodes.length)}`}
          {!item.addonId && ` · ${fr.demoContent}`}
        </Copy>
      </View>
      <Copy lines={4} style={styles.description}>
        {item.description}
      </Copy>
      {(activeEpisode || item.episode) && (
        <Copy lines={1} style={styles.episode}>
          {activeEpisode
            ? `${fr.episodeCode(
                activeEpisode.season,
                activeEpisode.number,
              )} — ${activeEpisode.title}`
            : item.episode}
        </Copy>
      )}
      <View style={styles.actions}>
        <MetroTile
          id="detail-primary"
          variant="control"
          label={primaryLabel}
          onPress={() => activatePlay('detail-primary', activeEpisode)}
          style={styles.actionRow}
        >
          <View style={styles.actionInner}>
            <View style={styles.actionLead}>
              <MetroIcon name="play" size={18} />
              <Copy lines={1} style={styles.actionText}>
                {primaryLabel}
              </Copy>
            </View>
          </View>
        </MetroTile>
        {hasEpisodes && (
          <MetroTile
            id="detail-episodes"
            variant="control"
            label={`${fr.episodes} (${episodes.length})`}
            onPress={openEpisodes}
            style={styles.actionRow}
          >
            <View style={styles.actionInner}>
              <View style={styles.actionLead}>
                <MetroIcon name="guide" size={18} />
                <Copy lines={1} style={styles.actionText}>
                  {fr.episodes}
                </Copy>
              </View>
            </View>
          </MetroTile>
        )}
        <MetroTile
          id="detail-favorite"
          variant="control"
          label={favorite ? fr.unfavorite : fr.favorite}
          onPress={toggleFavorite}
          style={styles.actionRow}
        >
          <View style={styles.actionInner}>
            <View style={styles.actionLead}>
              <Copy style={styles.favoriteGlyph}>{favorite ? '✓' : '＋'}</Copy>
              <Copy lines={1} style={styles.actionText}>
                {favorite ? fr.unfavorite : fr.favorite}
              </Copy>
            </View>
          </View>
        </MetroTile>
      </View>

      {notice && (
        <View testID="detail-notice" style={styles.noticeBox}>
          <Copy lines={3} style={styles.notice}>
            {notice}
          </Copy>
        </View>
      )}
    </View>
  );

  const episodesBody = (
    <View testID="detail-episodes-view" style={styles.episodesRoot}>
      <View style={styles.episodesHeader}>
        <MetroTile
          id="episodes-back"
          variant="control"
          sound={false}
          label={fr.backToDetails}
          onPress={() => {
            playInterfaceSound('back');
            closeEpisodes();
          }}
          style={styles.episodesBackButton}
        >
          <View style={styles.episodesBackInner}>
            <MetroIcon name="back" size={18} />
            <Copy style={styles.episodesBackLabel}>{fr.backToDetails}</Copy>
          </View>
        </MetroTile>
        <View style={styles.episodesHeading}>
          <Copy lines={1} style={styles.episodesTitle}>
            {item.title} / {episodeInfo?.seasons?.find(season => season.id === chosenSeason)?.title ?? fr.seasonLabel(activeEpisode?.season ?? 1)}
          </Copy>
          <Copy style={styles.episodesCount}>
            {episodesLoading ? fr.episodesLoading : fr.episodeCount(episodeInfo?.total ?? episodes.length)}
          </Copy>
        </View>
      </View>
      {!!episodeInfo?.seasons?.length && <ScrollView ref={seasonList} horizontal focusable={false} style={styles.seasonChoices} contentContainerStyle={styles.seasonContent}>
        {episodeInfo.seasons.map((season, index) => <MetroTile key={season.id} id={`season-${season.id}`} variant="control" selected={chosenSeason === season.id}
          label={season.title} style={[styles.seasonChoice, chosenSeason === season.id && styles.selectedChoice]}
          onFocused={() => seasonList.current?.scrollTo({x: Math.max(0, index * 168 - 168), animated: false})}
          onPress={() => {if (!resolving && chosenSeason !== season.id) {setChosenVersion(undefined); setEpisodeInfo(old => old ? {...old, versions: [], total: undefined, selectedVersion: undefined} : old); loadEpisodes({seasonId: season.id});}}}><Copy lines={1}>{season.title}</Copy></MetroTile>)}
      </ScrollView>}
      {!!episodeInfo?.versions?.length && <View style={styles.versionChoices}>
        {episodeInfo.versions.map(version => <MetroTile key={version.id} id={`version-${version.id}`} variant="control" selected={chosenVersion === version.id}
          label={version.label} style={[styles.versionChoice, chosenVersion === version.id && styles.selectedChoice]}
          onPress={() => {if (!resolving && chosenVersion !== version.id) loadEpisodes({seasonId: chosenSeason, version: version.id});}}><Copy>{version.label}</Copy></MetroTile>)}
      </View>}
      {episodesLoading && <View style={styles.episodeLoading}><ActivityIndicator color={theme.colors.accent} /><Copy>{fr.episodesLoading}</Copy></View>}
      {!episodesLoading && !episodes.length && <Copy style={styles.episodesEmpty}>{notice ? '' : fr.episodesUnavailable}</Copy>}
      <View style={{flex: 1, minHeight: 0}} onLayout={event => {
        const height = Math.floor(event.nativeEvent.layout.height);
        if (height > 0) setEpisodeViewportHeight(previous => previous === height ? previous : height);
      }}>
      <FlatList
        data={episodes}
        keyExtractor={episode => episode.id}
        style={[styles.episodesList, {height: episodeViewportHeight, flex: 0}]}
        contentContainerStyle={styles.episodesListContent}
        removeClippedSubviews={false}
        ListFooterComponent={episodeCursor && item.addonId ? <MetroTile id="episodes-more" variant="control" label={fr.episodesMore} style={styles.actionRow} onPress={() => {
          if (!episodesLoading && !resolving) loadEpisodes({seasonId: chosenSeason, version: chosenVersion}, episodeCursor);
        }}><Copy>{fr.episodesMore}</Copy></MetroTile> : null}
        renderItem={({ item: episode }) => {
          const epSources = sourcesFor(episode);
          const isActive = episode.id === activeEpisode?.id;
          return (
            <MetroTile
              id={`episode-${episode.id}`}
              variant="control"
              selected={isActive}
              label={`${fr.episodeCode(episode.season, episode.number)} ${
                episode.title
              }`}
              onPress={() => activatePlay(`episode-${episode.id}`, episode)}
              style={[styles.episodeRow, isActive && styles.episodeRowActive]}
            >
              <View style={styles.episodeRowInner}>
                <View style={styles.episodeThumb}>
                  <Artwork kind={item.artwork} />
                  <View style={styles.episodeThumbBadge}>
                    <Copy style={styles.episodeThumbNumber}>
                      E{String(episode.number).padStart(2, '0')}
                    </Copy>
                  </View>
                </View>
                <View style={styles.episodeBody}>
                  <Copy lines={1} style={styles.episodeRowTitle}>
                    {item.addonId ? fr.episodeTitle(episode.number) : `${episode.number}. ${episode.title}`}
                  </Copy>
                  {episode.description && (
                    <Copy lines={2} style={styles.episodeRowDesc}>
                      {episode.description}
                    </Copy>
                  )}
                </View>
                <View style={styles.episodeTrailing}>
                  <Copy style={styles.episodeDuration}>
                    {episode.durationMinutes ? `${episode.durationMinutes} ${fr.min}` : ''}
                  </Copy>
                  {available && epSources.length > 1 && (
                    <Copy style={styles.episodeSourcesMeta}>
                      {fr.sourceCount(epSources.length)}
                    </Copy>
                  )}
                </View>
              </View>
            </MetroTile>
          );
        }}
      />
      </View>
      {notice && (
        <View
          testID="detail-notice"
          style={[styles.noticeBox, styles.episodesNotice]}
        >
          <Copy lines={2} style={styles.notice}>
            {notice}
          </Copy>
        </View>
      )}
    </View>
  );

  return (
    <View testID="standalone-detail" style={styles.layout}>
      <View
        style={styles.stage}
        pointerEvents={pickerTarget || resolving ? 'none' : 'auto'}
        importantForAccessibility={
          pickerTarget || resolving ? 'no-hide-descendants' : 'auto'
        }
      >
        {view === 'episodes' && hasEpisodes ? (
          <Panorama
            key="episodes"
            direction={1}
            axis="y"
            distance={32}
            duration={theme.motion.panel}
          >
            {episodesBody}
          </Panorama>
        ) : hasSwitchedView.current ? (
          <Panorama
            key="overview"
            direction={-1}
            axis="y"
            distance={24}
            duration={theme.motion.panel}
          >
            {overviewBody}
          </Panorama>
        ) : (
          overviewBody
        )}
      </View>
      {resolving && <TVFocusGuideView autoFocus trapFocusUp trapFocusDown trapFocusLeft trapFocusRight style={styles.resolutionOverlay}>
        <View testID="reader-loading" style={styles.resolutionContent} accessibilityLiveRegion="polite">
          <ActivityIndicator size="large" color={theme.colors.accent} />
          <Copy style={styles.resolutionTitle}>{fr.readerResolving}</Copy>
          <Copy style={styles.resolutionHint}>{fr.readerWait}</Copy>
          <MetroTile id="detail-resolve-cancel" variant="control" label={fr.readerCancel} onPress={cancelResolution} style={styles.resolutionCancel}><Copy>{fr.readerCancel}</Copy></MetroTile>
        </View>
      </TVFocusGuideView>}
    </View>
  );
}

export type SourcePickerState = {
  target: PickerTarget;
  selectedSource?: string;
  onSelect: (source: PlaybackSource) => void;
  onClose: () => void;
};

export function SourcePicker({
  target,
  selectedSource,
  enabled,
  onSelect,
  onClose,
}: SourcePickerState & { enabled: boolean }) {
  const navigator = useRef<FocusNavigator>(null);
  const memory = useRef<Record<string, string>>({});
  const initialSource =
    target.sources.find(source => source.id === selectedSource) ??
    target.sources[0]!;
  const initialId = `source-${initialSource.id}`;
  const wanted = useRef<string | null>(initialId);
  useEffect(() => {
    if (!enabled) return;
    wanted.current = memory.current['detail-sources'] ?? initialId;
    if (navigator.current?.target(wanted.current))
      navigator.current.request(wanted.current);
  }, [enabled, initialId]);

  return (
    <View
      testID="source-picker"
      style={[panelStyles.overlay, styles.pickerOverlay]}
      pointerEvents={enabled ? 'auto' : 'none'}
      importantForAccessibility={enabled ? 'auto' : 'no-hide-descendants'}
      accessibilityViewIsModal
    >
      <Pressable
        android_disableSound
        testID="source-picker-backdrop"
        focusable={false}
        accessible={false}
        onPress={onClose}
        style={panelStyles.backdrop}
      />
      <View style={panelStyles.panel}>
        <Panorama
          direction={1}
          axis="x"
          distance={44}
          duration={theme.motion.panel}
        >
          <FocusScope
            memory={memory}
            group="detail-sources"
            initial={initialId}
            direction={{ current: 'down' }}
            enabled={enabled}
            navigatorRef={navigator}
            nativeGeometry
            autoRestore={false}
            acceptFocus={id => wanted.current === null || id === wanted.current}
            onFocus={() => {
              wanted.current = null;
            }}
            onGeometry={() => {
              if (wanted.current && navigator.current?.target(wanted.current)) {
                navigator.current.request(wanted.current);
              }
            }}
          >
            <TVFocusGuideView
              autoFocus={false}
              trapFocusLeft
              trapFocusRight
              trapFocusUp
              trapFocusDown
              style={panelStyles.inner}
            >
              <View style={[panelStyles.heading, styles.pickerHeading]}>
                <Copy style={panelStyles.title}>{fr.sourcesTitle}</Copy>
                <MetroTile
                  id="source-picker-close"
                  sound={false}
                  variant="control"
                  label={fr.closeSources}
                  onPress={onClose}
                  style={panelStyles.close}
                >
                  <Copy style={{ fontSize: 24 }}>×</Copy>
                </MetroTile>
              </View>
              <Copy lines={2} style={styles.pickerContext}>
                {target.title}
              </Copy>
              <View style={styles.pickerList}>
                {target.sources.map(source => {
                  const isSelected = source.id === selectedSource;
                  return (
                    <MetroTile
                      key={source.id}
                      id={`source-${source.id}`}
                      variant="control"
                      label={`${source.label}, ${source.quality}, ${source.language}, ${source.kind === 'mock' ? fr.fictionalSource : fr.sourceLive}`}
                      onPress={() => onSelect(source)}
                      selected={isSelected}
                      style={[
                        panelStyles.row,
                        styles.sourceRow,
                        isSelected && panelStyles.activeRow,
                      ]}
                    >
                      <View style={styles.sourceRowInner}>
                        <Copy lines={1} style={styles.sourceName}>
                          {source.label}
                        </Copy>
                        <Copy style={styles.sourceMeta}>
                          {source.quality} · {source.language?.toUpperCase()}
                        </Copy>
                      </View>
                    </MetroTile>
                  );
                })}
              </View>
              <Copy style={styles.pickerNotice}>{target.sources.every(source => source.kind === 'mock') ? fr.sourceMock : fr.sourceLive}</Copy>
            </TVFocusGuideView>
          </FocusScope>
        </Panorama>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  seasonChoices: {height: 52, maxHeight: 52, flexGrow: 0, marginBottom: 8},
  seasonContent: {gap: 8, paddingHorizontal: 8},
  seasonChoice: {width: 160, height: 44, padding: 12, backgroundColor: theme.colors.surface},
  versionChoices: {flexDirection: 'row', gap: 8, marginBottom: 12, paddingHorizontal: 8},
  versionChoice: {height: 40, minWidth: 100, padding: 10, backgroundColor: theme.colors.surface},
  selectedChoice: {borderBottomWidth: 2, borderBottomColor: theme.colors.accent},
  episodeLoading: {flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12},
  episodesEmpty: {padding: 20, color: theme.colors.muted},
  resolutionOverlay: {...StyleSheet.absoluteFillObject, backgroundColor: theme.colors.background, justifyContent: 'center', alignItems: 'center', zIndex: 100},
  resolutionContent: {alignItems: 'center', gap: 20, maxWidth: 650},
  resolutionTitle: {fontSize: 32, fontWeight: '300'},
  resolutionHint: {fontSize: 18, color: theme.colors.muted, textAlign: 'center'},
  resolutionCancel: {height: 48, minWidth: 180, padding: 14, alignItems: 'center', backgroundColor: theme.colors.surface},
  backdropRoot: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.colors.background,
  },
  backdropArtwork: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 260,
  },
  scrimTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 180,
  },
  scrimBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 200,
  },
  layout: {
    flex: 1,
  },
  stage: {
    flex: 1,
  },
  heroColumn: {
    flex: 1,
    maxWidth: 560,
    justifyContent: 'center',
    paddingBottom: 12,
  },
  title: {
    fontSize: 52,
    fontWeight: '200',
    lineHeight: 58,
    marginBottom: 12,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  meta: {
    color: theme.colors.muted,
    fontSize: 16,
  },
  description: {
    fontSize: 18,
    lineHeight: 27,
    color: theme.colors.muted,
    marginBottom: 14,
  },
  episode: {
    fontSize: 15,
    color: theme.colors.focus,
    marginBottom: 20,
  },
  actions: {
    width: 360,
    gap: 8,
    marginBottom: 18,
  },
  actionRow: {
    height: 54,
    backgroundColor: theme.colors.surface,
    justifyContent: 'center',
  },
  actionInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    gap: 12,
  },
  actionLead: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  actionText: {
    fontSize: 22,
    fontWeight: '300',
  },
  favoriteGlyph: {
    width: 18,
    textAlign: 'center',
    fontSize: 16,
  },
  noticeBox: {
    maxWidth: 520,
    marginTop: 6,
  },
  notice: {
    fontSize: 13,
    lineHeight: 19,
    color: theme.colors.muted,
  },
  episodesRoot: {
    flex: 1,
    paddingTop: 6,
  },
  episodesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
    gap: 20,
  },
  episodesBackButton: {
    height: 42,
    backgroundColor: theme.colors.surface,
    justifyContent: 'center',
  },
  episodesBackInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  episodesBackLabel: {
    fontSize: 15,
  },
  episodesHeading: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 16,
  },
  episodesTitle: {
    fontSize: 28,
    fontWeight: '200',
  },
  episodesCount: {
    fontSize: 14,
    color: theme.colors.muted,
  },
  episodesList: {
    flex: 1,
  },
  episodesListContent: {
    gap: 10,
    paddingBottom: 16,
  },
  episodeRow: {
    height: 98,
    backgroundColor: theme.colors.surface,
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
  },
  episodeRowActive: {
    borderLeftColor: theme.colors.accent,
  },
  episodeRowInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 16,
  },
  episodeThumb: {
    width: 148,
    height: 76,
    overflow: 'hidden',
    backgroundColor: theme.colors.overlay,
  },
  episodeThumbBadge: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    backgroundColor: theme.colors.overlay,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  episodeThumbNumber: {
    fontSize: 11,
    letterSpacing: 1,
  },
  episodeBody: {
    flex: 1,
    gap: 4,
  },
  episodeRowTitle: {
    fontSize: 19,
    fontWeight: '300',
  },
  episodeRowDesc: {
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.muted,
  },
  episodeTrailing: {
    alignItems: 'flex-end',
    gap: 4,
    minWidth: 96,
  },
  episodeDuration: {
    fontSize: 14,
  },
  episodeSourcesMeta: {
    fontSize: 12,
    color: theme.colors.muted,
  },
  episodesNotice: {
    marginTop: 8,
  },
  pickerOverlay: {
    zIndex: 900,
    alignItems: 'flex-end',
  },
  pickerHeading: { marginBottom: 12 },
  pickerContext: {
    fontSize: 22,
    fontWeight: '300',
    color: theme.colors.muted,
    marginBottom: 28,
  },
  pickerList: { flex: 1 },
  sourceRow: { height: 76 },
  sourceRowInner: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
    gap: 2,
  },
  sourceName: { fontSize: 25, fontWeight: '300' },
  sourceMeta: { fontSize: 14, color: theme.colors.muted },
  pickerNotice: {
    fontSize: 13,
    lineHeight: 20,
    color: theme.colors.dim,
  },
});
