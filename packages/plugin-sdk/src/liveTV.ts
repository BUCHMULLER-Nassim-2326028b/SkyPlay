import {z} from 'zod';
import {HttpsUrlSchema} from './urls';
export const TVUrlSchema = z
  .string()
  .url()
  .max(2048)
  .refine((value) => {
    try {
      const url = new URL(value);
      return (
        ['http:', 'https:'].includes(url.protocol) &&
        !url.username &&
        !url.password
      );
    } catch {
      return false;
    }
  });
const profileBase = {
  id: z.string().regex(/^[a-zA-Z0-9_-]{1,60}$/),
  name: z.string().min(1).max(80),
  country: z.string().regex(/^[A-Z]{2}$/),
  url: TVUrlSchema,
  epgUrl: TVUrlSchema.optional(),
};
export const IPTVSourceSchema = z.discriminatedUnion('type', [
  z.object({...profileBase, type: z.literal('m3u')}).strict(),
  z
    .object({
      ...profileBase,
      type: z.literal('xtream'),
      username: z.string().min(1).max(200),
      password: z.string().min(1).max(200),
    })
    .strict(),
]);
export type IPTVSource = z.infer<typeof IPTVSourceSchema>;
export const TVProgramSchema = z
  .object({
    id: z.string().min(1).max(150),
    title: z.string().min(1).max(150),
    startsAt: z.number().int().nonnegative(),
    endsAt: z.number().int().nonnegative(),
    description: z.string().max(1500).optional(),
    category: z.string().max(80).optional(),
    imageUrl: HttpsUrlSchema.optional(),
  })
  .strict()
  .refine(
    (program) => program.endsAt > program.startsAt,
    'Invalid programme interval',
  );
export type TVProgram = z.infer<typeof TVProgramSchema>;

export const TVCountrySchema = z
  .object({
    code: z.string().regex(/^[A-Z]{2}$/),
    name: z.string().min(1).max(100),
  })
  .strict();
export const TVStreamSchema = z
  .object({
    url: TVUrlSchema,
    format: z.enum(['hls', 'mpegts']),
    referer: TVUrlSchema.optional(),
    userAgent: z.string().max(512).optional(),
  })
  .strict();
export const TVChannelSchema = z
  .object({
    id: z.string().min(1).max(150),
    sourceId: z
      .string()
      .regex(/^[a-zA-Z0-9_-]{1,60}$/)
      .optional(),
    name: z.string().min(1).max(150),
    country: z.string().regex(/^[A-Z]{2}$/),
    groups: z.array(z.string().min(1).max(80)).max(12),
    logo: HttpsUrlSchema.optional(),
    streams: z.array(TVStreamSchema).min(1).max(5),
  })
  .strict();
export const TVChannelPageSchema = z
  .object({
    items: z.array(TVChannelSchema).max(40),
    groups: z.array(z.string().min(1).max(80)).max(500),
    nextCursor: z.string().min(1).max(512).nullable(),
    total: z.number().int().nonnegative().max(20000),
  })
  .strict()
  .refine(
    (page) =>
      new Set(page.items.map((item) => item.id)).size === page.items.length,
    'Duplicate channel IDs',
  );
export const TVGuideSchema = z
  .object({
    channels: z
      .array(
        z
          .object({
            id: z.string().min(1).max(150),
            programs: z
              .array(TVProgramSchema)
              .max(288)
              .refine(
                (programs) =>
                  new Set(programs.map((program) => program.id)).size ===
                    programs.length &&
                  programs.every(
                    (program, index) =>
                      !index || programs[index - 1]!.endsAt <= program.startsAt,
                  ),
                'Invalid schedule',
              ),
          })
          .strict(),
      )
      .max(40),
    unavailable: z.boolean(),
  })
  .strict();
export const TVChannelQuerySchema = z
  .object({
    country: z.string().regex(/^[A-Z]{2}$/),
    group: z.string().min(1).max(80).optional(),
    cursor: z.string().min(1).max(512).optional(),
    sourceId: z
      .string()
      .regex(/^[a-zA-Z0-9_-]{1,60}$/)
      .optional(),
  })
  .strict();
export const TVGuideQuerySchema = z
  .object({
    ids: z.array(z.string().min(1).max(150)).min(1).max(8),
    sourceId: z
      .string()
      .regex(/^[a-zA-Z0-9_-]{1,60}$/)
      .optional(),
  })
  .strict();
export type TVCountry = z.infer<typeof TVCountrySchema>;
export type TVChannel = z.infer<typeof TVChannelSchema>;
export type TVChannelPage = z.infer<typeof TVChannelPageSchema>;
export type TVGuide = z.infer<typeof TVGuideSchema>;
export type TVChannelQuery = z.infer<typeof TVChannelQuerySchema>;
/** Installed live-TV providers expose these operations, without VOD methods. */
export interface LiveTVAddonEntrypoint {
  tvCountries(query?: {sourceId?: string}): TVCountry[];
  tvChannels(query: TVChannelQuery): TVChannelPage;
  tvGuide(query: {ids: string[]; sourceId?: string}): TVGuide;
}
