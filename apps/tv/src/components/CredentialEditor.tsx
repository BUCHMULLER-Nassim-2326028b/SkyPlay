import React, {useEffect, useRef, useState} from 'react';
import {BackHandler, StyleSheet, View, TVFocusGuideView} from 'react-native';
import {FocusScope, MetroTile, theme} from '@skyplay/metro-ui';
import {Button, Copy} from './Primitives';
import {PhysicalSearchInput} from '../navigation/PhysicalSearchInput';
import {fr} from '../configuration/strings';

/** TV-first secret entry. No IME, no secret in labels, logs or accessibility text. */
export function CredentialEditor({save, close, title, help, initialValue = '', raw = false, secret = true}: {title?: string; help?: string; initialValue?: string; raw?: boolean; secret?: boolean; save: (token: string) => Promise<void>; close: () => void}) {
  const [width, setWidth] = useState(846);
  const keyboardWidth = Math.min(594, Math.max(280, (width - 48) * 0.64));
  const [value, setValue] = useState(initialValue);
  const [upper, setUpper] = useState(false);
  const [visible, setVisible] = useState(!secret);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const memory = useRef<Record<string, string>>({});
  const keys = 'abcdefghijklmnopqrstuvwxyz0123456789._-:/?&=+%@#! ';
  const columns = raw ? 10 : 8;
  useEffect(() => {const listener = BackHandler.addEventListener('hardwareBackPress', () => {if (!busy) close(); return true;}); return () => listener.remove();}, [close, busy]);
  const insert = (text: string) => {if (!busy) setValue(old => (old + text).slice(0, 2048));};
  return (
    <FocusScope memory={memory} group="credential" initial="credential-key-0" direction={{current: 'down'}}>
      <PhysicalSearchInput enabled={!busy} canInput={() => !busy} insert={insert} erase={() => setValue(old => old.slice(0, -1))}>
        <TVFocusGuideView trapFocusLeft trapFocusRight trapFocusUp trapFocusDown style={styles.page} onLayout={event => {const next = event.nativeEvent.layout.width; if (next > 0) setWidth(next);}}>
          <Copy style={styles.title}>{title ?? fr.credentialTitle}</Copy>
          <Copy style={styles.hint}>{help ?? fr.credentialHelp}</Copy>
          <View accessible accessibilityLabel={fr.credentialValue(value.length)} style={styles.value}>
            <Copy lines={2}>{visible ? value || fr.credentialEmpty : fr.credentialValue(value.length)}</Copy>
          </View>
          <View style={styles.columns}><View style={[styles.keys, {width: keyboardWidth}]}>
            {Array.from(keys).map((letter, index) => <MetroTile key={letter} id={`credential-key-${index}`} variant="control" registerFocus rememberFocus={false} label={upper ? letter.toUpperCase() : letter} style={[styles.key, {height: raw ? 34 : 42, width: (keyboardWidth - (columns - 1) * 6) / columns}]} onPress={() => insert(upper ? letter.toUpperCase() : letter)}><Copy style={[styles.letter, raw && {fontSize: 20}]}>{upper ? letter.toUpperCase() : letter}</Copy></MetroTile>)}
          </View>
          <View style={styles.commands}><View style={styles.actions}>
            <Button id="credential-case" title={upper ? 'abc' : 'ABC'} onPress={() => setUpper(old => !old)} />
            <Button id="credential-delete" title={fr.searchDelete} onPress={() => {if (!busy) setValue(old => old.slice(0, -1));}} />
          </View><View style={styles.actions}>
            <Button id="credential-clear" title={fr.credentialClear} onPress={() => {if (!busy) setValue('');}} />
            <Button id="credential-show" title={visible ? fr.credentialHide : fr.credentialShow} onPress={() => setVisible(old => !old)} />
          </View>
          <View style={styles.actions}>
            <Button id="credential-save" primary title={busy ? fr.metadataSaving : fr.credentialSave} onPress={() => {
              if (busy) return; setBusy(true); setError(false);
              save(raw ? value : value.trim().replace(/^Bearer\s+/i, '')).then(close).catch(() => {setError(true); setBusy(false);});
            }} />
            <Button id="credential-cancel" title={fr.back} onPress={() => {if (!busy) close();}} />
          </View>
          </View></View>
          {error && <Copy>{fr.credentialInvalid}</Copy>}
        </TVFocusGuideView>
      </PhysicalSearchInput>
    </FocusScope>
  );
}
const styles = StyleSheet.create({
  page: {flex: 1, gap: 12, padding: 12}, title: {fontSize: 30, fontWeight: '300'},
  hint: {fontSize: 17, color: theme.colors.dim}, value: {minHeight: 48, padding: 10, backgroundColor: theme.colors.surface},
  keys: {flexDirection: 'row', flexWrap: 'wrap', gap: 6, width: 594}, key: {width: 54, height: 42, backgroundColor: theme.colors.surface},
  columns: {flexDirection: 'row', gap: 24}, commands: {flex: 1, gap: 12},
  letter: {fontSize: 24, textAlign: 'center', paddingTop: 4}, actions: {flexDirection: 'row', flexWrap: 'wrap', gap: 12},
});
