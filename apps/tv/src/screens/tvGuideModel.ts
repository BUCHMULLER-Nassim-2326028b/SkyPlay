import type {Channel, TVProgram} from '@skyplay/plugin-sdk';

export const TV_MINUTE = 60000;
export const TV_WINDOW = 180 * TV_MINUTE;
export const tvClock = (time: number) => new Date(time).toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit'});

/** Compatibility for providers exposing only the current programme. */
export function channelPrograms(channel: Channel, now: number): TVProgram[] {
  if (channel.programs) return channel.programs;
  const start = new Date(now); const end = new Date(now);
  const [sh, sm] = channel.start.split(':').map(Number);
  const [eh, em] = channel.end.split(':').map(Number);
  start.setHours(sh!, sm!, 0, 0); end.setHours(eh!, em!, 0, 0);
  if (end.getTime() <= start.getTime()) end.setDate(end.getDate() + 1);
  return [{id: `${channel.id}-current`, title: channel.current, startsAt: start.getTime(), endsAt: end.getTime()}];
}
export function initialGuideTime(channels: Channel[], now: number) {
  const anchor = channels.some(channel => channel.programs !== undefined) ? now : channels[0] ? channelPrograms(channels[0], now)[0]?.startsAt ?? now : now;
  return Math.floor(anchor / (30 * TV_MINUTE)) * 30 * TV_MINUTE;
}
export function guideCells(programs: TVProgram[], start: number, duration = TV_WINDOW) {
  const end = start + duration;
  return programs.filter(program => program.endsAt > start && program.startsAt < end).map(program => ({
    program, offset: (Math.max(start, program.startsAt) - start) / duration,
    span: (Math.min(end, program.endsAt) - Math.max(start, program.startsAt)) / duration,
  }));
}
