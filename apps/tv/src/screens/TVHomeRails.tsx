import React from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {Artwork, ArtworkScope} from '../components/Artwork';
import {MetroIcon, MetroTile, theme} from '@skyplay/metro-ui';
import type {TVChannel, TVProgram} from '@skyplay/plugin-sdk';
import {Copy, Eyebrow} from '../components/Primitives';
import {fr} from '../configuration/strings';

const fadeSteps = [0.01, 0.018, 0.03, 0.045, 0.065, 0.09, 0.12, 0.16, 0.2];
type HomeSection = 'hero' | 'channels' | 'groups' | 'actions';
type HomeRail = 'channels' | 'groups';

export function TVHomeRails({
  enabled,
  loading,
  last,
  previewActive,
  previewError,
  now,
  programs,
  channels,
  groups,
  homeScrollOffset,
  onHomeScroll,
  resume,
  countries,
  guide,
  chooseGroup,
  renderChannel,
}: {
  enabled: boolean;
  loading: boolean;
  last?: TVChannel;
  previewActive: boolean;
  previewError: boolean;
  now: number;
  programs: Record<string, TVProgram[]>;
  channels: TVChannel[];
  groups: string[];
  homeScrollOffset: number;
  onHomeScroll: (offset: number) => void;
  resume: () => void;
  countries: () => void;
  guide: () => void;
  chooseGroup: (group: string) => void;
  renderChannel: (channel: TVChannel, onFocused: () => void) => React.ReactNode;
}) {
  const scrollRef = React.useRef<ScrollView | null>(null);
  const channelRailRef = React.useRef<ScrollView | null>(null);
  const groupRailRef = React.useRef<ScrollView | null>(null);
  const viewportHeight = React.useRef(0);
  const scrollOffset = React.useRef(homeScrollOffset);
  const requestedScrollOffset = React.useRef(homeScrollOffset);
  const [showBottomFade, setShowBottomFade] = React.useState(
    homeScrollOffset < 12,
  );
  const railOffsets = React.useRef<Record<HomeRail, number>>({
    channels: 0,
    groups: 0,
  });
  const requestedRailOffsets = React.useRef<Record<HomeRail, number>>({
    channels: 0,
    groups: 0,
  });
  const sectionLayouts = React.useRef<
    Partial<Record<HomeSection, {y: number; height: number}>>
  >({});
  const railWidths = React.useRef<Record<HomeRail, number>>({
    channels: 0,
    groups: 0,
  });
  const railItems = React.useRef<
    Record<HomeRail, Record<string, {x: number; width: number}>>
  >({channels: {}, groups: {}});
  const featured = last ?? channels[0];
  const programme = featured
    ? programs[featured.id]?.find(
        value => value.startsAt <= now && value.endsAt > now,
      )
    : undefined;
  const centerSection = (section: HomeSection) => {
    const layout = sectionLayouts.current[section];
    if (!layout || viewportHeight.current <= 0) return;
    const currentOffset = scrollOffset.current;
    const viewportBottom = currentOffset + viewportHeight.current;
    if (layout.y >= currentOffset && layout.y + layout.height <= viewportBottom) {
      const requestedBottom =
        requestedScrollOffset.current + viewportHeight.current;
      if (
        layout.y < requestedScrollOffset.current ||
        layout.y + layout.height > requestedBottom
      ) {
        requestedScrollOffset.current = currentOffset;
        scrollRef.current?.scrollTo({y: currentOffset, animated: false});
      }
      return;
    }
    const targetOffset = Math.max(
      0,
      layout.y + (layout.height - viewportHeight.current) / 2,
    );
    if (
      Math.abs(targetOffset - currentOffset) < 2 ||
      Math.abs(targetOffset - requestedScrollOffset.current) < 2
    ) {
      return;
    }
    requestedScrollOffset.current = targetOffset;
    scrollRef.current?.scrollTo({
      y: targetOffset,
      animated: true,
    });
  };
  const centerRailItem = (rail: HomeRail, id: string) => {
    const item = railItems.current[rail][id];
    const width = railWidths.current[rail];
    if (!item || width <= 0) return;
    const currentOffset = railOffsets.current[rail];
    if (
      item.x >= currentOffset + 8 &&
      item.x + item.width <= currentOffset + width - 8
    ) {
      const requestedOffset = requestedRailOffsets.current[rail];
      if (
        item.x < requestedOffset + 8 ||
        item.x + item.width > requestedOffset + width - 8
      ) {
        requestedRailOffsets.current[rail] = currentOffset;
        const ref = rail === 'channels' ? channelRailRef : groupRailRef;
        ref.current?.scrollTo({x: currentOffset, animated: false});
      }
      return;
    }
    const targetOffset = Math.max(
      0,
      item.x + (item.width - width) / 2,
    );
    if (
      Math.abs(targetOffset - currentOffset) < 2 ||
      Math.abs(targetOffset - requestedRailOffsets.current[rail]) < 2
    ) {
      return;
    }
    requestedRailOffsets.current[rail] = targetOffset;
    const ref = rail === 'channels' ? channelRailRef : groupRailRef;
    ref.current?.scrollTo({x: targetOffset, animated: true});
  };
  const onHomeFocus = (section: HomeSection, rail?: HomeRail, id?: string) => {
    centerSection(section);
    if (rail && id) centerRailItem(rail, id);
  };

  return (
    <View testID="tv-home-rails" style={styles.container}>
      <ArtworkScope value={enabled ? true : 'preview'}>
        <ScrollView
          ref={scrollRef}
          testID="tv-home-content"
          style={styles.scroll}
          contentContainerStyle={styles.content}
          contentOffset={{x: 0, y: homeScrollOffset}}
          onScroll={event => {
            const offset = event.nativeEvent.contentOffset.y;
            scrollOffset.current = offset;
            onHomeScroll(offset);
            const showFade = offset < 12;
            setShowBottomFade(current =>
              current === showFade ? current : showFade,
            );
          }}
          onLayout={event => {
            viewportHeight.current = event.nativeEvent.layout.height;
          }}
          scrollEnabled={false}
          scrollEventThrottle={100}
          showsVerticalScrollIndicator={false}
          focusable={false}
        >
          <View
            testID="tv-featured"
            style={styles.hero}
            onLayout={event => {
              sectionLayouts.current.hero = event.nativeEvent.layout;
            }}
          >
            <View style={styles.heroBody}>
              <View style={styles.heroText}>
                <Eyebrow>{last ? fr.tvPlaying : fr.tvAvailable}</Eyebrow>
                <Copy style={styles.heroChannel}>
                  {featured?.name ?? fr.television}
                </Copy>
                {programme?.title && (
                  <Copy lines={1} style={styles.heroTitle}>
                    {programme.title}
                  </Copy>
                )}
                <Copy lines={1} style={styles.heroMeta}>
                  {previewError
                    ? fr.tvPreviewUnavailable
                    : previewActive
                      ? fr.tvPreviewAudio
                      : programme
                        ? fr.tvLiveChannels
                        : featured
                          ? fr.tvNoProgram
                          : fr.tvChooseCountry}
                </Copy>
                <MetroTile
                  id="tv-home-play"
                  label={
                    featured
                      ? `${last ? fr.tvResume : fr.tvOpen}, ${featured.name}`
                      : fr.tvBrowseCountries
                  }
                  variant="control"
                  onPress={resume}
                  onFocused={() => onHomeFocus('hero')}
                  style={styles.heroAction}
                >
                  <MetroIcon name={featured ? 'play' : 'tv'} size={18} />
                  <Copy style={styles.heroActionLabel}>
                    {featured
                      ? last
                        ? fr.tvResume
                        : fr.tvOpen
                      : fr.tvBrowseCountries}
                  </Copy>
                </MetroTile>
              </View>
              {featured?.logo ? (
                <View style={styles.heroLogo}>
                  <Artwork kind={{uri: featured.logo}} fit="contain" />
                </View>
              ) : (
                <MetroIcon name="tv" size={48} />
              )}
            </View>
          </View>

          <View
            style={styles.section}
            onLayout={event => {
              sectionLayouts.current.channels = event.nativeEvent.layout;
            }}
          >
            <Copy style={styles.sectionTitle}>{fr.tvForYou}</Copy>
            {channels.length ? (
              <ScrollView
                ref={channelRailRef}
                horizontal
                nestedScrollEnabled
                focusable={false}
                onLayout={event => {
                  railWidths.current.channels = event.nativeEvent.layout.width;
                }}
                onScroll={event => {
                  railOffsets.current.channels =
                    event.nativeEvent.contentOffset.x;
                }}
                scrollEventThrottle={50}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.channelRail}
              >
                {channels.slice(0, 8).map(channel => (
                  <View
                    key={channel.id}
                    onLayout={event => {
                      railItems.current.channels[channel.id] = {
                        x: event.nativeEvent.layout.x,
                        width: event.nativeEvent.layout.width,
                      };
                    }}
                  >
                    {renderChannel(channel, () =>
                      onHomeFocus('channels', 'channels', channel.id),
                    )}
                  </View>
                ))}
              </ScrollView>
            ) : (
              <Copy style={styles.muted}>
                {loading ? fr.tvLoadingChannels : fr.tvNoChannels}
              </Copy>
            )}
          </View>

          {!!groups.length && (
            <View
              style={styles.section}
              onLayout={event => {
                sectionLayouts.current.groups = event.nativeEvent.layout;
              }}
            >
              <Copy style={styles.sectionTitle}>{fr.tvBrowseGroups}</Copy>
              <ScrollView
                ref={groupRailRef}
                horizontal
                nestedScrollEnabled
                focusable={false}
                onLayout={event => {
                  railWidths.current.groups = event.nativeEvent.layout.width;
                }}
                onScroll={event => {
                  railOffsets.current.groups = event.nativeEvent.contentOffset.x;
                }}
                scrollEventThrottle={50}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.groupRail}
              >
                {groups.slice(0, 8).map(value => (
                  <View
                    key={value}
                    onLayout={event => {
                      railItems.current.groups[value] = {
                        x: event.nativeEvent.layout.x,
                        width: event.nativeEvent.layout.width,
                      };
                    }}
                  >
                    <MetroTile
                      id={`tv-home-group-${value}`}
                      label={value}
                      onPress={() => chooseGroup(value)}
                      onFocused={() => onHomeFocus('groups', 'groups', value)}
                      style={styles.groupTile}
                    >
                      <Copy lines={2} style={styles.groupLabel}>
                        {value}
                      </Copy>
                    </MetroTile>
                  </View>
                ))}
              </ScrollView>
            </View>
          )}

          <View
            style={styles.actions}
            onLayout={event => {
              sectionLayouts.current.actions = event.nativeEvent.layout;
            }}
          >
            <MetroTile
              id="tv-home-open-channels"
              label={fr.tvBrowseCountries}
              onPress={countries}
              onFocused={() => onHomeFocus('actions')}
              style={styles.actionTile}
            >
              <MetroIcon name="tv" size={30} />
              <Copy style={styles.actionLabel}>{fr.tvBrowseCountries}</Copy>
            </MetroTile>
            <MetroTile
              id="tv-home-guide"
              label={fr.tvGuideTitle}
              onPress={guide}
              onFocused={() => onHomeFocus('actions')}
              style={styles.actionTile}
            >
              <MetroIcon name="guide" size={30} />
              <Copy style={styles.actionLabel}>{fr.tvGuideTitle}</Copy>
            </MetroTile>
          </View>
        </ScrollView>
      </ArtworkScope>
      {(channels.length > 0 || groups.length > 0) && showBottomFade && (
        <View pointerEvents="none" style={styles.bottomFade}>
          <View style={styles.fade}>
            {fadeSteps.map((opacity, index) => (
              <View
                key={index}
                style={[styles.fadeBand, {opacity}]}
              />
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  scroll: {flex: 1},
  content: {gap: 12, paddingBottom: 28, flexGrow: 1},
  hero: {
    width: 1104,
    minHeight: 400,
    paddingHorizontal: 4,
    paddingVertical: 10,
    justifyContent: 'flex-end',
  },
  heroBody: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  heroText: {flex: 1, alignItems: 'flex-start', gap: 5},
  heroChannel: {
    fontSize: 31,
    fontWeight: '300',
    textShadowColor: 'rgba(0, 0, 0, 0.9)',
    textShadowOffset: {width: 1, height: 1},
    textShadowRadius: 4,
  },
  heroTitle: {
    fontSize: 19,
    color: theme.colors.muted,
    textShadowColor: 'rgba(0, 0, 0, 0.9)',
    textShadowOffset: {width: 1, height: 1},
    textShadowRadius: 4,
  },
  heroMeta: {
    fontSize: 15,
    color: theme.colors.muted,
    textShadowColor: 'rgba(0, 0, 0, 0.9)',
    textShadowOffset: {width: 1, height: 1},
    textShadowRadius: 4,
  },
  heroAction: {
    width: 220,
    height: 42,
    marginTop: 3,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: theme.colors.videoSurface,
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.accent,
  },
  heroActionLabel: {fontSize: 16, fontWeight: '400'},
  heroLogo: {
    width: 76,
    height: 42,
    marginLeft: 24,
  },
  section: {gap: 8},
  sectionTitle: {
    fontSize: 23,
    fontWeight: '300',
    textShadowColor: 'rgba(0, 0, 0, 0.9)',
    textShadowOffset: {width: 1, height: 1},
    textShadowRadius: 4,
  },
  channelRail: {gap: 10, paddingVertical: 2, paddingRight: 8},
  groupRail: {gap: 10, paddingVertical: 2, paddingRight: 8},
  groupTile: {
    width: 260,
    height: 100,
    padding: 16,
    justifyContent: 'flex-end',
    backgroundColor: theme.colors.videoSurface,
  },
  groupLabel: {fontSize: 23, fontWeight: '300'},
  actions: {flexDirection: 'row', gap: 10},
  actionTile: {
    width: 300,
    height: 76,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: theme.colors.videoSurface,
  },
  actionLabel: {fontSize: 22, fontWeight: '300'},
  muted: {fontSize: 17, color: theme.colors.muted},
  bottomFade: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    height: 58,
  },
  fade: {
    ...StyleSheet.absoluteFillObject,
  },
  fadeBand: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
});
