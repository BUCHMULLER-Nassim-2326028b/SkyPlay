import type {
  CatalogItem,
  CatalogQuery,
  InstalledAddon,
  RemoteCatalogPage,
} from '@skyplay/plugin-sdk';
import { addonMedia } from './catalog';

type Source = Pick<InstalledAddon, 'id' | 'catalogQuery' | 'scopedGenres' | 'globalGenres' | 'catalogueSnapshot'> & {serviceScoped?: boolean};
type FetchPage = (
  source: Source,
  cursor: string | undefined,
  query: CatalogQuery,
  isCurrent: () => boolean,
  signal?: AbortSignal,
) => Promise<RemoteCatalogPage>;
export type PageState = {
  items: CatalogItem[];
  loading: boolean;
  loaded: boolean;
  pending: boolean;
  hasMore: boolean;
  failed: string[];
};

/** Preserve each provider's ordering without pretending their dates/scores are comparable. */
export function interleave(pages: readonly CatalogItem[][]): CatalogItem[] {
  const result = new Map<string, CatalogItem>();
  const length = Math.max(0, ...pages.map(page => page.length));
  for (let row = 0; row < length; row++)
    for (const page of pages) {
      const item = page[row];
      if (item) result.set(item.key, item);
    }
  return [...result.values()];
}
export class CatalogSession {
  private listeners = new Set<() => void>();
  private pages = new Map<string, CatalogItem[]>();
  private cursors = new Map<string, string | undefined>();
  private awaiting = new Set<string>();
  private finished = new Set<string>();
  private seen = new Map<string, Set<string>>();
  private running?: Promise<void>;
  private valid = true;
  private controller?: AbortController;
  private observed = false;
  private state: PageState = {
    items: [],
    loading: false,
    loaded: false,
    pending: false,
    hasMore: true,
    failed: [],
  };
  constructor(
    private sources: Source[],
    private query: CatalogQuery,
    private fetch: FetchPage,
    initialItems: CatalogItem[] = [],
  ) {
    this.state = {...this.state, items: initialItems};
    if (!sources.length) this.state = { ...this.state, hasMore: false, loaded: true };
  }
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.observed = true;
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
      if (!this.listeners.size) this.controller?.abort();
    };
  };
  private publish(change: Partial<PageState>) {
    if (!this.valid) return;
    this.state = { ...this.state, ...change };
    this.listeners.forEach(listener => listener());
  }
  invalidate() {
    this.valid = false;
    this.controller?.abort();
  }
  loadMore = (): Promise<void> => {
    if (this.running) return this.running;
    if (!this.valid || !this.state.hasMore) return Promise.resolve();
    this.publish({ loading: true, failed: [] });
    this.controller = new AbortController();
    this.running = this.load().finally(() => {
      this.running = undefined;
      this.publish({ loading: false });
    });
    return this.running;
  };
  private async load() {
    const failed: string[] = [];
    // At most ONE page per source per user request, never drain a cursor recursively.
    // Read local generations before waiting on a legacy provider's HTTP response.
    const executionOrder = [...this.sources].sort((a, b) => Number(!!b.catalogueSnapshot) - Number(!!a.catalogueSnapshot));
    for (const source of executionOrder) {
      if (!this.valid || (this.observed && !this.listeners.size)) return;
      if (this.finished.has(source.id) || this.awaiting.has(source.id)) continue;
      const cursor = this.cursors.get(source.id);
      try {
        const page = await this.fetch(source, cursor, this.query, () => this.valid && (!this.observed || this.listeners.size > 0), this.controller?.signal);
        if (!this.valid) return;
        if (page.pending) {this.awaiting.add(source.id); this.publish({pending: true}); continue;}
        this.awaiting.delete(source.id);
        const existing = this.pages.get(source.id) ?? [];
        this.pages.set(source.id, [
          ...new Map(
            [
              ...existing,
              ...page.items.map(item => addonMedia(source.id, item)),
            ].map(item => [item.key, item]),
          ).values(),
        ]);
        const seen = this.seen.get(source.id) ?? new Set<string>();
        if (!page.nextCursor || seen.has(page.nextCursor))
          this.finished.add(source.id);
        else {
          seen.add(page.nextCursor);
          this.seen.set(source.id, seen);
          this.cursors.set(source.id, page.nextCursor);
        }
        this.publish({
          items: interleave(
            this.sources.map(item => this.pages.get(item.id) ?? []),
          ),
          hasMore: this.sources.some(provider => !this.finished.has(provider.id) && !this.awaiting.has(provider.id)),
        });
      } catch {
        this.awaiting.delete(source.id);
        failed.push(source.id);
      }
    }
    this.publish({ failed, loaded: true, pending: this.awaiting.size > 0, hasMore: this.sources.some(provider => !this.finished.has(provider.id) && !this.awaiting.has(provider.id)) });
  }
}
