import { NativeModules } from 'react-native';
import { z } from 'zod';
import {
  RemoteCatalogPageSchema,
  RemoteEpisodePageSchema,
  RemoteSourcesSchema,
  RemotePlaybackSourceSchema,
  RemoteMediaSchema,
  HttpsUrlSchema,
  AddonManifestSchema,
} from '@skyplay/plugin-sdk';

export { AddonManifestSchema, RepositorySchema } from '@skyplay/plugin-sdk';
export type { InstalledAddon } from '@skyplay/plugin-sdk';
type Bridge = {
  list(): Promise<string>;
  pickPackage(): Promise<string | null>;
  installDownload(
    url: string,
    hash: string,
    id: string,
    version: string,
  ): Promise<string>;
  setEnabled(id: string, enabled: boolean): Promise<void>;
  remove(id: string): Promise<void>;
  invoke(id: string, method: string, args: string): Promise<string>;
  play(source: string): Promise<void>;
  cancel?(): void;
};
function native(): Bridge {
  const module = NativeModules.SkyPlayAddons as Bridge | undefined;
  if (!module) throw new Error('ADDON_NATIVE_UNAVAILABLE');
  return module;
}
const listeners = new Set<() => void>();
const changed = () => listeners.forEach(listener => listener());
export const addons = {
  subscribe(listener: () => void) {listeners.add(listener); return () => {listeners.delete(listener);};},
  cancel() {
    const module = NativeModules.SkyPlayAddons as Bridge | undefined;
    module?.cancel?.();
  },
  async list() {
    return z
      .array(AddonManifestSchema)
      .max(200)
      .parse(JSON.parse(await native().list()));
  },
  async importZip() {
    const raw = await native().pickPackage();
    const result = raw ? AddonManifestSchema.parse(JSON.parse(raw)) : null;
    if (result) changed();
    return result;
  },
  async download(url: string, hash: string, id: string, version: string) {
    const result = AddonManifestSchema.parse(
      JSON.parse(
        await native().installDownload(
          HttpsUrlSchema.parse(url),
          hash,
          id,
          version,
        ),
      ),
    );
    changed(); return result;
  },
  async enable(id: string, enabled: boolean) {await native().setEnabled(id, enabled); changed();},
  async remove(id: string) {await native().remove(id); changed();},
  async details(id: string, mediaId: string) {
    const result = RemoteMediaSchema.parse(JSON.parse(await native().invoke(id, 'details', JSON.stringify({mediaId}))));
    if (result.id !== mediaId) throw new Error('ADDON_MEDIA_MISMATCH');
    return result;
  },
  async catalog(id: string, cursor?: string) {
    return RemoteCatalogPageSchema.parse(
      JSON.parse(
        await native().invoke(id, 'catalog', JSON.stringify({ cursor })),
      ),
    );
  },
  async search(id: string, query: string, cursor?: string) {
    return RemoteCatalogPageSchema.parse(
      JSON.parse(
        await native().invoke(id, 'search', JSON.stringify({ query, cursor })),
      ),
    );
  },
  async episodes(id: string, mediaId: string, cursor?: string) {
    return RemoteEpisodePageSchema.parse(
      JSON.parse(
        await native().invoke(
          id,
          'episodes',
          JSON.stringify({ mediaId, cursor }),
        ),
      ),
    );
  },
  async sources(id: string, mediaId: string, episodeId?: string) {
    return RemoteSourcesSchema.parse(
      JSON.parse(
        await native().invoke(
          id,
          'sources',
          JSON.stringify({ mediaId, episodeId }),
        ),
      ),
    );
  },
  async play(source: unknown) {
    return native().play(
      JSON.stringify(RemotePlaybackSourceSchema.parse(source)),
    );
  },
};
