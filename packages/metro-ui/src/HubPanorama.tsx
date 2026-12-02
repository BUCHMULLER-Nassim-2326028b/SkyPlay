import React, {useImperativeHandle, useRef} from 'react';
import {
  findNodeHandle,
  requireNativeComponent,
  StyleSheet,
  UIManager,
  View,
} from 'react-native';
import type {ScrollViewProps} from 'react-native';
import {useMotion} from './Motion';
import {theme} from './theme';

const NativeRail = requireNativeComponent<
  ScrollViewProps & {motionEnabled: boolean}
>('SkyPlayRail');
export const RAIL_WIDTH = 1104;
export const RAIL_STRIDE = RAIL_WIDTH + 32;
const INSET = (1280 - RAIL_WIDTH) / 2;
export type RailCameraHandle = {frameTarget: (target: number) => void};

/** All groups share one persistent native focus/scroll space. */
export function HubPanorama<T extends string>({
  pages,
  active,
  renderPage,
  cameraRef,
  pageHeight = 490,
}: {
  pages: readonly T[];
  active: T;
  renderPage: (page: T, active: boolean) => React.ReactNode;
  cameraRef?: React.RefObject<RailCameraHandle | null>;
  pageHeight?: number;
}) {
  const nativeRef = useRef<React.ElementRef<typeof NativeRail>>(null);
  const motion = useMotion();
  useImperativeHandle(
    cameraRef,
    () => ({
      frameTarget(target) {
        const tag = findNodeHandle(nativeRef.current);
        if (tag !== null) {
          UIManager.dispatchViewManagerCommand(tag, 'frameTarget', [target]);
        }
      },
    }),
    [],
  );
  return (
    <View testID="hub-panorama" style={styles.viewport}>
      <NativeRail
        ref={nativeRef}
        testID="rail-camera"
        style={styles.viewportFill}
        motionEnabled={motion}
        horizontal
        pagingEnabled={false}
        removeClippedSubviews={false}
        showsHorizontalScrollIndicator={false}
      >
        <View
          collapsable={false}
          style={{
            width:
              INSET * 2 + pages.length * RAIL_WIDTH + (pages.length - 1) * 32,
            height: pageHeight,
          }}
        >
          {pages.map((page, index) => (
            <View
              key={page}
              testID={'rail-page-' + page}
              nativeID={'skyplay-rail-group-' + page}
              collapsable={false}
              style={[
                styles.page,
                {left: INSET + index * RAIL_STRIDE, height: pageHeight},
              ]}
            >
              {renderPage(page, page === active)}
            </View>
          ))}
        </View>
      </NativeRail>
      {(['left', 'right'] as const).map((side) => (
        <View
          key={side}
          pointerEvents="none"
          style={[styles.fade, {[side]: 0}, side === 'right' && styles.reverse]}
        >
          {Array.from({length: 8}, (_, step) => (
            <View
              key={step}
              style={{
                width: 8,
                height: '100%',
                backgroundColor: theme.colors.background,
                opacity: (8 - step) / 8,
              }}
            />
          ))}
        </View>
      ))}
    </View>
  );
}
const styles = StyleSheet.create({
  viewport: {flex: 1, width: 1280, marginLeft: -48, overflow: 'hidden'},
  viewportFill: {flex: 1},
  page: {position: 'absolute', top: 0, width: RAIL_WIDTH, height: 490},
  fade: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 64,
    flexDirection: 'row',
  },
  reverse: {flexDirection: 'row-reverse'},
});
