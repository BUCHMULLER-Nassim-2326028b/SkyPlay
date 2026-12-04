import {HttpsUrlSchema} from './urls';
export {HttpsUrlSchema} from './urls';
import {z} from 'zod';
import type {CatalogQuery, CatalogFilters} from './catalogQuery';

/** v0.1 intentionally accepts only the contract implemented by this slice. */
export const SDK_VERSION = '0.1.0';

/** Network-provider contracts, consumed by RemoteProviderManager. */
export const RemoteMediaSchema = z
  .object({
    id: z.string().min(1).max(120),
    title: z.string().min(1).max(150),
    type: z.enum(['movie', 'series']),
    sourceTypes: z.array(z.string().max(50)).max(12).optional(),
    languages: z.array(z.string().max(35)).max(12).optional(),
    mediaTypes: z.array(z.enum(['movie', 'series'])).min(1).max(2).optional(),
    year: z.number().int().min(1888).max(2200).optional(),
    durationMinutes: z.number().int().positive().optional(),
    genres: z.array(z.string().max(50)).max(12),
    description: z.string().max(3000).optional(),
    posterUrl: HttpsUrlSchema.optional(),
  })
  .strict();
export const RemoteCatalogPageSchema = z
  .object({
    items: z
      .array(RemoteMediaSchema)
      .max(100)
      .refine(
        (items) => new Set(items.map((item) => item.id)).size === items.length,
        'Duplicate media IDs',
      ),
    nextCursor: z.string().min(1).max(512).nullable(),
    pending: z.boolean().optional(),
    generation: z.string().max(80).optional(),
  })
  .strict();
export const SnapshotPageSchema = RemoteCatalogPageSchema.omit({pending: true, generation: true});
export const RemotePlaybackSourceSchema = z
  .object({
    id: z.string().min(1).max(120),
    label: z.string().min(1).max(100),
    url: HttpsUrlSchema,
    format: z.enum(['hls', 'mp4']),
    referer: HttpsUrlSchema.optional(),
    language: z.string().min(2).max(35).optional(),
    quality: z.string().min(1).max(30).optional(),
  })
  .strict();
export type RemoteMedia = z.infer<typeof RemoteMediaSchema>;
export type RemoteCatalogPage = z.infer<typeof RemoteCatalogPageSchema>;
export type RemotePlaybackSource = z.infer<typeof RemotePlaybackSourceSchema>;
export interface RemoteCatalogProvider {
  getCatalogPage(
    context: RequestContext,
    cursor?: string,
    query?: CatalogQuery,
  ): Promise<RemoteCatalogPage>;
  getFilters?(context: RequestContext): Promise<CatalogFilters>;
  search(
    context: RequestContext,
    query: string,
    cursor?: string,
  ): Promise<RemoteCatalogPage>;
}
export const RemoteManifestSchema = z
  .object({
    id: z.string().regex(/^[a-z][a-z0-9]*(\.[a-z][a-z0-9-]*){2,}$/),
    sdkVersion: z.literal('0.2.0'),
    name: z.string().min(1).max(80),
    version: z.string().regex(/^\d+\.\d+\.\d+$/),
    license: z.string().min(1),
    domains: z
      .array(
        z.string().regex(/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/),
      )
      .min(1)
      .max(30),
  })
  .strict();
export const RemoteEpisodeSchema = z
  .object({
    id: z.string().min(1).max(120),
    title: z.string().min(1).max(150),
    season: z.number().int().positive(),
    number: z.number().int().positive(),
    durationMinutes: z.number().int().positive().optional(),
  })
  .strict();
export const RemoteEpisodePageSchema = z
  .object({
    items: z
      .array(RemoteEpisodeSchema)
      .max(100)
      .refine(
        (items) => new Set(items.map((item) => item.id)).size === items.length,
        'Duplicate episode IDs',
      ),
    nextCursor: z.string().min(1).max(512).nullable(),
    seasons: z.array(z.object({id: z.string().min(1).max(90), title: z.string().min(1).max(150)}).strict()).max(150).optional(),
    versions: z.array(z.object({id: z.string().min(1).max(12), label: z.string().min(1).max(30)}).strict()).max(16).optional(),
    selectedSeasonId: z.string().min(1).max(90).optional(),
    selectedVersion: z.string().min(1).max(12).optional(),
    total: z.number().int().nonnegative().optional(),
  })
  .strict();
export const RemoteSourcesSchema = z
  .array(RemotePlaybackSourceSchema)
  .max(20)
  .refine(
    (items) => new Set(items.map((item) => item.id)).size === items.length,
    'Duplicate source IDs',
  );
export type RemoteManifest = z.infer<typeof RemoteManifestSchema>;
export type RemoteEpisodePage = z.infer<typeof RemoteEpisodePageSchema>;
export const EpisodeSelectionSchema = z.object({seasonId: z.string().min(1).max(90).optional(), version: z.string().regex(/^[a-z][a-z0-9]{0,11}$/).optional()}).strict();
export type EpisodeSelection = z.infer<typeof EpisodeSelectionSchema>;
export interface ProviderHttp {
  getText(
    url: string,
    signal: AbortSignal,
    options?: {referer?: string},
  ): Promise<string>;
}
export interface RemoteProvider extends RemoteCatalogProvider {
  readonly manifest: RemoteManifest;
  initialize(
    context: PluginContext & {http: ProviderHttp; signal: AbortSignal},
  ): Promise<void>;
  dispose(): Promise<void>;
  getDetails(context: RequestContext, mediaId: string): Promise<RemoteMedia>;
  getEpisodes(
    context: RequestContext,
    mediaId: string,
    cursor?: string,
    selection?: EpisodeSelection,
  ): Promise<RemoteEpisodePage>;
  resolveSources(
    context: RequestContext,
    mediaId: string,
    episodeId?: string,
  ): Promise<RemotePlaybackSource[]>;
}
export const ManifestSchema = z
  .object({
    manifestVersion: z.literal(1),
    id: z.string().regex(/^[a-z][a-z0-9]*(\.[a-z][a-z0-9-]*){2,}$/),
    name: z.string().min(1).max(80),
    version: z.string().regex(/^\d+\.\d+\.\d+$/),
    sdkVersion: z.literal('0.1.0'),
    description: z.string().max(600),
    author: z.string().min(1).max(100),
    license: z.string().min(1),
    runtime: z.object({type: z.literal('builtin')}).strict(),
    capabilities: z
      .array(z.enum(['catalog', 'details', 'live-tv', 'epg']))
      .min(1),
    permissions: z
      .object({network: z.literal(false), localNetwork: z.literal(false)})
      .strict(),
  })
  .strict();
export type PluginManifest = z.infer<typeof ManifestSchema>;

/** Compatibility with saved legacy entries; no shipping VOD provider emits these. */
const LegacySourceSchema = z.object({
  id: z.string().min(1).max(120),
  label: z.string().max(100),
  quality: z.enum(['HD', 'Full HD', '4K']),
  language: z.enum(['fr', 'en', 'ja']),
  kind: z.literal('mock'),
});

const SourceSchema = z.union([LegacySourceSchema, RemotePlaybackSourceSchema.extend({kind: z.literal('remote')})]);

const EpisodeSchema = z.object({
  id: z.string().min(1).max(120),
  season: z.number().int().positive(),
  number: z.number().int().positive(),
  title: z.string().min(1).max(150),
  durationMinutes: z.number().int().positive().nullable(),
  description: z.string().max(1000).optional(),
  sources: z
    .array(SourceSchema)
    .max(20)
    .refine(
      (sources) =>
        new Set(sources.map((source) => source.id)).size === sources.length,
      'Duplicate source IDs',
    )
    .optional(),
});

/** Provider IDs are scoped by the manager; a canonical ID is not a title match. */
export const MediaSchema = z.object({
  id: z.string().min(1).max(120),
  title: z.string().min(1).max(150),
  type: z.enum(['movie', 'series']),
  mediaTypes: z.array(z.enum(['movie', 'series'])).min(1).max(2).optional(),
  year: z.number().int().min(1888).max(2200).nullable(),
  durationMinutes: z.number().int().positive().nullable(),
  genres: z.array(z.string().max(50)).max(12),
  description: z.string().max(3000),
  artwork: z.union([z.enum(['orbit', 'dunes', 'forest', 'city', 'ocean', 'moon']), z.object({uri: HttpsUrlSchema, fallbackUris: z.array(HttpsUrlSchema).max(3).optional()}).strict()]).nullable(),
  addonId: z.string().optional(),
  sources: z
    .array(SourceSchema)
    .max(20)
    .refine(
      (sources) =>
        new Set(sources.map((source) => source.id)).size === sources.length,
      'Duplicate source IDs',
    ),
  episode: z.string().max(100).optional(),
  episodes: z
    .array(EpisodeSchema)
    .max(200)
    .refine(
      (episodes) =>
        new Set(episodes.map((episode) => episode.id)).size === episodes.length,
      'Duplicate episode IDs',
    )
    .optional(),
});
export type Media = z.infer<typeof MediaSchema>;
export type MediaEpisode = z.infer<typeof EpisodeSchema>;
export type PlaybackSource = z.infer<typeof SourceSchema>;
export type CatalogItem = Media & {
  pluginId: string;
  instanceId: string;
  key: string;
};

export const TVProgramSchema = z.object({
  id: z.string().min(1).max(150),
  title: z.string().min(1).max(150),
  startsAt: z.number().int().nonnegative(),
  endsAt: z.number().int().nonnegative(),
  description: z.string().max(1500).optional(),
  category: z.string().max(80).optional(),
}).strict().refine(program => program.endsAt > program.startsAt, 'Invalid programme interval');
export type TVProgram = z.infer<typeof TVProgramSchema>;

export const ChannelSchema = z.object({
  id: z.string().min(1).max(120),
  name: z.string().max(80),
  number: z.number().int().positive(),
  artwork: z.enum(['orbit', 'dunes', 'forest', 'city', 'ocean', 'moon']),
  current: z.string().max(150),
  next: z.string().max(150),
  start: z.string().regex(/^\d{2}:\d{2}$/),
  end: z.string().regex(/^\d{2}:\d{2}$/),
  programs: z.array(TVProgramSchema).max(288).refine(programs => new Set(programs.map(program => program.id)).size === programs.length && programs.every((program, index) => !index || programs[index - 1]!.endsAt <= program.startsAt), 'Overlapping or duplicate programmes').optional(),
});
export type Channel = z.infer<typeof ChannelSchema> & {
  pluginId: string;
  instanceId: string;
  key: string;
};
export const CatalogSchema = z
  .array(MediaSchema)
  .max(300)
  .refine(
    (items) => new Set(items.map((item) => item.id)).size === items.length,
    'Duplicate media IDs',
  );
export const ChannelsSchema = z
  .array(ChannelSchema)
  .max(300)
  .refine(
    (channels) =>
      new Set(channels.map((channel) => channel.id)).size === channels.length,
    'Duplicate channel IDs',
  );

export interface RequestContext {
  signal: AbortSignal;
  locale: 'fr' | 'en';
}
export interface PluginContext {
  settings?: {get(id: string): string | boolean | undefined};
  instanceId: string;
  locale: 'fr' | 'en';
}
export interface SkyPlayPlugin {
  readonly manifest: PluginManifest;
  initialize(context: PluginContext): Promise<void>;
  dispose(): Promise<void>;
}
export interface CatalogPlugin extends SkyPlayPlugin {
  getCatalog(context: RequestContext): Promise<Media[]>;
}
export interface LiveTVPlugin extends SkyPlayPlugin {
  getChannels(
    context: RequestContext,
  ): Promise<z.infer<typeof ChannelSchema>[]>;
}
export type Plugin = SkyPlayPlugin &
  Partial<Pick<CatalogPlugin, 'getCatalog'>> &
  Partial<Pick<LiveTVPlugin, 'getChannels'>>;

export {AddonManifestSchema, RepositorySchema} from './addons';
export type {InstalledAddon} from './addons';
export type {AddonHost, AddonEntrypoint} from './addons';
export {CatalogQuerySchema, CatalogFiltersSchema} from './catalogQuery';
export type {CatalogQuery, CatalogFilters} from './catalogQuery';

export * from './metadata';

export * from './snapshots';
