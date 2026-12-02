import {RemoteProviderManager, providerHttp} from '@skyplay/plugin-manager';
import type {RemoteProvider} from '@skyplay/plugin-sdk';

const media = {
  id: 'example',
  title: 'Example',
  type: 'series' as const,
  genres: [],
};
function provider(): RemoteProvider {
  return {
    manifest: {
      id: 'org.example.remote',
      name: 'Example',
      sdkVersion: '0.2.0',
      version: '0.1.0',
      license: 'MIT',
      domains: ['example.com'],
    },
    initialize: async () => {},
    dispose: async () => {},
    getCatalogPage: async () => ({items: [media], nextCursor: 'next'}),
    search: async () => ({items: [media], nextCursor: null}),
    getDetails: async () => media,
    getEpisodes: async () => ({
      items: [{id: 'ep1', title: 'First', season: 1, number: 1}],
      nextCursor: null,
    }),
    resolveSources: async () => [
      {
        id: 'source',
        label: 'Original',
        url: 'https://example.com/a.m3u8',
        format: 'hls',
      },
    ],
  };
}
test('remote manager supports catalog, search, details, episodes and sources independently of demo data', async () => {
  const service = provider();
  const manager = new RemoteProviderManager();
  const signal = new AbortController().signal;
  manager.register(service);
  await expect(manager.catalog(service.manifest.id, signal)).rejects.toThrow(
    'disabled',
  );
  await manager.setEnabled(service.manifest.id, true);
  expect((await manager.catalog(service.manifest.id, signal)).nextCursor).toBe(
    'next',
  );
  expect(
    (await manager.search(service.manifest.id, signal, 'example')).items[0],
  ).toEqual(media);
  expect(await manager.details(service.manifest.id, signal, 'example')).toEqual(
    media,
  );
  expect(
    (await manager.episodes(service.manifest.id, signal, 'example')).items[0]
      ?.number,
  ).toBe(1);
  expect(
    (await manager.sources(service.manifest.id, signal, 'example', 'ep1'))[0]
      ?.format,
  ).toBe('hls');
  await manager.dispose();
});
test('disabling aborts a pending request and late results cannot reappear after reactivation', async () => {
  const service = provider();
  let resolve:
    | ((value: {items: (typeof media)[]; nextCursor: null}) => void)
    | undefined;
  let requestSignal: AbortSignal | undefined;
  service.getCatalogPage = (context) => {
    requestSignal = context.signal;
    return new Promise((done) => {
      resolve = done;
    });
  };
  const manager = new RemoteProviderManager();
  manager.register(service);
  await manager.setEnabled(service.manifest.id, true);
  const pending = manager.catalog(
    service.manifest.id,
    new AbortController().signal,
  );
  const rejected = pending.then(
    () => null,
    (error: unknown) => error,
  );
  await Promise.resolve();
  await manager.setEnabled(service.manifest.id, false);
  expect(await rejected).toEqual(
    expect.objectContaining({message: expect.stringContaining('aborted')}),
  );
  expect(requestSignal?.aborted).toBe(true);
  await manager.setEnabled(service.manifest.id, true);
  resolve?.({items: [media], nextCursor: null});
  await manager.dispose();
});
test('cooperative HTTP rejects undeclared destinations, credentials and redirects', async () => {
  const transport = jest.fn(
    async () =>
      ({
        ok: true,
        status: 200,
        url: 'https://example.com/a',
        text: async () => 'ok',
      } as Response),
  );
  const http = providerHttp(['example.com'], transport);
  const signal = new AbortController().signal;
  await expect(
    http.getText('https://other.example/a', signal),
  ).rejects.toThrow();
  await expect(
    http.getText('https://user:pass@example.com/a', signal),
  ).rejects.toThrow();
  expect(transport).not.toHaveBeenCalled();
  await expect(http.getText('https://example.com/a', signal)).resolves.toBe(
    'ok',
  );
  transport.mockResolvedValueOnce({ok: false, status: 302} as Response);
  await expect(http.getText('https://example.com/a', signal)).rejects.toThrow(
    'redirect',
  );
});
test('timeouts reject even providers ignoring cancellation', async () => {
  const service = provider();
  service.getDetails = async () => new Promise(() => {});
  const manager = new RemoteProviderManager(15);
  manager.register(service);
  await manager.setEnabled(service.manifest.id, true);
  await expect(
    manager.details(
      service.manifest.id,
      new AbortController().signal,
      'example',
    ),
  ).rejects.toThrow('aborted');
  await manager.dispose();
});
