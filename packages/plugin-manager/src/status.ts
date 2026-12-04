import {SystemMessageEventSchema} from '@skyplay/plugin-sdk';
import type {SystemMessageEvent} from '@skyplay/plugin-sdk';

/** Coalesced host messages; progress cannot hide a new error every second. */
export class SystemMessageQueue {
  private messages = new Map<string, SystemMessageEvent>();
  push(raw: unknown) {
    const message = SystemMessageEventSchema.parse(raw);
    if ((this.messages.get(message.id)?.time ?? -Infinity) > message.time) return;
    this.messages.delete(message.id); this.messages.set(message.id, message);
    if (this.messages.size > 16) this.messages.delete(this.messages.keys().next().value!);
  }
  current(now = Date.now()) {
    const priority = {error: 3, success: 2, info: 1, progress: 0};
    for (const [id, message] of this.messages) if (now - message.time >= (message.level === 'progress' ? 3600000 : 8000)) this.messages.delete(id);
    return [...this.messages.values()].sort((a, b) => priority[b.level] - priority[a.level] || b.time - a.time)[0] ?? null;
  }
}
