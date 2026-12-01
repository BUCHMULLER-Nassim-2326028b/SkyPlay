import { Platform, requireNativeComponent, UIManager } from 'react-native';
import type { ViewProps } from 'react-native';

export const nativeToolNavigation =
  Platform.OS === 'android' &&
  UIManager.getViewManagerConfig('SkyPlayTools') != null;

export const NativeTools = nativeToolNavigation
  ? requireNativeComponent<ViewProps & { navigationEnabled?: boolean }>(
      'SkyPlayTools',
    )
  : null;
