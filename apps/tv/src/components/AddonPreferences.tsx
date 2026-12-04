import React, {useEffect, useRef, useState} from 'react';
import {BackHandler, DeviceEventEmitter, Image, View} from 'react-native';
import type {InstalledAddon, MetadataPolicy} from '@skyplay/plugin-sdk';
import {theme} from '@skyplay/metro-ui';
import type {SnapshotStatusSchema} from '@skyplay/plugin-sdk';
import type {z} from 'zod';
import {addons} from '../addons/client';
import {metadataSettings} from '../metadata/client';
import {useMetadataSettings} from '../metadata/hooks';
import {SnapshotProgress} from './SnapshotProgress';
import {CredentialEditor} from './CredentialEditor';
import {Button, Copy} from './Primitives';
import {fr} from '../configuration/strings';

export function AddonPreferences({addon, close}: {addon: InstalledAddon; close: () => void}) {
  const metadata = useMetadataSettings();
  const credentialRef = useRef<View>(null);
  const restoreCredential = useRef(false);
  const [snapshot, setSnapshot] = useState<z.infer<typeof SnapshotStatusSchema>>();
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [credential, setCredential] = useState<{label: string; description?: string}>();
  const [logo, setLogo] = useState<string>();
  const [notice, setNotice] = useState('');
  const [enabled, setEnabled] = useState(!!addon.enabled);
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    alive.current = true;
    addons.settings(addon.id).then(result => {if (alive.current) setValues(result);}).catch(() => {if (alive.current) setNotice(fr.metadataNativeRequired);});
    if (addon.attribution?.logo) addons.resource(addon.id, addon.attribution.logo).then(uri => {if (alive.current) setLogo(uri);}).catch(() => {});
    return () => {alive.current = false; request.current?.abort();};
  }, [addon.id, addon.attribution?.logo]);
  useEffect(() => {
    if (!addon.catalogueSnapshot) return;
    let mounted = true; let pending = false; let building = false;
    const update = () => {if (pending) return; pending = true; addons.snapshotStatus(addon.id).then(value => {if (mounted) {building = value.phase === 'building'; setSnapshot(value); if (value.phase === 'error') setNotice('');}}).catch(() => {if (mounted) {building = false; setSnapshot(undefined); setNotice(fr.snapshotUnavailable);}}).finally(() => {pending = false;});};
    update();
    const listener = DeviceEventEmitter.addListener('skyplaySystemStatus', (raw: unknown) => {if (typeof raw !== 'string') return; try {const event: unknown = JSON.parse(raw); if (event && typeof event === 'object' && 'addonId' in event && event.addonId === addon.id) update();} catch { /* Ignore malformed events. */ }});
    const changed = DeviceEventEmitter.addListener('skyplayCatalogueChanged', (id: unknown) => {if (id === addon.id) update();});
    const timer = setInterval(() => {if (building) update();}, 1500);
    return () => {mounted = false; clearInterval(timer); listener.remove(); changed.remove();};
  }, [addon.id, addon.catalogueSnapshot]);
  const run = async (action: () => Promise<unknown>, success = fr.metadataSaved) => {
    if (busy) return; setBusy(true); setNotice('');
    try {await action(); if (alive.current) setNotice(success);}
    catch (error) {if (alive.current) {const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : error instanceof Error ? error.message : ''; setNotice(code.includes('HTTP_401') ? fr.metadataUnauthorized : code.includes('HTTP_403') ? fr.metadataForbidden : fr.metadataError + (/^[A-Z0-9_]{1,60}$/.test(code) ? ` (${code})` : ''));}}
    finally {if (alive.current) setBusy(false);}
  };
  useEffect(() => {if (credential) return; const listener = BackHandler.addEventListener('hardwareBackPress', () => {close(); return true;}); return () => listener.remove();}, [credential, close]);
  useEffect(() => {if (!credential && restoreCredential.current) {restoreCredential.current = false; const timer = setTimeout(() => credentialRef.current?.requestTVFocus?.(), 0); return () => clearTimeout(timer);}}, [credential]);
  if (credential) return <View style={{height: 500}}><CredentialEditor title={credential.label} help={credential.description} save={value => metadataSettings.configureFor(addon.id, value)} close={() => {restoreCredential.current = true; setCredential(undefined);}} /></View>;
  const modes: MetadataPolicy[] = ['source', 'fill', 'prefer'];
  const policy = metadata.services[addon.id];
  return <View style={{gap: 16}}>
    <Button id="addon-preferences-back" title={fr.back} onPress={close} />
    <Copy style={{fontSize: 36, fontWeight: '300'}}>{addon.name}</Copy>
    <Copy style={{color: theme.colors.dim}}>{`v${addon.version} · ${addon.license}`}</Copy>
    <Button id="addon-preferences-enabled" title={enabled ? fr.addonDisable : fr.addonEnable} onPress={() => {run(async () => {await addons.enable(addon.id, !enabled); setEnabled(!enabled);});}} />
    {(addon.settings ?? (addon.credentials ? [{id: 'connection', title: fr.metadataTitle, fields: [{id: 'credential', type: 'credential' as const, label: fr.metadataConfigure}]}] : [])).map(section => <View key={section.id} style={{gap: 10}}>
      <Copy style={{fontSize: 25, fontWeight: '300'}}>{section.title}</Copy>
      {section.fields.map(field => {
        const value = values[field.id] ?? ('default' in field ? field.default : undefined);
        const display = field.type === 'boolean' ? value ? fr.on : fr.off : field.type === 'select' ? field.options.find(option => option.value === value)?.label ?? String(value) : fr.metadataConfigure;
        return <View key={field.id} style={{gap: 4}}>
          <Button focusRef={field.type === 'credential' ? credentialRef : undefined} id={field.type === 'credential' ? 'metadata-configure' : `addon-setting-${field.id}`} title={`${field.label} : ${display}`} onPress={() => {
            if (field.type === 'credential') {setCredential(field); return;}
            const next = field.type === 'boolean' ? !value : field.options[(field.options.findIndex(option => option.value === value) + 1) % field.options.length]!.value;
            run(async () => {const result = await addons.saveSettings(addon.id, {[field.id]: next}); if (alive.current) setValues(result);});
          }} />
          {field.description && <Copy style={{fontSize: 16, color: theme.colors.dim}}>{field.description}</Copy>}
        </View>;
      })}
    </View>)}
    {addon.catalogueSnapshot && <View style={{gap: 10}}>
      <Copy style={{fontSize: 25, fontWeight: '300'}}>{fr.snapshotTitle}</Copy>
      {snapshot && <SnapshotProgress status={snapshot} />}
      {enabled && <Button id="addon-snapshot-refresh" title={snapshot?.phase === 'error' || snapshot?.phase === 'paused' ? fr.snapshotRetry : fr.snapshotRefresh} onPress={() => {run(() => addons.refreshSnapshot(addon.id), fr.snapshotRequested);}} />}
    </View>}
    {addon.category === 'metadata' && <>
      <Button id={`metadata-provider-${addon.id}`} primary={metadata.providerId === addon.id} title={fr.useMetadataProvider} onPress={() => {run(async () => {if (!enabled) {await addons.enable(addon.id, true); setEnabled(true);} await metadataSettings.save({providerId: addon.id, enabled: true});});}} />
      <Button id="metadata-verify" title={fr.metadataVerify} onPress={() => {run(async () => {const controller = new AbortController(); request.current = controller; await addons.metadataGenres(addon.id, controller.signal);});}} />
      {addon.credentials && <Button id="metadata-forget" title={fr.metadataForget} onPress={() => {run(() => metadataSettings.forgetFor(addon.id));}} />}
    </>}
    {addon.category === 'video' && <View style={{gap: 10}}>
      <Copy style={{fontSize: 25, fontWeight: '300'}}>{fr.sourceMetadata}</Copy>
      <Copy style={{fontSize: 16, color: theme.colors.dim}}>{fr.sourceMetadataHelp}</Copy>
      <Button id={`metadata-service-${addon.id}`} title={policy ? fr.metadataModes[policy] : fr.metadataInherit} onPress={() => {run(() => {const services = {...metadata.services}; if (!policy) services[addon.id] = 'source'; else if (policy === 'prefer') delete services[addon.id]; else services[addon.id] = modes[(modes.indexOf(policy) + 1) % modes.length]!; return metadataSettings.save({services});});}} />
    </View>}
    {addon.attribution && <View style={{gap: 12, marginTop: 16}}>
      <Copy style={{fontSize: 25, fontWeight: '300'}}>{fr.settingsSections.about}</Copy>
      {logo && <Image source={{uri: logo}} resizeMode="contain" style={{width: 180, height: 48}} accessibilityLabel={addon.name} />}
      <Copy>{addon.attribution.text}</Copy><Copy style={{color: theme.colors.dim}}>{addon.attribution.website}</Copy>
    </View>}
    {busy && <Copy>{fr.metadataSaving}</Copy>}
    {!!notice && <Copy>{notice}</Copy>}
  </View>;
}
