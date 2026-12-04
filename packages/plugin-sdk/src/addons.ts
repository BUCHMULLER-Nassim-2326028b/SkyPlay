import {z} from 'zod';
import {SnapshotCapabilitySchema} from './snapshots';
import type {SystemMessage} from './snapshots';
import {HttpsUrlSchema} from './urls';
import type {CatalogQuery, CatalogFilters} from './catalogQuery';
import type {IPTVSource} from './liveTV';
import type {
  RemoteCatalogPage,
  RemoteMedia,
  RemoteEpisodePage,
  RemotePlaybackSource,
  EpisodeSelection,
} from './index';

/** API available to installed code. Calls run synchronously on the add-on worker. */
export interface AddonHost {
  sources?: {list(): IPTVSource[]};
  status?: {publish(message: SystemMessage): void};
  settings?: {get(id: string): string | boolean | undefined};
  http: {get(url: string, options?: {referer?: string; cacheSeconds?: number}): string};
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

const settingBase = {id: z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/), label: z.string().min(1).max(100), description: z.string().max(400).optional()};
export const AddonSettingSchema = z.discriminatedUnion('type', [
  z.object({...settingBase, type: z.literal('boolean'), default: z.boolean()}).strict(),
  z.object({...settingBase, type: z.literal('select'), default: z.string().max(80), options: z.array(z.object({value: z.string().min(1).max(80), label: z.string().min(1).max(100)}).strict()).min(1).max(20)}).strict(),
  z.object({...settingBase, type: z.literal('credential')}).strict(),
]);
export const AddonSettingsSchema = z.array(z.object({id: z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/), title: z.string().min(1).max(100), fields: z.array(AddonSettingSchema).max(20)}).strict()).max(8).superRefine((sections, context) => {
  const ids = sections.flatMap(section => section.fields.map(field => field.id));
  if (sections.flatMap(section => section.fields).filter(field => field.type === 'credential').length > 1 || new Set(sections.map(section => section.id)).size !== sections.length) context.addIssue({code: 'custom', message: 'Duplicate section or credential'});
  if (new Set(ids).size !== ids.length) context.addIssue({code: 'custom', message: 'Duplicate setting ID'});
  for (const section of sections) for (const field of section.fields) if (field.type === 'select' && !field.options.some(option => option.value === field.default)) context.addIssue({code: 'custom', message: 'Invalid default'});
});
export type AddonSetting = z.infer<typeof AddonSettingSchema>;
const AddonManifestBaseSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9]*(\.[a-z][a-z0-9-]*){2,}$/),
  apiVersion: z.literal(1),
  name: z.string().min(1).max(80),
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  license: z.string().min(1).max(100),
  category: z.enum(['video', 'live-tv', 'metadata', 'tools']).default('video'),
  iptvSources: z.boolean().optional(),
  settings: AddonSettingsSchema.optional(),
  catalogueSnapshot: SnapshotCapabilitySchema.optional(),
  configurationRevision: z.string().max(64).optional(),
  credentials: z.object({type: z.literal('bearer'), domain: z.string().regex(/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/)}).strict().optional(),
  attribution: z.object({text: z.string().min(1).max(1000), website: HttpsUrlSchema, logo: z.string().regex(/^resources\/[a-zA-Z0-9_-]+\.png$/).optional()}).strict().optional(),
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
export const AddonManifestSchema = AddonManifestBaseSchema.superRefine((manifest, context) => {
  const capability = manifest.catalogueSnapshot;
  if (!capability) return;
  const fields = manifest.settings?.flatMap(section => section.fields) ?? [];
  const refresh = fields.find(field => field.id === capability.refreshSetting);
  if (manifest.category !== 'video' || refresh?.type !== 'select' || refresh.options.some(option => !/^(?:0|[1-9]\d{0,2})$/.test(option.value) || Number(option.value) > 720)) context.addIssue({code: 'custom', message: 'Invalid catalogue refresh setting'});
  if (capability.contentSettings.some(id => id === capability.refreshSetting || !fields.some(field => field.id === id && field.type !== 'credential'))) context.addIssue({code: 'custom', message: 'Invalid catalogue content setting'});
});
export type InstalledAddon = z.infer<typeof AddonManifestSchema>;
export const RepositorySchema = z
  .object({
    formatVersion: z.literal(1),
    addons: z
      .array(
        z
          .object({
            id: AddonManifestBaseSchema.shape.id,
            name: AddonManifestBaseSchema.shape.name,
            version: AddonManifestBaseSchema.shape.version,
            category: AddonManifestBaseSchema.shape.category,
            url: HttpsUrlSchema,
            sha256: z.string().regex(/^[a-fA-F0-9]{64}$/),
          })
          .strict(),
      )
      .max(200),
  })
  .strict();
