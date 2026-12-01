export type FocusIntent = {
  group: string;
  zone: 'bar' | 'content';
  id?: string;
};

/** Incidental native fallback must not replace an in-flight navigation intent. */
export function acceptsFocus(
  intent: FocusIntent | null,
  group: string,
  id: string,
  zone: 'bar' | 'content' | 'tool',
) {
  if (!intent) {
    return true;
  }
  return (
    intent.group === group &&
    intent.zone === zone &&
    (zone === 'bar' || intent.id === id)
  );
}
