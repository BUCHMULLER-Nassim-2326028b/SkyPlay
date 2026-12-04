import {z} from 'zod';
import type {RemoteCatalogPage} from './index';

export const SnapshotCapabilitySchema = z.object({
  refreshSetting: z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/),
  defaultHours: z.number().int().min(1).max(720).default(24),
  sorts: z.array(z.enum(['ajout', 'titre', 'recent', 'ancien'])).min(1).max(4).default(['ajout', 'titre']),
  allowEmpty: z.boolean().default(false),
  contentSettings: z.array(z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/)).max(20).default([]),
}).strict();
export type SnapshotPage = Pick<RemoteCatalogPage, 'items' | 'nextCursor'>;
/** Host drives one page at a time and publishes only a completed generation. */
export interface SnapshotAddonEntrypoint {
  catalogBuild(args: {cursor?: string}): SnapshotPage;
}
export const SystemMessageSchema = z.object({
  id: z.string().regex(/^[a-zA-Z0-9_.-]{1,60}$/),
  text: z.string().min(1).max(400),
  level: z.enum(['info', 'progress', 'success', 'error']).default('info'),
}).strict();
export type SystemMessage = z.infer<typeof SystemMessageSchema>;
export const SystemMessageEventSchema = SystemMessageSchema.extend({
  id: z.string().min(1).max(200), addonId: z.string().min(1).max(120), time: z.number().finite(),
});
export type SystemMessageEvent = z.infer<typeof SystemMessageEventSchema>;
export const SnapshotStatusSchema = z.object({
  phase: z.enum(['idle', 'building', 'paused', 'ready', 'error']),
  count: z.number().int().nonnegative(),
  generatedAt: z.number().nonnegative(),
  hasActive: z.boolean(),
  pages: z.number().int().nonnegative().default(0),
  stage: z.enum(['queued', 'connecting', 'fetching', 'retrying', 'saving', 'publishing']).optional(),
  errorCode: z.string().regex(/^[A-Z0-9_]{1,60}$/).optional(),
}).strict();
