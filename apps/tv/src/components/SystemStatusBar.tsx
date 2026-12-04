import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, DeviceEventEmitter, requireNativeComponent, StyleSheet, UIManager, View} from 'react-native';
import type {ViewProps} from 'react-native';
import {theme, useMotion} from '@skyplay/metro-ui';
import {SystemMessageQueue} from '@skyplay/plugin-manager';
import {SystemMessageEventSchema} from '@skyplay/plugin-sdk';
import type {SystemMessageEvent} from '@skyplay/plugin-sdk';
import {addons} from '../addons/client';
import {Copy} from './Primitives';

const NativeStatus = UIManager.getViewManagerConfig('SkyPlaySystemStatus') ? requireNativeComponent<ViewProps & {message: string; motionEnabled: boolean}>('SkyPlaySystemStatus') : null;
export function SystemStatusBar() {
  const queue = useRef(new SystemMessageQueue());
  const [message, setMessage] = useState<SystemMessageEvent | null>(null);
  const motion = useMotion();
  useEffect(() => {
    let active = true; let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      clearTimeout(timer); if (!active) return;
      const current = queue.current.current(); setMessage(current);
      if (current) timer = setTimeout(update, current.level === 'progress' ? 3600000 : Math.max(100, 8000 - (Date.now() - current.time)));
    };
    const listener = DeviceEventEmitter.addListener('skyplaySystemStatus', (raw: unknown) => {
      if (typeof raw !== 'string') return;
      try {queue.current.push(JSON.parse(raw)); update();} catch { /* Invalid extension messages never enter the UI. */ }
    });
    addons.systemMessages().then(messages => {if (active) {messages.forEach(value => queue.current.push(value)); update();}}).catch(() => {});
    return () => {active = false; clearTimeout(timer); listener.remove();};
  }, []);
  if (!message || !SystemMessageEventSchema.safeParse(message).success) return null;
  return <View testID="system-status" pointerEvents="none" accessible accessibilityRole="text" accessibilityLiveRegion={message.level === 'progress' ? 'none' : 'polite'} accessibilityLabel={message.text} style={styles.position}>
    {message.level === 'progress' && <ActivityIndicator size="small" color={theme.colors.accent} animating={motion} style={{width: 28}} />}
    {NativeStatus ? <NativeStatus message={message.text} motionEnabled={motion} style={styles.fill} /> : <View style={styles.fallback}><Copy lines={1} style={styles.text}>{message.text}</Copy></View>}
  </View>;
}
const styles = StyleSheet.create({position: {position: 'absolute', top: 79, right: 48, width: 490, height: 24, zIndex: 20, flexDirection: 'row', alignItems: 'stretch'}, fill: {flex: 1}, fallback: {flex: 1, backgroundColor: theme.colors.background, borderLeftWidth: 2, borderLeftColor: theme.colors.accent, paddingHorizontal: 8}, text: {fontSize: 15, lineHeight: 24, color: theme.colors.muted}});
