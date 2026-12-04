import type { Plugin } from '@skyplay/plugin-sdk';
import { ManifestSchema } from '@skyplay/plugin-sdk';
import { SkyPlayTVPlugin } from '@skyplay/tv-plugin';

// Composition-only registry. Screens receive manifests and an add callback.
export const builtInServices = [SkyPlayTVPlugin].map(Service => {
  const manifest = ManifestSchema.parse(new Service().manifest);
  return { manifest, create: (): Plugin => new Service() };
});

export type BuiltInService = (typeof builtInServices)[number];
