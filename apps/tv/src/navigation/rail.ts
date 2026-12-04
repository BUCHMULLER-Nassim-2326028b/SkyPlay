import type { Hub } from '../configuration/strings';

export const HUBS: readonly Hub[] = ['home', 'live', 'explore', 'library'];
export type FocusZone = 'bar' | 'content' | 'tool';
export type HorizontalDirection = 'left' | 'right';
export type MediaFilter = 'all' | 'movies' | 'series';
export type HubPosition = {
  focusId?: string;
  genre: string;
  query: string;
  scrollOffset: number;
  mediaType?: MediaFilter;
  catalogSort?: 'ajout' | 'recent' | 'note' | 'titre';
  serviceCategory?: 'series' | 'movies' | 'top' | 'recent';
  serviceEntries?: Record<string, string>;
  exploreRevision?: number;
};
export type NavigationTarget =
  | 'hub'
  | 'detail'
  | 'extensions'
  | 'guide'
  | 'tv'
  | 'catalog'
  | 'browse'
  | 'collection'
  | 'genres'
  | 'settings';

/** Secondary screens use native-driven floating slides instead of 3D flips. */
export function navigationEffect(_target: NavigationTarget): 'slide' {
  return 'slide';
}

/** Gesture policy only: Android remains responsible for spatial tile navigation. */
export class HubRail {
  private positions = new Map<Hub, HubPosition>();
  private pressed = new Set<HorizontalDirection>();
  focused: { hub: Hub; id: string; zone: FocusZone } = {
    hub: 'home',
    id: '',
    zone: 'content',
  };

  position(hub: Hub): HubPosition {
    let value = this.positions.get(hub);
    if (!value) {
      value = { genre: 'tout', query: '', scrollOffset: 0 };
      this.positions.set(hub, value);
    }
    return value;
  }
  focus(hub: Hub, id: string, zone: FocusZone, remember = true) {
    if (zone !== 'bar') {
      this.pressed.clear();
    }
    this.focused = { hub, id, zone };
    if (zone === 'content' && remember) {
      this.position(hub).focusId = id;
    }
  }
  resetGesture() {
    this.pressed.clear();
  }
  neighbor(hub: Hub, direction: HorizontalDirection): Hub | undefined {
    return HUBS[HUBS.indexOf(hub) + (direction === 'right' ? 1 : -1)];
  }
  key(
    direction: HorizontalDirection,
    action: number | undefined,
    hub: Hub,
  ): Hub | undefined {
    // Tile navigation belongs entirely to the native world. This is only the bar.
    if (this.focused.hub !== hub || this.focused.zone !== 'bar') {
      return;
    }
    if (action === 0) {
      this.pressed.add(direction);
      return this.neighbor(hub, direction);
    }
    if (action === 1) {
      if (this.pressed.delete(direction)) {
        return;
      }
      return this.neighbor(hub, direction);
    }
    if (action === undefined) {
      return this.neighbor(hub, direction);
    }
  }
}
