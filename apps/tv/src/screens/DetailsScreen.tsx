import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  FlatList,
  Pressable,
  StyleSheet,
  TVFocusGuideView,
  View,
} from 'react-native';
import type {
  CatalogItem,
  Media,
  MediaEpisode,
  PlaybackSource,
} from '@skyplay/plugin-sdk';
import {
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
import { Artwork } from '../components/Artwork';
import { Copy, Eyebrow } from '../components/Primitives';
import { fr } from '../configuration/strings';

const scrimSteps = [0.95, 0.84, 0.66, 0.44, 0.24, 0.1];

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
      <View style={styles.scrimLeft} />
      <View style={styles.scrimGradient}>
        {scrimSteps.map((opacity, index) => (
          <View
            key={index}
            style={[styles.scrimSlice, { opacity }]}
          />
        ))}
      </View>
      <View style={styles.scrimTop} />
      <View style={styles.scrimBottom} />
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
  item,
  favorite,
  toggleFavorite,
  available,
  modalActive = true,
  onSourcePickerChange,
  onRestoreFocus,
  backHandlerRef,
}: {
  item: CatalogItem;
  favorite: boolean;
  toggleFavorite: () => void;
  available: boolean;
  modalActive?: boolean;
  onSourcePickerChange?: (open: boolean) => void;
  onRestoreFocus?: (id: string) => void;
  backHandlerRef?: React.MutableRefObject<(() => boolean) | null>;
}) {
  const episodes = item.episodes ?? [];
  const hasEpisodes = item.type === 'series' && episodes.length > 0;
  const [activeEpisodeId, setActiveEpisodeId] = useState(episodes[0]?.id);
  const activeEpisode =
    episodes.find(episode => episode.id === activeEpisodeId) ?? episodes[0];
  const [view, setView] = useState<'overview' | 'episodes'>('overview');
  const hasSwitchedView = useRef(false);
  const [selectedSource, setSelectedSource] = useState(item.sources[0]?.id);
  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null);
  const [notice, setNotice] = useState<string>();

  const sourcesFor = (episode?: MediaEpisode) =>
    episode?.sources?.length ? episode.sources : item.sources;

  const primarySources = sourcesFor(activeEpisode);
  const primaryQuality = primarySources[0]?.quality;

  useEffect(
    () => () => {
      onSourcePickerChange?.(false);
    },
    [onSourcePickerChange],
  );

  const openPicker = (target: PickerTarget) => {
    setPickerTarget(target);
    onSourcePickerChange?.(true);
  };

  const closePicker = (restore = true) => {
    const trigger = pickerTarget?.triggerId;
    setPickerTarget(null);
    onSourcePickerChange?.(false);
    if (restore && trigger) {
      onRestoreFocus?.(trigger);
    }
  };

  const activatePlay = (triggerId: string, episode?: MediaEpisode) => {
    if (!available) {
      setNotice(fr.noSources);
      return;
    }
    const candidateSources = sourcesFor(episode);
    if (!candidateSources.length) {
      setNotice(fr.noSources);
      return;
    }
    const targetTitle = episode
      ? `${item.title} · ${fr.episodeCode(episode.season, episode.number)}`
      : item.title;
    if (candidateSources.length === 1) {
      const single = candidateSources[0]!;
      setSelectedSource(single.id);
      if (episode) setActiveEpisodeId(episode.id);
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

  const closeEpisodes = () => {
    hasSwitchedView.current = true;
    setView('overview');
    onRestoreFocus?.('detail-episodes');
  };

  useEffect(() => {
    if (!backHandlerRef) return;
    backHandlerRef.current = () => {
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

  const primaryHint = !available
    ? fr.demoBadge
    : primarySources.length > 1
    ? fr.sourceCount(primarySources.length)
    : primaryQuality ?? fr.demoBadge;

  const overviewBody = (
    <View style={styles.heroColumn}>
      <View style={styles.typeRow}>
        <View style={styles.typeAccent} />
        <Eyebrow>
          {item.type === 'movie'
            ? fr.movie.toUpperCase()
            : fr.series.toUpperCase()}{' '}
          · {fr.demonstration}
        </Eyebrow>
      </View>
      <Copy lines={2} style={styles.title}>
        {item.title}
      </Copy>
      <View style={styles.metaRow}>
        <Copy style={styles.meta}>
          {item.year} · {item.genres.slice(0, 3).join(' · ')} ·{' '}
          {hasEpisodes
            ? fr.episodeCount(episodes.length)
            : `${item.durationMinutes} ${fr.min}`}
        </Copy>
        {available && primaryQuality && (
          <View style={styles.badge}>
            <Copy style={styles.badgeText}>
              {primaryQuality.toUpperCase()}
            </Copy>
          </View>
        )}
        {available && primarySources.length > 1 && (
          <View style={styles.badge}>
            <Copy style={styles.badgeText}>
              {fr.sourceCount(primarySources.length)}
            </Copy>
          </View>
        )}
      </View>
      <Copy lines={4} style={styles.description}>
        {item.description}
      </Copy>
      {(activeEpisode || item.episode) && (
        <Copy lines={1} style={styles.episode}>
          {activeEpisode
            ? `${fr.episodeCode(activeEpisode.season, activeEpisode.number)} — ${
                activeEpisode.title
              }`
            : item.episode}
        </Copy>
      )}
      <View style={styles.actions}>
        <MetroTile
          id="detail-primary"
          variant="control"
          label={primaryLabel}
          onPress={() => activatePlay('detail-primary', activeEpisode)}
          style={[styles.actionRow, styles.primaryAction]}
        >
          <View style={styles.actionInner}>
            <View style={styles.actionLead}>
              <MetroIcon name="play" size={18} />
              <Copy lines={1} style={styles.actionText}>
                {primaryLabel}
              </Copy>
            </View>
            <Copy style={styles.actionMeta}>{primaryHint}</Copy>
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
              <Copy style={styles.actionMeta}>
                {fr.episodeCount(episodes.length)}
              </Copy>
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
              <Copy style={styles.favoriteGlyph}>
                {favorite ? '✓' : '＋'}
              </Copy>
              <Copy lines={1} style={styles.actionText}>
                {favorite ? fr.unfavorite : fr.favorite}
              </Copy>
            </View>
          </View>
        </MetroTile>
      </View>
      <View style={styles.noticeSlot}>
        {notice ? (
          <View
            testID="detail-notice"
            style={[
              styles.noticeBox,
              !available && styles.noticeBoxMuted,
            ]}
          >
            <Copy lines={2} style={styles.notice}>
              {notice}
            </Copy>
          </View>
        ) : (
          <Copy lines={1} style={styles.fictionCaption}>
            {fr.studioName} · {fr.fictitiousCreation}
          </Copy>
        )}
      </View>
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
            {item.title} · {fr.seasonLabel(activeEpisode?.season ?? 1)}
          </Copy>
          <Copy style={styles.episodesCount}>
            {fr.episodeCount(episodes.length)}
          </Copy>
        </View>
      </View>
      <FlatList
        data={episodes}
        keyExtractor={episode => episode.id}
        style={styles.episodesList}
        contentContainerStyle={styles.episodesListContent}
        removeClippedSubviews={false}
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
              style={[
                styles.episodeRow,
                isActive && styles.episodeRowActive,
              ]}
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
                    {episode.number}. {episode.title}
                  </Copy>
                  {episode.description && (
                    <Copy lines={2} style={styles.episodeRowDesc}>
                      {episode.description}
                    </Copy>
                  )}
                </View>
                <View style={styles.episodeTrailing}>
                  <Copy style={styles.episodeDuration}>
                    {episode.durationMinutes} {fr.min}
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
      {notice && (
        <View
          testID="detail-notice"
          style={[
            styles.noticeBox,
            styles.episodesNotice,
            !available && styles.noticeBoxMuted,
          ]}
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
        pointerEvents={pickerTarget ? 'none' : 'auto'}
        importantForAccessibility={pickerTarget ? 'no-hide-descendants' : 'auto'}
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
      {pickerTarget && (
        <SourcePicker
          target={pickerTarget}
          selectedSource={selectedSource}
          enabled={modalActive}
          onSelect={source => {
            setSelectedSource(source.id);
            if (pickerTarget.episode) {
              setActiveEpisodeId(pickerTarget.episode.id);
            }
            setNotice(
              fr.playbackSelected(
                pickerTarget.title,
                `${source.label} (${source.quality})`,
              ),
            );
            closePicker(true);
          }}
          onClose={() => {
            playInterfaceSound('back');
            closePicker(true);
          }}
        />
      )}
    </View>
  );
}

function SourcePicker({
  target,
  selectedSource,
  enabled,
  onSelect,
  onClose,
}: {
  target: PickerTarget;
  selectedSource?: string;
  enabled: boolean;
  onSelect: (source: PlaybackSource) => void;
  onClose: () => void;
}) {
  const navigator = useRef<FocusNavigator>(null);
  const memory = useRef<Record<string, string>>({});
  const initialSource =
    target.sources.find(source => source.id === selectedSource) ??
    target.sources[0]!;
  const initialId = `source-${initialSource.id}`;
  const wanted = useRef<string | null>(initialId);

  return (
    <View
      testID="source-picker"
      style={styles.pickerOverlay}
      accessibilityViewIsModal
    >
      <Pressable
        android_disableSound
        testID="source-picker-backdrop"
        focusable={false}
        accessible={false}
        onPress={onClose}
        style={styles.pickerBackdrop}
      />
      <View style={styles.pickerPanel}>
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
              style={styles.pickerInner}
            >
              <View style={styles.pickerHeader}>
                <View style={{ flex: 1 }}>
                  <Eyebrow>{fr.chooseSource.toUpperCase()}</Eyebrow>
                  <Copy lines={2} style={styles.pickerTitle}>
                    {target.title}
                  </Copy>
                </View>
                <MetroTile
                  id="source-picker-close"
                  sound={false}
                  variant="control"
                  label={fr.closeSources}
                  onPress={onClose}
                  style={styles.pickerClose}
                >
                  <Copy style={{ fontSize: 24 }}>×</Copy>
                </MetroTile>
              </View>
              <View style={styles.pickerList}>
                {target.sources.map(source => {
                  const isSelected = source.id === selectedSource;
                  return (
                    <MetroTile
                      key={source.id}
                      id={`source-${source.id}`}
                      variant="control"
                      label={`${source.label}, ${source.quality}, ${source.language}, ${fr.fictionalSource}`}
                      onPress={() => onSelect(source)}
                      selected={isSelected}
                      style={[
                        styles.sourceRow,
                        isSelected && styles.sourceRowSelected,
                      ]}
                    >
                      <View style={styles.sourceRowInner}>
                        <Copy lines={1} style={styles.sourceName}>
                          {isSelected ? '◉  ' : '○  '}
                          {source.label}
                        </Copy>
                        <Copy style={styles.sourceMeta}>
                          {source.quality} · {source.language.toUpperCase()} ·{' '}
                          {fr.demoBadge}
                        </Copy>
                      </View>
                    </MetroTile>
                  );
                })}
              </View>
              <Copy style={styles.pickerNotice}>{fr.sourceMock}</Copy>
            </TVFocusGuideView>
          </FocusScope>
        </Panorama>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
  scrimLeft: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 420,
    backgroundColor: theme.colors.background,
  },
  scrimGradient: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 420,
    width: 620,
    flexDirection: 'row',
  },
  scrimSlice: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrimTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 112,
    backgroundColor: theme.colors.background,
    opacity: 0.45,
  },
  scrimBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 140,
    backgroundColor: theme.colors.background,
    opacity: 0.55,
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
  typeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  typeAccent: {
    width: 18,
    height: 3,
    backgroundColor: theme.colors.accent,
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
    fontSize: 15,
  },
  badge: {
    borderWidth: 1,
    borderColor: theme.colors.dim,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  badgeText: {
    fontSize: 11,
    letterSpacing: 1,
    color: theme.colors.text,
  },
  description: {
    fontSize: 17,
    lineHeight: 26,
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
    height: 48,
    backgroundColor: theme.colors.surface,
    justifyContent: 'center',
  },
  primaryAction: {
    backgroundColor: theme.colors.surfaceLight,
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.accent,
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
    fontSize: 16,
    fontWeight: '400',
  },
  actionMeta: {
    fontSize: 12,
    color: theme.colors.muted,
  },
  favoriteGlyph: {
    width: 18,
    textAlign: 'center',
    fontSize: 16,
  },
  noticeSlot: {
    minHeight: 46,
    justifyContent: 'center',
  },
  noticeBox: {
    backgroundColor: theme.colors.overlay,
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.accent,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  noticeBoxMuted: {
    borderLeftColor: theme.colors.dim,
  },
  notice: {
    fontSize: 13,
    lineHeight: 19,
    color: theme.colors.muted,
  },
  fictionCaption: {
    fontSize: 11,
    letterSpacing: 2,
    color: theme.colors.dim,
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
    position: 'absolute',
    left: -48,
    right: -48,
    top: -(30 + theme.layout.headerHeight + theme.layout.headerContentGap),
    bottom: -34,
    zIndex: 900,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  pickerBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.colors.overlay,
    opacity: 0.78,
  },
  pickerPanel: {
    width: 460,
    height: 720,
    backgroundColor: theme.colors.background,
    borderLeftWidth: 1,
    borderLeftColor: theme.colors.line,
  },
  pickerInner: {
    flex: 1,
    paddingHorizontal: 36,
    paddingTop: 42,
    paddingBottom: 32,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 16,
    marginBottom: 28,
  },
  pickerTitle: {
    fontSize: 28,
    fontWeight: '200',
    marginTop: 8,
  },
  pickerClose: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surface,
  },
  pickerList: {
    gap: 10,
    flex: 1,
  },
  sourceRow: {
    height: 64,
    backgroundColor: theme.colors.surface,
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
  },
  sourceRowSelected: {
    borderLeftColor: theme.colors.accent,
  },
  sourceRowInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    gap: 12,
  },
  sourceName: {
    fontSize: 17,
    flex: 1,
  },
  sourceMeta: {
    fontSize: 12,
    color: theme.colors.muted,
  },
  pickerNotice: {
    fontSize: 13,
    lineHeight: 20,
    color: theme.colors.dim,
  },
});
