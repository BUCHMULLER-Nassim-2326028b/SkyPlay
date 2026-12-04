import React, { useImperativeHandle, useState } from 'react';
import { Pressable, StyleSheet, TVFocusGuideView, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import {
  theme,
  playCategorySound,
  useFocusBoundary,
} from '@skyplay/metro-ui';
import { Copy } from '../components/Primitives';
import { fr } from '../configuration/strings';
import { NativeCategoryBar, nativeCategoryBar } from './NativeCategoryBar';

/** One native focus target. Left/right are interpreted by the rail controller. */
export function CategoryRailBar<T extends string>({
  pages,
  labels,
  testID = 'catalog-bar',
  active,
  barRef,
  onSelect,
  onFocus,
  onBlur,
  preferred = false,
  nativeEnabled = true,
  nextFocusDown,
  destinationRef,
  focusScope,
  enabled = true,
  revision = 0,
  entryIds = [],
  style,
}: {
  pages: readonly T[];
  labels: Record<T, string>;
  testID?: string;
  active: T;
  barRef: React.RefObject<View | null>;
  onSelect: (hub: T) => void;
  onFocus: () => void;
  onBlur?: () => void;
  preferred?: boolean;
  nativeEnabled?: boolean;
  nextFocusDown?: number;
  destinationRef?: React.RefObject<((tag?: number) => void) | null>;
  focusScope?: string;
  enabled?: boolean;
  revision?: number;
  entryIds?: readonly string[];
  style?: StyleProp<ViewStyle>;
}) {
  const [focused, setFocused] = useState(false);
  const [destination, setDestination] = useState(nextFocusDown);
  const resolvedDestination = destinationRef ? destination : nextFocusDown;
  useImperativeHandle(destinationRef, () => setDestination, []);
  const useNativeBar = nativeEnabled && nativeCategoryBar;
  useFocusBoundary(barRef, enabled);
  const Surface = useNativeBar ? NativeCategoryBar! : View;
  const choose = (next: T) => {
    if (!enabled || next === active) return;
    playCategorySound(pages.indexOf(active), pages.indexOf(next));
    onSelect(next);
  };
  return (
    <TVFocusGuideView
      testID={testID + '-navigation'}
      style={[styles.navigation, style]}
      autoFocus={enabled}
      trapFocusLeft
      trapFocusRight
      trapFocusDown={resolvedDestination === undefined}
    >
      <Surface
        style={{ flex: 1 }}
        {...(useNativeBar
          ? {
              groupKeys: pages,
              entryIds,
              focusScope,
              activeGroup: active,
              selectionRevision: revision,
              activeColor: theme.colors.text,
              selectedColor: theme.colors.accent,
              inactiveColor: theme.colors.dim,
            }
          : {})}
      >
        <Pressable
          android_disableSound
          ref={barRef}
          testID={testID}
          nativeID="skyplay-category-bar"
          hasTVPreferredFocus={preferred && enabled}
          nextFocusDown={resolvedDestination}
          focusable={enabled}
          accessibilityRole="adjustable"
          accessibilityLabel={fr.homeCategoryRail}
          accessibilityValue={{ text: labels[active] }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={event => {
            const step = event.nativeEvent.actionName === 'increment' ? 1 : -1;
            const next = pages[pages.indexOf(active) + step];
            if (next) {
              choose(next);
            }
          }}
          onFocus={() => {
            if (!enabled) return;
            setFocused(true);
            onFocus();
          }}
          onBlur={() => {
            setFocused(false);
            onBlur?.();
          }}
          style={styles.rail}
          tvParallaxProperties={{ enabled: false }}
        >
          {pages.map(hub => (
            <Pressable
              android_disableSound
              key={hub}
              testID={`nav-${hub}`}
              nativeID={`skyplay-category-label-${hub}`}
              focusable={false}
              accessible={false}
              accessibilityState={{ selected: hub === active }}
              onPress={() => choose(hub)}
              style={styles.labelButton}
            >
              <Copy
                style={[
                  styles.label,
                  !useNativeBar && hub === active && styles.active,
                ]}
              >
                {labels[hub]}
              </Copy>
              {!useNativeBar && hub === active && focused && (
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
  navigation: {
    marginTop: theme.layout.categoryMarginTop,
    marginBottom: theme.layout.categoryMarginBottom,
    height: 62,
  },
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
