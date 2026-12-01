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

export const NativeFocusSurface = nativeFocusFeedback
  ? Animated.createAnimatedComponent(
      requireNativeComponent<
        ViewProps & {
          feedbackEnabled?: boolean;
          motionEnabled?: boolean;
          frameColor?: ColorValue;
        }
      >('SkyPlayFocus'),
    )
  : null;
