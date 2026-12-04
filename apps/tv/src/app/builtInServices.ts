import type { Plugin, PluginManifest } from '@skyplay/plugin-sdk';

// Composition-only registry. Screens receive manifests and an add callback.
export type BuiltInService = {manifest: PluginManifest; create: () => Plugin};
export const builtInServices: BuiltInService[] = [];
