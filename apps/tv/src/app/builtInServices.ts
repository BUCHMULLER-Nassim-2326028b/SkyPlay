import type { Plugin } from '@skyplay/plugin-sdk';
import { ManifestSchema } from '@skyplay/plugin-sdk';
import { MockPlugin } from '@skyplay/mock-plugin';

// Composition-only registry. Screens receive manifests and an add callback.
export const builtInServices = [MockPlugin].map(Service => {
  const manifest = ManifestSchema.parse(new Service().manifest);
  return { manifest, create: (): Plugin => new Service() };
});
