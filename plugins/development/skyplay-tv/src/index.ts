import type {LiveTVPlugin, PluginManifest, RequestContext} from '@skyplay/plugin-sdk';

const minute = 60000;
const definitions = [
  {id: 'explore', name: 'Explore', artwork: 'forest' as const, category: 'Découverte', shows: ['Les mondes cachés', 'La vie des océans', 'Horizons sauvages', 'Terres lointaines'], durations: [60, 45, 60, 45]},
  {id: 'cinema', name: 'Cinéma', artwork: 'dunes' as const, category: 'Cinéma', shows: ['Le grand écran', 'Coulisses du cinéma', 'Regards croisés', 'La séance du soir'], durations: [90, 30, 60, 90]},
  {id: 'cosmos', name: 'Cosmos', artwork: 'orbit' as const, category: 'Sciences', shows: ['Aux frontières du réel', 'Notre système solaire', 'Objectif Mars', 'L’univers en images'], durations: [45, 60, 30, 60]},
  {id: 'info', name: 'Info', artwork: 'city' as const, category: 'Actualité', shows: ['Le journal', 'Grand angle', 'Le point international', 'Décryptage'], durations: [30, 30, 60, 30]},
  {id: 'musique', name: 'Musique', artwork: 'ocean' as const, category: 'Musique', shows: ['La sélection', 'En concert', 'Nouveaux talents', 'Sessions acoustiques'], durations: [60, 90, 45, 30]},
  {id: 'jeunesse', name: 'Junior', artwork: 'moon' as const, category: 'Jeunesse', shows: ['Les petits explorateurs', 'Planète animation', 'À toi de jouer', 'Le club des curieux'], durations: [30, 45, 30, 60]},
];

/** Offline TV demonstration only. No VOD capability and no playback streams. */
export class SkyPlayTVPlugin implements LiveTVPlugin {
  readonly manifest: PluginManifest = {
    manifestVersion: 1, id: 'org.skyplay.tv', name: 'SkyPlay TV', version: '0.1.0', sdkVersion: '0.1.0',
    description: 'Chaînes et programmes de démonstration pour le guide TV. Aucun flux de télévision réel.',
    author: 'SkyPlay Contributors', license: 'MIT', runtime: {type: 'builtin'}, capabilities: ['live-tv', 'epg'],
    permissions: {network: false, localNetwork: false},
  };
  private initialized = false;
  constructor(private now: () => number = Date.now) {}
  async initialize() {this.initialized = true;}
  async dispose() {this.initialized = false;}
  async getChannels(context: RequestContext) {
    if (!this.initialized || context.signal.aborted) throw new Error('TV provider unavailable');
    const now = this.now();
    const day = new Date(now); day.setHours(0, 0, 0, 0);
    const clock = (value: number) => new Date(value).toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit'});
    return definitions.map((channel, index) => {
      const programs = [];
      let startsAt = day.getTime() - 3 * 60 * minute;
      let slot = 0;
      while (startsAt < now + 12 * 60 * minute) {
        const endsAt = startsAt + channel.durations[slot % channel.durations.length]! * minute;
        if (endsAt > now - 3 * 60 * minute) programs.push({
          id: `${channel.id}-${startsAt}`, title: channel.shows[slot % channel.shows.length]!, startsAt, endsAt,
          category: channel.category, description: `${channel.category} sur ${channel.name}. Programme de démonstration du guide SkyPlay TV, sans diffusion réelle.`,
        });
        startsAt = endsAt; slot++;
      }
      const currentIndex = programs.findIndex(program => program.startsAt <= now && program.endsAt > now);
      const current = programs[currentIndex]!; const next = programs[currentIndex + 1];
      return {id: channel.id, name: channel.name, number: index + 1, artwork: channel.artwork, current: current.title, next: next?.title ?? '', start: clock(current.startsAt), end: clock(current.endsAt), programs};
    });
  }
}
