import React, { useState } from 'react';
import { Pressable, StyleSheet, TVFocusGuideView, View } from 'react-native';
import { theme } from '@skyplay/metro-ui';
import { Copy } from '../components/Primitives';
import { fr } from '../configuration/strings';
import type { Hub } from '../configuration/strings';
import { HUBS } from './rail';

/** One native focus target. Left/right are interpreted by the rail controller. */
export function HubBar({
  active,
  barRef,
  onSelect,
  onFocus,
  preferred = false,
  nextFocusDown,
  enabled = true,
}: {
  active: Hub;
  barRef: React.RefObject<View | null>;
  onSelect: (hub: Hub) => void;
  onFocus: () => void;
  preferred?: boolean;
  nextFocusDown?: number;
  enabled?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <TVFocusGuideView
      testID="hub-navigation"
      style={styles.navigation}
      autoFocus={enabled}
      trapFocusLeft
      trapFocusRight
      trapFocusDown={nextFocusDown === undefined}
    >
      <Pressable
        ref={barRef}
        testID="hub-bar"
        nativeID="skyplay-category-bar"
        hasTVPreferredFocus={preferred && enabled}
        nextFocusDown={nextFocusDown}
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
            focusable={false}
            accessible={false}
            accessibilityState={{ selected: hub === active }}
            onPress={() => onSelect(hub)}
            style={styles.labelButton}
          >
            <Copy
              style={[
                styles.label,
                hub === active && styles.active,
                hub === active && focused && styles.barActive,
              ]}
            >
              {fr.hubs[hub]}
            </Copy>
          </Pressable>
        ))}
      </Pressable>
    </TVFocusGuideView>
  );
}
const styles = StyleSheet.create({
  navigation: { marginTop: 24, marginBottom: 34, height: 62 },
  rail: { flex: 1, flexDirection: 'row', gap: 28, alignItems: 'center' },
  labelButton: { paddingHorizontal: 2, paddingVertical: 4 },
  label: { fontSize: 36, fontWeight: '200', color: theme.colors.dim },
  active: { color: theme.colors.text },
  barActive: { color: theme.colors.green },
});
