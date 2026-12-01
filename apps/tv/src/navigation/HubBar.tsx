import React, { useImperativeHandle, useState } from 'react';
import { Pressable, StyleSheet, TVFocusGuideView, View } from 'react-native';
import { theme } from '@skyplay/metro-ui';
import { Copy } from '../components/Primitives';
import { fr } from '../configuration/strings';
import type { Hub } from '../configuration/strings';
import { HUBS } from './rail';
import { NativeCategoryBar, nativeCategoryBar } from './NativeCategoryBar';

/** One native focus target. Left/right are interpreted by the rail controller. */
export function HubBar({
  active,
  barRef,
  onSelect,
  onFocus,
  preferred = false,
  nextFocusDown,
  destinationRef,
  enabled = true,
  revision = 0,
  entryIds = [],
}: {
  active: Hub;
  barRef: React.RefObject<View | null>;
  onSelect: (hub: Hub) => void;
  onFocus: () => void;
  preferred?: boolean;
  nextFocusDown?: number;
  destinationRef?: React.RefObject<((tag?: number) => void) | null>;
  enabled?: boolean;
  revision?: number;
  entryIds?: readonly string[];
}) {
  const [focused, setFocused] = useState(false);
  const [destination, setDestination] = useState(nextFocusDown);
  useImperativeHandle(destinationRef, () => setDestination, []);
  const Surface = nativeCategoryBar ? NativeCategoryBar! : View;
  return (
    <TVFocusGuideView
      testID="hub-navigation"
      style={styles.navigation}
      autoFocus={enabled}
      trapFocusLeft
      trapFocusRight
      trapFocusDown={destination === undefined}
    >
      <Surface
        style={{ flex: 1 }}
        {...(nativeCategoryBar
          ? {
              groupKeys: HUBS,
              entryIds,
              activeGroup: active,
              selectionRevision: revision,
              activeColor: theme.colors.text,
              selectedColor: theme.colors.accent,
              inactiveColor: theme.colors.dim,
            }
          : {})}
      >
        <Pressable
          ref={barRef}
          testID="hub-bar"
          nativeID="skyplay-category-bar"
          hasTVPreferredFocus={preferred && enabled}
          nextFocusDown={destination}
          focusable={enabled}
          accessibilityRole="adjustable"
          accessibilityLabel={fr.homeCategoryRail}
          accessibilityValue={{ text: fr.hubs[active] }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={event => {
            const step = event.nativeEvent.actionName === 'increment' ? 1 : -1;
            const next = HUBS[HUBS.indexOf(active) + step];
            if (next) {
              onSelect(next);
            }
          }}
          onFocus={() => {
            if (!enabled) return;
            setFocused(true);
            onFocus();
          }}
          onBlur={() => setFocused(false)}
          style={styles.rail}
          tvParallaxProperties={{ enabled: false }}
        >
          {HUBS.map(hub => (
            <Pressable
              key={hub}
              testID={`nav-${hub}`}
              nativeID={`skyplay-category-label-${hub}`}
              focusable={false}
              accessible={false}
              accessibilityState={{ selected: hub === active }}
              onPress={() => onSelect(hub)}
              style={styles.labelButton}
            >
              <Copy
                style={[
                  styles.label,
                  !nativeCategoryBar && hub === active && styles.active,
                ]}
              >
                {fr.hubs[hub]}
              </Copy>
              {!nativeCategoryBar && hub === active && focused && (
                <View pointerEvents="none" style={styles.underline} />
              )}
            </Pressable>
          ))}
        </Pressable>
      </Surface>
    </TVFocusGuideView>
  );
}
const styles = StyleSheet.create({
  navigation: { marginTop: 24, marginBottom: 34, height: 62 },
  rail: { flex: 1, flexDirection: 'row', gap: 28, alignItems: 'center' },
  labelButton: { paddingHorizontal: 2, paddingTop: 4, paddingBottom: 6 },
  label: { fontSize: 36, fontWeight: '200', color: theme.colors.dim },
  active: { color: theme.colors.text },
  underline: {
    position: 'absolute',
    left: 2,
    right: 2,
    bottom: 0,
    height: 2,
    backgroundColor: theme.colors.accent,
  },
});
