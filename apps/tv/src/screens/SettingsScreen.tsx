import React, {useEffect, useRef, useState} from 'react';
import {ScrollView, View} from 'react-native';
import {MetroTile, theme} from '@skyplay/metro-ui';
import type {MetadataPolicy} from '@skyplay/plugin-sdk';
import {Button, Copy, common} from '../components/Primitives';
import {fr} from '../configuration/strings';
import {useMetadataSettings} from '../metadata/hooks';
import {metadataSettings} from '../metadata/client';
import {StyleSheet} from 'react-native';

export type SettingsPageState = {section: 'general' | 'metadata' | 'television' | 'storage' | 'about'; addonId?: string};
const modes: MetadataPolicy[] = ['source', 'fill', 'prefer'];
function Preference({id, label, value, press}: {id: string; label: string; value: string; press: () => void}) {
  return <MetroTile id={id} variant="text" label={`${label} : ${value}`} registerFocus onPress={press} style={styles.preference}><Copy style={styles.preferenceLabel}>{label}</Copy><Copy lines={1} style={styles.preferenceValue}>{value}</Copy></MetroTile>;
}
export function SettingsScreen({reduced, debug, toggleMotion, toggleDebug, extensions, position, television}: {
  position?: SettingsPageState; reduced: boolean; debug: boolean; toggleMotion: () => void; toggleDebug: () => void; extensions: () => void; television?: () => void;
}) {
  const [section, setSection] = useState<SettingsPageState['section']>(position?.section ?? 'general');
  const [viewport, setViewport] = useState(400);
  const [notice, setNotice] = useState('');
  const settings = useMetadataSettings();
  const alive = useRef(true);
  useEffect(() => {alive.current = true; return () => {alive.current = false;};}, []);
  const run = async (action: () => Promise<unknown>) => {try {await action(); if (alive.current) setNotice(fr.metadataSaved);} catch {if (alive.current) setNotice(fr.metadataError);}};
  return <View style={styles.page}>
    <Copy style={common.pageTitle}>{fr.settingsTitle}</Copy>
    <View style={styles.columns}>
      <View style={styles.sections}>
        {(['general', 'metadata', 'television', 'storage', 'about'] as const).map(value => <MetroTile key={value} id={`settings-tab-${value}`} variant="text" label={fr.settingsSections[value]} registerFocus rememberFocus={false} onPress={() => {setSection(value); if (position) {position.section = value; delete position.addonId;} setNotice('');}} style={[styles.section, section === value && styles.sectionActive]}><Copy style={[styles.sectionLabel, section === value && styles.sectionLabelActive]}>{fr.settingsSections[value]}</Copy></MetroTile>)}
      </View>
      <View style={styles.content} onLayout={event => {const height = Math.round(event.nativeEvent.layout.height); if (height > 0) setViewport(height);}}>
        <ScrollView key={section} style={{height: viewport, flex: 0}} contentContainerStyle={styles.body} focusable={false}>
          <>
            <Copy style={styles.heading}>{fr.settingsSections[section]}</Copy>
            {section === 'general' && <>
              <Preference id="settings-motion" label={fr.reducedMotion} value={reduced ? fr.on : fr.off} press={toggleMotion} />
              <Preference id="settings-debug" label={fr.focusDebug} value={debug ? fr.on : fr.off} press={toggleDebug} />
              <Button id="settings-extensions" title={fr.manageServices} onPress={extensions} />
              <Copy style={styles.hint}>{fr.sessionNotice}</Copy>
            </>}
            {section === 'television' && <><Copy style={styles.hint}>{fr.tvSourceHelp}</Copy><Button id="settings-tv-sources" title={fr.tvLists} primary onPress={() => television?.()} /><Copy style={styles.hint}>{fr.tvSourcePrivate}</Copy></>}
            {section === 'metadata' && <>
              <Copy style={styles.hint}>{fr.catalogDefaultsHelp}</Copy>
              <Preference id="metadata-enabled" label={fr.metadataEnable} value={settings.enabled ? fr.on : fr.off} press={() => {run(() => metadataSettings.save({enabled: !settings.enabled}));}} />
              <Preference id="metadata-mode" label={fr.metadataDefault} value={fr.metadataModes[settings.mode]} press={() => {run(() => metadataSettings.save({mode: modes[(modes.indexOf(settings.mode) + 1) % modes.length]!}));}} />
              {(['titles', 'artwork', 'descriptions', 'genres'] as const).map(field => <Preference key={field} id={`metadata-${field}`} label={fr.metadataFields[field]} value={settings[field] ? fr.on : fr.off} press={() => {run(() => metadataSettings.save({[field]: !settings[field]}));}} />)}
            </>}
            {section === 'storage' && <><Copy style={styles.hint}>{fr.metadataCacheHelp}</Copy><Button id="metadata-cache" title={fr.metadataClearCache} onPress={() => {run(() => metadataSettings.clear());}} /></>}
            {section === 'about' && <Copy>{fr.version}</Copy>}
            {!!notice && <Copy>{notice}</Copy>}
          </>
        </ScrollView>
      </View>
    </View>
  </View>;
}
const styles = StyleSheet.create({
  page: {flex: 1}, columns: {flex: 1, flexDirection: 'row', gap: 24},
  sections: {width: 270, gap: 6}, content: {flex: 1, minHeight: 0},
  body: {paddingHorizontal: 24, paddingTop: 6, gap: 16, paddingBottom: 48},
  section: {height: 56, borderLeftWidth: 3, borderLeftColor: 'transparent', justifyContent: 'center'},
  sectionActive: {borderLeftColor: theme.colors.accent},
  sectionLabel: {fontSize: 24, fontWeight: '300', paddingHorizontal: 18, color: theme.colors.dim},
  sectionLabelActive: {color: theme.colors.text},
  preference: {height: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: theme.colors.line},
  preferenceLabel: {fontSize: 21, fontWeight: '300'}, preferenceValue: {fontSize: 17, color: theme.colors.dim, maxWidth: '55%'},
  heading: {fontSize: 30, fontWeight: '300', marginBottom: 8},
  hint: {fontSize: 17, lineHeight: 25, color: theme.colors.dim},
  logo: {width: 180, height: 48, alignSelf: 'flex-start', marginVertical: 16},
});
