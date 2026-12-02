import {z} from 'zod';

/** v0.1 intentionally accepts only the contract implemented by this slice. */
export const SDK_VERSION = '0.1.0';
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

const SourceSchema = z.object({
  id: z.string().min(1).max(120),
  label: z.string().max(100),
  quality: z.enum(['HD', 'Full HD', '4K']),
  language: z.enum(['fr', 'en', 'ja']),
  kind: z.literal('mock'),
});

const EpisodeSchema = z.object({
  id: z.string().min(1).max(120),
  season: z.number().int().positive(),
  number: z.number().int().positive(),
  title: z.string().min(1).max(150),
  durationMinutes: z.number().int().positive(),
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
  year: z.number().int().min(1888).max(2200),
  durationMinutes: z.number().int().positive(),
  genres: z.array(z.string().max(50)).max(12),
  description: z.string().max(3000),
  artwork: z.enum(['orbit', 'dunes', 'forest', 'city', 'ocean', 'moon']),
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

export const ChannelSchema = z.object({
  id: z.string().min(1).max(120),
  name: z.string().max(80),
  number: z.number().int().positive(),
  artwork: z.enum(['orbit', 'dunes', 'forest', 'city', 'ocean', 'moon']),
  current: z.string().max(150),
  next: z.string().max(150),
  start: z.string().regex(/^\d{2}:\d{2}$/),
  end: z.string().regex(/^\d{2}:\d{2}$/),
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
