import React from 'react';
import {Platform, requireNativeComponent, UIManager, View} from 'react-native';
import type {ViewProps} from 'react-native';

const Surface =
  Platform.OS === 'android' &&
  UIManager.getViewManagerConfig('SkyPlayTileLayer')
    ? requireNativeComponent<ViewProps>('SkyPlayTileLayer')
    : View;

/** Keep focus painting above siblings without changing their layout or mount order. */
export function TileLayer(props: ViewProps) {
  return <Surface {...props} />;
}
