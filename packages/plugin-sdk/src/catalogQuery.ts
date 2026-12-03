import {z} from 'zod';

const values = z.array(z.string().min(1).max(100)).max(20);
export const CatalogQuerySchema = z
  .object({
    search: z.string().max(200).optional(),
    mediaType: z.enum(['movie', 'series']).optional(),
    types: values.optional(),
    languages: values.optional(),
    genres: values.optional(),
    statuses: values.optional(),
    sort: z
      .enum([
        'pertinence',
        'titre',
        'ajout',
        'recent',
        'ancien',
        'episodes',
        'chapitres',
        'note',
      ])
      .optional(),
    yearMin: z.number().int().min(1900).max(2099).optional(),
    yearMax: z.number().int().min(1900).max(2099).optional(),
    episodesMin: z.number().int().nonnegative().optional(),
    episodesMax: z.number().int().nonnegative().optional(),
    chaptersMin: z.number().int().nonnegative().optional(),
    chaptersMax: z.number().int().nonnegative().optional(),
    scoreMin: z.number().min(0).max(10).optional(),
  })
  .strict()
  .superRefine((query, context) => {
    for (const [low, high] of [
      [query.yearMin, query.yearMax],
      [query.episodesMin, query.episodesMax],
      [query.chaptersMin, query.chaptersMax],
    ]) {
      if (low !== undefined && high !== undefined && low > high)
        context.addIssue({code: 'custom', message: 'Minimum exceeds maximum'});
    }
  });
export type CatalogQuery = z.infer<typeof CatalogQuerySchema>;
export const CatalogFiltersSchema = z.object({
  types: values,
  languages: values,
  genres: z.array(z.string().min(1).max(100)).max(300),
  statuses: values,
  sorts: z
    .array(z.object({label: z.string().max(100), value: z.string().max(30)}))
    .max(20),
  limits: z.record(
    z.string(),
    z.object({min: z.number().nullable(), max: z.number().nullable()}),
  ),
});
export type CatalogFilters = z.infer<typeof CatalogFiltersSchema>;
