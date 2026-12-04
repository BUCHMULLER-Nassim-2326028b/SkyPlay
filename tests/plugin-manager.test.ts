import {PluginManager} from '@skyplay/plugin-manager';
import {FixturePlugin as MockPlugin} from './fixtures/FixturePlugin';
import {CatalogSchema, ManifestSchema} from '@skyplay/plugin-sdk';

describe('SDK and plugin lifecycle', () => {
  test('rejects duplicate media and source IDs and oversized catalogs', async () => {
    const plugin = new MockPlugin({latencyMs: 1});
    await plugin.initialize();
    const items = await plugin.getCatalog({
      locale: 'fr',
      signal: new AbortController().signal,
    });
    const item = items[0]!;
    expect(CatalogSchema.safeParse([item, item]).success).toBe(false);
    expect(
      CatalogSchema.safeParse([
        {...item, sources: [item.sources[0]!, item.sources[0]!]},
      ]).success,
    ).toBe(false);
    expect(
      CatalogSchema.safeParse(
        Array.from({length: 301}, (_, i) => ({...item, id: `item-${i}`})),
      ).success,
    ).toBe(false);
    await plugin.dispose();
  });
  test('validates the manifest and rejects unknown runtime, permissions and SDK', () => {
    const manifest = new MockPlugin().manifest;
    expect(ManifestSchema.safeParse(manifest).success).toBe(true);
    for (const change of [
      {sdkVersion: '1.0.0'},
      {runtime: {type: 'javascript'}},
      {permissions: {network: true, localNetwork: false}},
      {id: '../plugin'},
      {version: 'latest'},
    ]) {
      expect(ManifestSchema.safeParse({...manifest, ...change}).success).toBe(
        false,
      );
    }
  });
  test('rejects duplicate instances and plugin identity collisions', () => {
    const manager = new PluginManager();
    manager.register(new MockPlugin());
    expect(() => manager.register(new MockPlugin())).toThrow('Duplicate');
    expect(() => manager.register(new MockPlugin(), 'other')).toThrow(
      'collision',
    );
  });
  test('verifies capabilities against actual methods', () => {
    const plugin = new MockPlugin();
    expect(() =>
      new PluginManager().register({
        manifest: plugin.manifest,
        initialize: async () => {},
        dispose: async () => {},
      }),
    ).toThrow('Missing catalog');
  });
  test('aggregates only enabled plugins with scoped source identities', async () => {
    const manager = new PluginManager();
    manager.register(new MockPlugin({latencyMs: 1}));
    const id = manager.list()[0]!.instanceId;
    expect((await manager.catalog()).items).toEqual([]);
    await manager.setEnabled(id, true);
    const result = await manager.catalog();
    expect(result.items).toHaveLength(6);
    expect(result.channels).toHaveLength(3);
    expect(result.items[0]?.sources).toHaveLength(2);
    expect(
      result.items.every(
        (item) => item.instanceId === id && item.key.startsWith(id),
      ),
    ).toBe(true);
    expect(
      result.items.find((item) => item.title === 'Néon District')?.type,
    ).toBe('series');
    await manager.setEnabled(id, false);
    expect((await manager.catalog()).items).toEqual([]);
    await manager.setEnabled(id, true);
    expect((await manager.catalog()).items).toHaveLength(6);
    await manager.dispose();
  });
  test('disabling cancels an active catalog and discards stale results', async () => {
    const manager = new PluginManager();
    manager.register(new MockPlugin({latencyMs: 30}));
    const id = manager.list()[0]!.instanceId;
    await manager.setEnabled(id, true);
    const pending = manager.catalog();
    await manager.setEnabled(id, false);
    expect((await pending).items).toEqual([]);
    expect(manager.list()[0]?.status).toBe('disabled');
  });
  test('rapid enable/disable/enable keeps lifecycle serialized', async () => {
    const manager = new PluginManager();
    manager.register(new MockPlugin({latencyMs: 1}));
    const id = manager.list()[0]!.instanceId;
    await Promise.all([
      manager.setEnabled(id, true),
      manager.setEnabled(id, false),
      manager.setEnabled(id, true),
    ]);
    expect(manager.list()[0]?.status).toBe('ready');
    expect((await manager.catalog()).items).toHaveLength(6);
    await manager.dispose();
  });
  test('a failing provider leaves other providers available', async () => {
    const manager = new PluginManager();
    const broken = new MockPlugin({latencyMs: 1, fail: true});
    const healthy = new MockPlugin({latencyMs: 1});
    const alternative = {...healthy.manifest, id: 'org.skyplay.alternative'};
    manager.register(broken);
    manager.register({
      manifest: alternative,
      initialize: () => healthy.initialize(),
      dispose: () => healthy.dispose(),
      getCatalog: (context) => healthy.getCatalog(context),
      getChannels: (context) => healthy.getChannels(context),
    });
    await Promise.all(
      manager.list().map((p) => manager.setEnabled(p.instanceId, true)),
    );
    const result = await manager.catalog();
    expect(result.failed).toHaveLength(1);
    expect(result.items).toHaveLength(6);
    expect(result.items.every((item) => item.pluginId === alternative.id)).toBe(
      true,
    );
    await manager.dispose();
  });
  test('rejects malformed catalog responses without exposing them', async () => {
    const manager = new PluginManager();
    const plugin = new MockPlugin();
    jest.spyOn(plugin, 'getCatalog').mockResolvedValue([{id: 'bad'} as never]);
    manager.register(plugin);
    await manager.setEnabled(manager.list()[0]!.instanceId, true);
    const result = await manager.catalog();
    expect(result.items).toEqual([]);
    expect(result.failed).toHaveLength(1);
    await manager.dispose();
  });
  test('times out a nonresponsive provider and aborts its request', async () => {
    const manager = new PluginManager(15);
    const plugin = new MockPlugin();
    let observed: AbortSignal | undefined;
    jest.spyOn(plugin, 'getCatalog').mockImplementation((context) => {
      observed = context.signal;
      return new Promise(() => {});
    });
    manager.register(plugin);
    await manager.setEnabled(manager.list()[0]!.instanceId, true);
    const result = await manager.catalog();
    expect(result.failed).toHaveLength(1);
    expect(observed?.aborted).toBe(true);
    await manager.dispose();
  });
});
