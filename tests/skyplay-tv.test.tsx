import React from 'react';
import Renderer, {act} from 'react-test-renderer';
import {Text, NativeModules} from 'react-native';
import {SkyPlayTVPlugin} from '@skyplay/tv-plugin';
import {PluginManager} from '@skyplay/plugin-manager';
import {ChannelsSchema, TVProgramSchema} from '@skyplay/plugin-sdk';
import Application from '../apps/tv/App';
import {LiveScreen} from '../apps/tv/src/screens/LiveScreen';
import {channelPrograms, guideCells, TV_MINUTE} from '../apps/tv/src/screens/tvGuideModel';
import {fr} from '../apps/tv/src/configuration/strings';

const now = new Date(2026, 11, 4, 20, 15).getTime();
async function catalogue() {
  const manager = new PluginManager(); manager.register(new SkyPlayTVPlugin(() => now));
  await manager.setEnabled(manager.list()[0]!.instanceId, true);
  const snapshot = await manager.catalog(); await manager.dispose(); return snapshot;
}
test('SkyPlay TV supplies only TV, with ordered real-time intervals and no VOD entrypoint', async () => {
  const plugin = new SkyPlayTVPlugin(() => now);
  expect(plugin.manifest.name).toBe('SkyPlay TV');
  expect(plugin.manifest.capabilities).toEqual(['live-tv', 'epg']);
  expect('getCatalog' in plugin).toBe(false);
  const snapshot = await catalogue();
  expect(snapshot.items).toEqual([]); expect(snapshot.channels).toHaveLength(6);
  expect(ChannelsSchema.safeParse(snapshot.channels).success).toBe(true);
  expect(snapshot.channels.every(channel => channel.programs?.some(program => program.startsAt <= now && program.endsAt > now))).toBe(true);
  expect(TVProgramSchema.safeParse({id: 'bad', title: 'Bad', startsAt: now, endsAt: now}).success).toBe(false);
});
test('guide geometry clips intervals without overlap and legacy midnight programmes keep their real duration', async () => {
  const {channels} = await catalogue();
  const channel = {...channels[0]!, programs: undefined, start: '23:30', end: '01:00'};
  const programs = channelPrograms(channel, now);
  expect(programs[0]!.endsAt - programs[0]!.startsAt).toBe(90 * TV_MINUTE);
  const cells = guideCells(programs, programs[0]!.startsAt + 30 * TV_MINUTE, 90 * TV_MINUTE);
  expect(cells).toHaveLength(1); expect(cells[0]!.offset).toBe(0); expect(cells[0]!.span).toBeCloseTo(2 / 3);
});
test('programme focus updates its details, time navigation works and no fake stream is started', async () => {
  jest.spyOn(Date, 'now').mockReturnValue(now);
  const {channels} = await catalogue();
  const onGuide = jest.fn(); let tree!: Renderer.ReactTestRenderer;
  const pressable = (id: string) => tree.root.findAll(node => node.props.testID === id && node.props.onPress)[0]!;
  try {
    await act(async () => {tree = Renderer.create(<LiveScreen channels={channels} guide={false} onGuide={onGuide} extensions={() => {}} />);});
    const future = channels[0]!.programs!.find(program => program.startsAt > now)!;
    const id = `${channels[0]!.key}/program/${future.id}`;
    await act(async () => {pressable(id).props.onFocus();});
    expect(tree.root.findByProps({testID: 'tv-program-details'}).findAllByType(Text).some(node => node.props.children === future.title)).toBe(true);
    await act(async () => {pressable(id).props.onPress();});
    expect(tree.root.findByProps({testID: 'tv-program-details'}).findAllByType(Text).some(node => node.props.children === fr.tvNoStream)).toBe(true);
    await act(async () => {pressable('tv-later').props.onPress(); pressable('live-guide').props.onPress();});
    expect(onGuide).toHaveBeenCalledTimes(1);
    expect(pressable(channels[0]!.key)).toBeDefined();
  } finally {await act(async () => tree?.unmount()); jest.restoreAllMocks();}
});
test('the default application has TV but no compiled VOD or studio catalogue', async () => {
  const previous = NativeModules.SkyPlayAddons; NativeModules.SkyPlayAddons = undefined;
  let tree!: Renderer.ReactTestRenderer;
  try {
    await act(async () => {tree = Renderer.create(<Application />);});
    await act(async () => {await new Promise<void>(resolve => setTimeout(resolve, 50));});
    expect(tree.root.findAllByProps({testID: 'home-tv-only'}).length).toBeGreaterThan(0);
    const json = JSON.stringify(tree.toJSON()); expect(json).not.toContain('Orbital'); expect(json).not.toContain('SkyPlay Studio');
  } finally {await act(async () => tree?.unmount()); NativeModules.SkyPlayAddons = previous;}
});
