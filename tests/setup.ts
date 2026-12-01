// Native spatial navigation and animations require device verification; these
// component tests verify application behavior under RN's official Jest mocks.
import {AccessibilityInfo} from 'react-native';

beforeEach(() => {
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(true);
});
