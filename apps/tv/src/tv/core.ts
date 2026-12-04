import type { InstalledAddon } from '@skyplay/plugin-sdk';
/** Host-owned engine descriptor. Never installed or displayed as an extension. */
export const coreTV: InstalledAddon = {
  id: 'org.skyplay.iptv',
  apiVersion: 1,
  name: 'SkyPlay TV',
  version: '1.0.0',
  license: 'MIT',
  category: 'live-tv',
  iptvSources: true,
  domains: ['iptv-org.github.io', 'broadcastatlas.com'],
  enabled: true,
};
