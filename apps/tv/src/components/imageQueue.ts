/** Bound simultaneous image mounts/decodes on low-memory TVs. */
export class ImageQueue {
  private active = 0;
  private waiting: Array<() => void> = [];
  constructor(private limit = 2) {}
  request(start: (release: () => void) => void): () => void {
    let running = false;
    let cancelled = false;
    const release = () => {
      if (!running) return;
      running = false;
      this.active--;
      this.waiting.shift()?.();
    };
    const run = () => {
      if (cancelled) return;
      running = true;
      this.active++;
      start(release);
    };
    if (this.active < this.limit) run();
    else this.waiting.push(run);
    return () => {
      cancelled = true;
      this.waiting = this.waiting.filter(item => item !== run);
      release();
    };
  }
}
export const artworkQueue = new ImageQueue();
