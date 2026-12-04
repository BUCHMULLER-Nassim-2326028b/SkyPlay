import React, { useRef } from 'react';
import { Pressable, View, TVFocusGuideView } from 'react-native';
import { FocusScope, MetroTile, Panorama } from '@skyplay/metro-ui';
import type { FocusNavigator } from '@skyplay/metro-ui';
import { Copy } from '../components/Primitives';
import { fr } from '../configuration/strings';
import type { Hub } from '../configuration/strings';
import { HUBS } from './rail';
import { navigationPanelStyles as styles } from './panelStyles';

export function GlobalNavigation({
  active,
  close,
  select,
  search,
  settings,
  services,
  overVideo = false,
}: {
  active: Hub;
  close: () => void;
  select: (hub: Hub) => void;
  search: () => void;
  settings: () => void;
  services: () => void;
  overVideo?: boolean;
}) {
  const navigator = useRef<FocusNavigator>(null);
  const memory = useRef<Record<string, string>>({});
  const wanted = useRef<string | null>('global-nav-' + active);
  return (
    <View
      testID="global-navigation"
      style={styles.overlay}
      accessibilityViewIsModal
    >
      <Pressable
        android_disableSound
        testID="navigation-backdrop"
        focusable={false}
        accessible={false}
        onPress={close}
        style={overVideo ? styles.videoBackdrop : styles.backdrop}
      />
      <View
        style={[
          styles.panel,
          overVideo && styles.videoPanel,
          {alignSelf: 'flex-end'},
        ]}
      >
        <Panorama direction={1}>
          <FocusScope
            memory={memory}
            group="global-navigation"
            initial={'global-nav-' + active}
            direction={{ current: 'down' }}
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
              style={styles.inner}
            >
              <View style={styles.heading}>
                <Copy style={styles.title}>{fr.navigation}</Copy>
                <MetroTile
                  id="navigation-close"
                  sound={false}
                  label={fr.closeNavigation}
                  variant="control"
                  onPress={close}
                  style={styles.close}
                >
                  <Copy style={{ fontSize: 24 }}>×</Copy>
                </MetroTile>
              </View>
              {HUBS.map(hub => (
                <MetroTile
                  key={hub}
                  id={'global-nav-' + hub}
                  label={fr.hubs[hub]}
                  variant="control"
                  selected={hub === active}
                  onPress={() => select(hub)}
                  style={[styles.row, hub === active && styles.activeRow]}
                >
                  <Copy style={styles.label}>{fr.hubs[hub]}</Copy>
                </MetroTile>
              ))}
              <View style={styles.separator} />
              <MetroTile
                id="global-nav-search"
                label={fr.search}
                variant="control"
                onPress={search}
                style={styles.row}
              >
                <Copy style={styles.label}>{fr.search}</Copy>
              </MetroTile>
              <MetroTile
                id="global-nav-services"
                label={fr.exploreServices}
                variant="control"
                onPress={services}
                style={styles.row}
              >
                <Copy style={styles.label}>{fr.exploreServices}</Copy>
              </MetroTile>
              <MetroTile
                id="global-nav-settings"
                label={fr.settings}
                variant="control"
                onPress={settings}
                style={styles.row}
              >
                <Copy style={styles.label}>{fr.settings}</Copy>
              </MetroTile>
            </TVFocusGuideView>
          </FocusScope>
        </Panorama>
      </View>
    </View>
  );
}
