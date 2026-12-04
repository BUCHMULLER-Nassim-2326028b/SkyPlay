import React from 'react';
import {requireNativeComponent, UIManager} from 'react-native';
import type {ViewProps} from 'react-native';

type TVLivePreviewProps = ViewProps & {
  active: boolean;
  session: string;
};

const NativeTVLivePreview = UIManager.getViewManagerConfig('SkyPlayTVPreview')
  ? requireNativeComponent<TVLivePreviewProps>('SkyPlayTVPreview')
  : null;

export function TVLivePreview(props: TVLivePreviewProps) {
  return NativeTVLivePreview ? <NativeTVLivePreview {...props} /> : null;
}
