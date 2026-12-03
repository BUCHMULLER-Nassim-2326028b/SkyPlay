import {z} from 'zod';
import {HttpsUrlSchema} from './urls';
import type {CatalogQuery, CatalogFilters} from './catalogQuery';
import type {
  RemoteCatalogPage,
  RemoteMedia,
  RemoteEpisodePage,
  RemotePlaybackSource,
  EpisodeSelection,
} from './index';

/** API available to installed code. Calls run synchronously on the add-on worker. */
export interface AddonHost {
  http: {get(url: string, options?: {referer?: string}): string};
  url(
    value: string,
    base?: string,
  ): {
    href: string;
    hostname: string;
    protocol: string;
    pathname: string;
    username: string;
    password: string;
    port: string;
  };
}
export interface AddonEntrypoint {
  catalog(args: {cursor?: string; query?: CatalogQuery}): RemoteCatalogPage;
  filters?(): CatalogFilters;
  search(args: {query: string; cursor?: string}): RemoteCatalogPage;
  details(args: {mediaId: string}): RemoteMedia;
  episodes(args: {mediaId: string; cursor?: string; selection?: EpisodeSelection}): RemoteEpisodePage;
  sources(args: {mediaId: string; episodeId?: string}): RemotePlaybackSource[];
}

export const AddonManifestSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9]*(\.[a-z][a-z0-9-]*){2,}$/),
  apiVersion: z.literal(1),
  name: z.string().min(1).max(80),
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  license: z.string().min(1).max(100),
  category: z.enum(['video', 'live-tv', 'metadata', 'tools']).default('video'),
  catalogQuery: z.boolean().optional(),
  globalGenres: z.array(z.string().min(1).max(50)).max(12).optional(),
  scopedGenres: z.boolean().optional(),
  episodeSelection: z.boolean().optional(),
  domains: z
    .array(
      z.string().regex(/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/),
    )
    .max(30),
  dependencies: z.array(z.never()).optional(),
  enabled: z.boolean().optional(),
});
export type InstalledAddon = z.infer<typeof AddonManifestSchema>;
export const RepositorySchema = z
  .object({
    formatVersion: z.literal(1),
    addons: z
      .array(
        z
          .object({
            id: AddonManifestSchema.shape.id,
            name: AddonManifestSchema.shape.name,
            version: AddonManifestSchema.shape.version,
            category: AddonManifestSchema.shape.category,
            url: HttpsUrlSchema,
            sha256: z.string().regex(/^[a-fA-F0-9]{64}$/),
          })
          .strict(),
      )
      .max(200),
  })
  .strict();
