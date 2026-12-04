import {z} from 'zod';
import {HttpsUrlSchema} from './urls';

export const MetadataPolicySchema = z.enum(['source', 'fill', 'prefer']);
export const MetadataSettingsSchema = z.object({
  enabled: z.boolean().default(false),
  mode: MetadataPolicySchema.default('fill'),
  titles: z.boolean().default(false),
  artwork: z.boolean().default(true),
  descriptions: z.boolean().default(true),
  genres: z.boolean().default(true),
  services: z.record(z.string().max(120), MetadataPolicySchema).default({}),
  configured: z.boolean().default(false),
  providerId: z.string().max(120).default(''),
}).strict();
export type MetadataSettings = z.infer<typeof MetadataSettingsSchema>;
export type MetadataPolicy = z.infer<typeof MetadataPolicySchema>;
export const MetadataRecordSchema = z.object({
  provider: z.string().min(1).max(80),
  id: z.string().min(1).max(100),
  type: z.enum(['movie', 'series']),
  title: z.string().min(1).max(150),
  originalTitle: z.string().max(150).optional(),
  year: z.number().int().min(1888).max(2200).optional(),
  description: z.string().max(3000).optional(),
  posterUrl: HttpsUrlSchema.optional(),
  genres: z.array(z.string().max(50)).max(12),
}).strict();
export type MetadataRecord = z.infer<typeof MetadataRecordSchema>;
export const MetadataGenresSchema = z.array(z.string().min(1).max(50)).max(100);
export const MetadataIdentitySchema = z.object({id: z.string().min(1).max(120), title: z.string().min(1).max(150), type: z.enum(['movie', 'series']), year: z.number().int().min(1888).max(2200).nullable().optional()}).strict();
export type MetadataIdentity = z.infer<typeof MetadataIdentitySchema>;
export interface MetadataAddonEntrypoint {
  metadata(args: MetadataIdentity): MetadataRecord | null;
  metadataGenres(): string[];
}
/** Enrichment never supplies episodes, availability or playback URLs. */
export interface MetadataProvider {
  readonly id: string;
  match(input: MetadataIdentity, signal: AbortSignal): Promise<MetadataRecord | null>;
  genres(signal: AbortSignal): Promise<string[]>;
}
export interface MetadataCache {
  get(key: string): Promise<unknown>;
  put(key: string, value: unknown, expires: number): Promise<void>;
}
