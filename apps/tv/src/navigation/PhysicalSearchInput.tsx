import React, { useEffect } from 'react';
import {
  DeviceEventEmitter,
  requireNativeComponent,
  UIManager,
  View,
} from 'react-native';
import type { ViewProps } from 'react-native';
import { playInterfaceSound } from '@skyplay/metro-ui';

const NativeInput = UIManager.getViewManagerConfig('SkyPlaySearchInput')
  ? requireNativeComponent<ViewProps & { inputEnabled: boolean }>(
      'SkyPlaySearchInput',
    )
  : null;

export function PhysicalSearchInput({
  enabled,
  canInput,
  insert,
  erase,
  children,
}: React.PropsWithChildren<{
  enabled: boolean;
  canInput: () => boolean;
  insert: (text: string) => void;
  erase: () => void;
}>) {
  useEffect(() => {
    if (!enabled) return;
    const listener = DeviceEventEmitter.addListener(
      'skyplaySearchKey',
      (value: unknown) => {
        if (!canInput()) return;
        if (!value || typeof value !== 'object') return;
        const event = value as Record<string, unknown>;
        if (event.kind === 'backspace') {
          playInterfaceSound('select');
          erase();
        } else if (
          (event.kind === 'insert' || event.kind === 'paste') &&
          typeof event.text === 'string' &&
          event.text.length > 0 &&
          event.text.length <= (event.kind === 'paste' ? 2048 : 16) &&
          Array.from(event.text).every(character => {
            const code = character.codePointAt(0) ?? 0;
            return code >= 32 && (code < 127 || code > 159);
          })
        ) {
          playInterfaceSound('select');
          insert(event.text);
        }
      },
    );
    return () => listener.remove();
  }, [enabled, canInput, insert, erase]);
  return NativeInput ? (
    <NativeInput
      testID="physical-search-input"
      inputEnabled={enabled}
      style={{ flex: 1 }}
    >
      {children}
    </NativeInput>
  ) : (
    <View style={{ flex: 1 }}>{children}</View>
  );
}
