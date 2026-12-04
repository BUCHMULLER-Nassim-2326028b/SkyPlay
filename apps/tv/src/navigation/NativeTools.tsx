import React from 'react';
import type { PropsWithChildren } from 'react';
import {
  Platform,
  requireNativeComponent,
  UIManager,
  View,
} from 'react-native';
import type { ViewProps } from 'react-native';

export const nativeToolNavigation =
  Platform.OS === 'android' &&
  UIManager.getViewManagerConfig('SkyPlayTools') != null;

export const NativeTools = nativeToolNavigation
  ? requireNativeComponent<ViewProps & { navigationEnabled?: boolean }>(
      'SkyPlayTools',
    )
  : null;

export function ToolsSurface({
  children,
  style,
  testID,
  nativeNavigation = true,
  navigationEnabled = true,
}: PropsWithChildren<{
  style?: ViewProps['style'];
  testID?: string;
  nativeNavigation?: boolean;
  navigationEnabled?: boolean;
}>) {
  if (nativeNavigation && NativeTools) {
    return (
      <NativeTools
        style={style}
        testID={testID}
        navigationEnabled={navigationEnabled}
      >
        {children}
      </NativeTools>
    );
  }
  return (
    <View style={style} testID={testID}>
      {children}
    </View>
  );
}
