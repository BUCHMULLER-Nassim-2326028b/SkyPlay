import React from 'react';
import Renderer, {act} from 'react-test-renderer';
import {NativeModules, DeviceEventEmitter} from 'react-native';
import {MetadataSettingsSchema} from '@skyplay/plugin-sdk';
import {AddonsScreen} from '../apps/tv/src/screens/AddonsScreen';

test('settings select an arbitrary installed metadata extension and save independent per-service policy', async () => {
  const previousMetadata = NativeModules.SkyPlayMetadata;
  const previousAddons = NativeModules.SkyPlayAddons;
  let state = MetadataSettingsSchema.parse({});
  const configure = jest.fn(async () => JSON.stringify({...state, configured: true}));
  const save = jest.fn(async (raw: string) => {state = MetadataSettingsSchema.parse({...JSON.parse(raw), configured: true}); return JSON.stringify(state);});
  let providerEnabled = false;
  const enable = jest.fn(async () => {providerEnabled = true;});
  NativeModules.SkyPlayMetadata = {settings: async () => JSON.stringify(state), saveSettings: save, setCredential: configure};
  const saveAddonSettings = jest.fn(async (_id: string, value: string) => value);
  NativeModules.SkyPlayAddons = {settings: async () => JSON.stringify({language: 'fr'}), saveSettings: saveAddonSettings, list: async () => JSON.stringify([
    {id: 'org.example.metadata', apiVersion: 1, name: 'Another provider', version: '1.0.0', license: 'MIT', category: 'metadata', domains: ['example.org'], credentials: {type: 'bearer', domain: 'example.org'}, settings: [{id: 'connection', title: 'Custom connection', fields: [{id: 'secret', type: 'credential', label: 'Custom token'}, {id: 'language', type: 'select', label: 'Custom language', default: 'fr', options: [{value: 'fr', label: 'French'}, {value: 'en', label: 'English'}]}]}], enabled: providerEnabled},
    {id: 'org.example.video', apiVersion: 1, name: 'Video service', version: '1.0.0', license: 'MIT', category: 'video', domains: [], enabled: true},
  ]), setEnabled: enable, invoke: async () => {throw new Error('HTTP_401');}};
  let tree: Renderer.ReactTestRenderer | undefined;
  const press = async (id: string) => {await act(async () => {tree!.root.findAll(node => node.props.testID === id && node.props.onPress)[0]!.props.onPress();});};
  try {
    await act(async () => {tree = Renderer.create(<AddonsScreen restoreFocus={() => {}} onOpenCatalog={() => {}} />);});
    await press('addon-configure');
    await press('metadata-provider-org.example.metadata');
    expect(enable).toHaveBeenCalledWith('org.example.metadata', true);
    expect(state.providerId).toBe('org.example.metadata');
    await press('addon-setting-language');
    expect(saveAddonSettings).toHaveBeenCalledWith('org.example.metadata', JSON.stringify({language: 'en'}));
    await press('metadata-configure');
    for (let index = 0; index < 16; index++) await press('credential-key-0');
    await press('credential-case');
    await press('credential-key-1');
    await act(async () => {DeviceEventEmitter.emit('skyplaySearchKey', {kind: 'paste', text: 'a'.repeat(100)});});
    await press('credential-save');
    expect(configure).toHaveBeenCalledWith('org.example.metadata', 'aaaaaaaaaaaaaaaaB' + 'a'.repeat(100));
    expect(state.enabled).toBe(true);
    await press('metadata-verify');
    expect(JSON.stringify(tree!.toJSON())).toContain('HTTP 401');
    await press('metadata-configure');
    await press('credential-cancel');
    expect(configure).toHaveBeenCalledTimes(1);
    await press('addon-preferences-back');
    await press('addon-org.example.video');
    await press('addon-configure');
    await press('metadata-service-org.example.video');
    expect(state.services['org.example.video']).toBe('source');
    expect(state.providerId).toBe('org.example.metadata');
  } finally {
    await act(async () => tree?.unmount());
    NativeModules.SkyPlayMetadata = previousMetadata;
    NativeModules.SkyPlayAddons = previousAddons;
  }
});
