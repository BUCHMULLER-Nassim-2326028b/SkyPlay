import {HttpsUrlSchema} from '@skyplay/plugin-sdk';
// GPL-3.0-only. Adapted from TMCooper/AnimeSamaApi src/utils/resolvers.py.
// Static extraction and bounded text decoding only; no remote code execution.
import type {ProviderHttp} from '@skyplay/plugin-sdk';

export const PLAYER_DOMAINS = [
  'ansembed.net',
  'ansembed.com',
  'movembed.com',
  'vidmoly.net',
  'vidmoly.to',
  'vidmoly.me',
  'smoothpre.com',
  'vidhide.com',
  'vidhidepro.com',
  'streamwish.com',
  'streamwish.to',
  'sendvid.com',
  'embed4me.com',
  'lpayer.embed4me.com',
  'player.embed4me.com',
  'derricknationtop.com',
];
const unescapeLiteral = (value: string) => value.replace(/\\([\\/'"])/g, '$1');
const alphabet =
  '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
function encode(number: number, radix: number): string {
  return number < radix
    ? alphabet[number]!
    : encode(Math.floor(number / radix), radix) + alphabet[number % radix]!;
}
/** P.A.C.K. token substitution, never script evaluation. Bounded before expansion. */
export function unpackPlayer(html: string): string {
  const packed =
    /\}\(\s*'((?:\\.|[^'\\])*)'\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*'((?:\\.|[^'\\])*)'\.split\('\|'\)/.exec(
      html,
    );
  if (!packed) return html;
  const radix = Number(packed[2]);
  const count = Number(packed[3]);
  if (
    radix < 2 ||
    radix > 62 ||
    count > 5000 ||
    packed[1]!.length > 200000 ||
    packed[4]!.length > 200000
  )
    throw new Error('Unsupported packed player');
  const dictionary = unescapeLiteral(packed[4]!).split('|');
  const aliases = new Map<string, string>();
  for (let i = 0; i < count; i++)
    if (dictionary[i]) aliases.set(encode(i, radix), dictionary[i]!);
  let length = 0;
  const decoded = unescapeLiteral(packed[1]!).replace(
    /\b[a-zA-Z0-9]+\b/g,
    (token) => {
      const replacement = aliases.get(token) ?? token;
      length += replacement.length;
      if (length > 800000) throw new Error('Player expansion too large');
      return replacement;
    },
  );
  if (decoded.length > 1000000) throw new Error('Player expansion too large');
  return decoded;
}
function streamValue(content: string) {
  return (
    /\bfile\s*:\s*["']([^"']+\.m3u8[^"']*)["']/i.exec(content)?.[1] ??
    /["']hls[234]["']\s*:\s*["']([^"']+)["']/i.exec(content)?.[1] ??
    /<source\b[^>]*\bsrc=["']([^"']+)["']/i.exec(content)?.[1] ??
    /<meta\b[^>]*property=["']og:video(?::url)?["'][^>]*content=["']([^"']+)["']/i.exec(
      content,
    )?.[1]
  );
}
export function extractStream(html: string, base: string) {
  // Packed advertising can coexist with a plain player. Do not discard the player.
  const value = streamValue(html) ?? streamValue(unpackPlayer(html));
  if (!value) return null;
  const parsed = HttpsUrlSchema.safeParse(
    new URL(unescapeLiteral(value).replace(/&amp;/g, '&'), base).href,
  );
  if (!parsed.success) return null;
  const pathname = new URL(parsed.data).pathname;
  const format = /\.m3u8$/i.test(pathname)
    ? ('hls' as const)
    : /\.mp4$/i.test(pathname)
    ? ('mp4' as const)
    : null;
  return format ? {url: parsed.data, format, referer: base} : null;
}
export async function resolvePlayer(
  value: string,
  http: ProviderHttp,
  signal: AbortSignal,
  referer: string,
) {
  const parsed = HttpsUrlSchema.parse(value);
  const url = new URL(parsed);
  if (/\.(m3u8|mp4)$/i.test(url.pathname))
    return {
      url: parsed,
      format: /\.m3u8$/i.test(url.pathname)
        ? ('hls' as const)
        : ('mp4' as const),
      referer,
    };
  if (!PLAYER_DOMAINS.includes(url.hostname)) return null;
  let current = parsed;
  // Only literal, allowlisted redirects. No arbitrary JavaScript is executed.
  for (let step = 0; step < 2; step++) {
    const playerReferer = /smoothpre|vidhide|streamwish|sendvid/.test(new URL(current).hostname) ? 'https://' + new URL(current).hostname + '/' : current;
    const html = await http.getText(current, signal, {referer: playerReferer});
    const stream = extractStream(html, current);
    if (stream) return stream;
    const redirect = /window\.location\.replace\(\s*["']([^"']+)["']\s*\)/.exec(
      html,
    )?.[1];
    if (!redirect) return null;
    const next = new URL(HttpsUrlSchema.parse(new URL(redirect, current).href));
    if (!PLAYER_DOMAINS.includes(next.hostname)) return null;
    current = next.href;
  }
  return null;
}
