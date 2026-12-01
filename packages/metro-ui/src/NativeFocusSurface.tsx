import {
  Animated,
  Platform,
  requireNativeComponent,
  UIManager,
} from 'react-native';
import type {ColorValue, ViewProps} from 'react-native';

// Non-Android renderers keep the JS implementation. Android requires a new APK.
export const nativeFocusFeedback =
  Platform.OS === 'android' &&
  UIManager.getViewManagerConfig('SkyPlayFocus') != null;

// The tools manager marks the APK revision that also supports control feedback.
// Older installed APKs keep their existing JS controls until rebuilt.
export const nativeControlFeedback =
  nativeFocusFeedback && UIManager.getViewManagerConfig('SkyPlayTools') != null;

export const NativeFocusSurface = nativeFocusFeedback
  ? Animated.createAnimatedComponent(
      requireNativeComponent<
        ViewProps & {
          feedbackEnabled?: boolean;
          feedbackStyle?: 'tile' | 'control';
          motionEnabled?: boolean;
          frameColor?: ColorValue;
          focusColor?: ColorValue;
          entranceActive?: boolean;
          entranceDelay?: number;
          entranceDuration?: number;
          entranceOffset?: number;
        }
      >('SkyPlayFocus'),
    )
  : null;
