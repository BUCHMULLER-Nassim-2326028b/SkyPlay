import React from 'react';
import {
  Platform,
  requireNativeComponent,
  StyleSheet,
  UIManager,
  View,
} from 'react-native';
import type {ColorValue, ViewProps} from 'react-native';

type FadeProps = ViewProps & {
  color: ColorValue;
  alphaStops: readonly number[];
  vertical?: boolean;
  reverse?: boolean;
};
const NativeFade =
  Platform.OS === 'android' && UIManager.getViewManagerConfig('SkyPlayGradient')
    ? requireNativeComponent<FadeProps>('SkyPlayGradient')
    : null;

/** A cached GPU gradient; fine slices also support an older installed native binary. */
export const Fade = React.memo(function FadeView({
  color,
  alphaStops,
  vertical = false,
  reverse = false,
  style,
  ...props
}: FadeProps) {
  if (NativeFade) {
    return (
      <NativeFade
        {...props}
        pointerEvents="none"
        color={color}
        alphaStops={alphaStops}
        vertical={vertical}
        reverse={reverse}
        style={style}
      />
    );
  }
  return (
    <View
      {...props}
      pointerEvents="none"
      style={[
        style,
        {
          flexDirection: vertical
            ? reverse
              ? 'column-reverse'
              : 'column'
            : reverse
            ? 'row-reverse'
            : 'row',
        },
      ]}
    >
      {Array.from({length: 128}, (_, index) => {
        const position = (index / 127) * (alphaStops.length - 1);
        const stop = Math.floor(position);
        const start = alphaStops[stop] ?? 0;
        const end =
          alphaStops[Math.min(stop + 1, alphaStops.length - 1)] ?? start;
        return (
          <View
            key={index}
            style={[
              styles.slice,
              {
                backgroundColor: color,
                opacity: start + (end - start) * (position - stop),
              },
            ]}
          />
        );
      })}
    </View>
  );
});
const styles = StyleSheet.create({slice: {flex: 1}});
