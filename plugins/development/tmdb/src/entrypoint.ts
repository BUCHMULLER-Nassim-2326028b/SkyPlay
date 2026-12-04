import type {AddonHost, MetadataAddonEntrypoint, MetadataIdentity, MetadataRecord} from '@skyplay/plugin-sdk';

const ID = 'org.skyplay.tmdb';
const BASE = 'https://api.themoviedb.org/3';
const normalize = (title: string) => title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9\u00c0-\uffff]+/g, ' ').trim();
const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid TMDB response');
  return value as Record<string, unknown>;
};
const text = (value: unknown, length = 150) => typeof value === 'string' ? value.slice(0, length) : '';
const year = (value: unknown) => typeof value === 'string' && /^\d{4}-/.test(value) ? Number(value.slice(0, 4)) : undefined;

/** Bounded Damerau-Levenshtein, including adjacent swapped letters. */
export function titleSimilarity(source: string, target: string): number {
  const a = normalize(source), b = normalize(target);
  if (a === b) return 1;
  if (Math.min(a.length, b.length) < 6) return 0;
  const markers = (value: string) => value.match(/\b(?:\d+|ii|iii|iv|vi|vii|viii|ix)\b/g)?.join(',') ?? '';
  if (markers(a) !== markers(b)) return 0;
  const limit = Math.max(a.length, b.length) >= 12 ? 2 : 1;
  if (Math.abs(a.length - b.length) > limit) return 0;
  let previous = Array.from({length: b.length + 1}, (_, index) => index);
  let before = previous;
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      let value = Math.min(row[j - 1]! + 1, previous[j]! + 1, previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) value = Math.min(value, before[j - 2]! + 1);
      row.push(value);
    }
    before = previous; previous = row;
  }
  const distance = previous[b.length]!;
  return distance <= limit ? 1 - distance / Math.max(a.length, b.length) : 0;
}

/** Synchronous installed extension: only the public SDK host is available. */
export function createTmdbAddon(host: AddonHost): MetadataAddonEntrypoint {
  const languageSetting = host.settings?.get('language');
  const language = typeof languageSetting === 'string' && ['fr-FR', 'en-US', 'ja-JP'].includes(languageSetting) ? languageSetting : 'fr-FR';
  const imageSetting = host.settings?.get('image_size');
  const imageSize = typeof imageSetting === 'string' && ['w342', 'w500', 'w780'].includes(imageSetting) ? imageSetting : 'w500';
  const request = (path: string) => object(JSON.parse(host.http.get(BASE + path.replace(/language=fr-FR/g, `language=${language}`))) as unknown);
  return {
    metadata(input: MetadataIdentity): MetadataRecord | null {
      if (!input.title || input.title.length > 150 || !['movie', 'series'].includes(input.type)) throw new Error('Invalid metadata identity');
      let response = request(`/search/multi?language=fr-FR&include_adult=false&query=${encodeURIComponent(input.title)}`);
      if (!Array.isArray(response.results) || response.results.length > 100) throw new Error('Invalid TMDB search');
      // One bounded retry when the full misspelled title yields no candidates.
      const words = input.title.trim().split(/\s+/);
      if (!response.results.length && words.length >= 3) {
        response = request(`/search/multi?language=fr-FR&include_adult=false&query=${encodeURIComponent(words.slice(0, -1).join(' '))}`);
        if (!Array.isArray(response.results) || response.results.length > 100) throw new Error('Invalid TMDB search');
      }
      const ranked = (response.results as unknown[]).map(object).filter(candidate => {
        const titles = [candidate.title, candidate.name, candidate.original_title, candidate.original_name];
        const candidateYear = year(candidate.release_date ?? candidate.first_air_date);
        const exactLongTitle = normalize(input.title).length >= 10 && titles.some(title => typeof title === 'string' && normalize(title) === normalize(input.title));
        return ['movie', 'tv'].includes(String(candidate.media_type)) && (candidate.media_type === (input.type === 'movie' ? 'movie' : 'tv') || exactLongTitle) &&
          titles.some(title => typeof title === 'string') &&
          (!input.year || !candidateYear || input.year === candidateYear);
      }).map(candidate => ({candidate, score: Math.max(...[candidate.title, candidate.name, candidate.original_title, candidate.original_name].map(title => typeof title === 'string' ? titleSimilarity(input.title, title) : 0))})).sort((a, b) => b.score - a.score);
      const best = ranked[0], runner = ranked[1];
      if (!best || best.score < 0.9 || (runner && (best.score === 1 ? runner.score === 1 : best.score - runner.score < 0.08))) return null;
      const id = best.candidate.id;
      if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0) throw new Error('Invalid TMDB ID');
      const matchedType = best.candidate.media_type === 'movie' ? 'movie' : 'series';
      const details = request(`/${matchedType === 'movie' ? 'movie' : 'tv'}/${id}?language=fr-FR`);
      if (details.id !== id || !Array.isArray(details.genres)) throw new Error('Invalid TMDB details');
      const path = text(details.poster_path, 200);
      return {
        provider: ID, id: String(id), type: matchedType,
        title: text(details.title ?? details.name) || input.title,
        originalTitle: text(details.original_title ?? details.original_name) || undefined,
        year: year(details.release_date ?? details.first_air_date),
        description: text(details.overview, 3000) || undefined,
        posterUrl: /^\/[a-zA-Z0-9._-]+$/.test(path) ? `https://image.tmdb.org/t/p/${imageSize}${path}` : undefined,
        genres: details.genres.slice(0, 12).map(value => text(object(value).name, 50)).filter(Boolean),
      };
    },
    metadataGenres() {
      const names: string[] = [];
      for (const type of ['movie', 'tv']) {
        const response = request(`/genre/${type}/list?language=fr-FR`);
        if (!Array.isArray(response.genres) || response.genres.length > 100) throw new Error('Invalid TMDB genres');
        response.genres.forEach(value => {const name = text(object(value).name, 50); if (name && !names.includes(name)) names.push(name);});
      }
      return names.sort();
    },
  };
}
