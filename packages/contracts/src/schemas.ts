import { z } from 'zod';
import { isSafeSlug, normalizeSlug } from './slug.js';

export const localeSchema = z.enum(['ar', 'en']);
export type Locale = z.infer<typeof localeSchema>;

export const moneySchema = z
  .string()
  .regex(/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/)
  .refine((value) => Number(value) >= 0, 'negative');

const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(160)
  .transform((value) => normalizeSlug(value))
  .refine((value) => isSafeSlug(value), 'invalid_slug');

const richText = z.string().trim().max(50000);
const shortText = z.string().trim().min(1).max(200);
const summaryText = z.string().trim().max(500);
const seoTitle = z.string().trim().max(70);
const seoDescription = z.string().trim().max(200);
const internalPath = z
  .string()
  .trim()
  .max(300)
  .refine((value) => value.startsWith('/') && !value.startsWith('//') && !value.includes('://'), 'path');

export const specRowSchema = z.strictObject({
  label: z.string().trim().min(1).max(80),
  value: z.string().trim().min(1).max(200),
});

const translationBase = {
  locale: localeSchema,
  slug: slugSchema,
  seoTitle: seoTitle.optional(),
  seoDescription: seoDescription.optional(),
};

export const pageTranslationSchema = z.strictObject({
  ...translationBase,
  title: shortText,
  body: richText,
});

export const categoryTranslationSchema = z.strictObject({
  ...translationBase,
  name: shortText,
  description: summaryText.optional(),
});

export const productTranslationSchema = z.strictObject({
  ...translationBase,
  name: shortText,
  summary: summaryText.optional(),
  description: richText,
  specs: z.array(specRowSchema).max(30).optional(),
});

export const serviceTranslationSchema = z.strictObject({
  ...translationBase,
  name: shortText,
  summary: summaryText.optional(),
  body: richText,
});

export const projectTranslationSchema = z.strictObject({
  ...translationBase,
  title: shortText,
  summary: summaryText.optional(),
  body: richText,
});

export const albumTranslationSchema = z.strictObject({
  ...translationBase,
  title: shortText,
  description: summaryText.optional(),
});

const heroSlideSchema = z.strictObject({
  eyebrow: z.string().trim().max(80).optional(),
  title: shortText,
  subtitle: z.string().trim().max(240).optional(),
  ctaLabel: z.string().trim().max(80).optional(),
  ctaHref: internalPath.optional(),
  mediaId: z.uuid().optional(),
  imageUrl: internalPath.optional(),
  imageAlt: z.string().trim().max(200).optional(),
  logoUrl: internalPath.optional(),
  logoAlt: z.string().trim().max(80).optional(),
});

const heroBrandSchema = z.strictObject({
  name: z.string().trim().min(1).max(40),
  imageUrl: internalPath,
});

const heroTileSchema = z.strictObject({
  title: shortText,
  href: internalPath,
  imageUrl: internalPath,
});

export const homeContentSchema = z.strictObject({
  eyebrow: z.string().trim().max(120).optional(),
  title: shortText,
  body: z.string().trim().max(5000).optional(),
  primaryCtaLabel: z.string().trim().max(80).optional(),
  primaryCtaHref: internalPath.optional(),
  secondaryCtaLabel: z.string().trim().max(80).optional(),
  secondaryCtaHref: internalPath.optional(),
  mediaId: z.uuid().nullable().optional(),
  brands: z.array(z.string().trim().min(1).max(40)).max(24).optional(),
  brandLogos: z.array(heroBrandSchema).max(24).optional(),
  tiles: z.array(heroTileSchema).max(12).optional(),
  slides: z.array(heroSlideSchema).max(8).optional(),
  limit: z.number().int().min(1).max(100).optional(),
  productIds: z.array(z.uuid()).max(100).optional(),
  serviceIds: z.array(z.uuid()).max(100).optional(),
  projectIds: z.array(z.uuid()).max(100).optional(),
  albumIds: z.array(z.uuid()).max(100).optional(),
});

export const homeTranslationSchema = z.strictObject({
  locale: localeSchema,
  content: homeContentSchema,
});

const revision = z.number().int().min(1);

export const createPageSchema = z.strictObject({
  key: z.string().trim().min(1).max(80).regex(/^[a-z0-9-]+$/),
  translations: z.array(pageTranslationSchema).min(1).max(2),
});

export const updatePageSchema = createPageSchema.omit({ key: true }).extend({ revision });

export const createCategorySchema = z.strictObject({
  parentId: z.uuid().nullable().optional(),
  sortOrder: z.number().int().min(0).max(100000).default(0),
  translations: z.array(categoryTranslationSchema).min(1).max(2),
});
export const updateCategorySchema = createCategorySchema.extend({ revision });

export const createProductSchema = z.strictObject({
  categoryId: z.uuid().nullable().optional(),
  price: moneySchema.nullable().optional(),
  currency: z.string().regex(/^[A-Z]{3}$/).default('EGP'),
  showPrice: z.boolean().default(true),
  featured: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(100000).default(0),
  translations: z.array(productTranslationSchema).min(1).max(2),
});
export const updateProductSchema = createProductSchema.extend({ revision });

export const productPriceVisibilitySchema = z.strictObject({
  showPrice: z.boolean(),
});

export const createServiceSchema = z.strictObject({
  featured: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(100000).default(0),
  translations: z.array(serviceTranslationSchema).min(1).max(2),
});
export const updateServiceSchema = createServiceSchema.extend({ revision });

export const projectKindSchema = z.enum(['PROJECT', 'PREVIOUS_WORK']);

export const createProjectSchema = z.strictObject({
  kind: projectKindSchema,
  featured: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(100000).default(0),
  year: z.number().int().min(1900).max(2100).nullable().optional(),
  location: z.string().trim().max(160).nullable().optional(),
  translations: z.array(projectTranslationSchema).min(1).max(2),
});
export const updateProjectSchema = createProjectSchema.extend({ revision });

export const createAlbumSchema = z.strictObject({
  sortOrder: z.number().int().min(0).max(100000).default(0),
  coverMediaId: z.uuid().nullable().optional(),
  translations: z.array(albumTranslationSchema).min(1).max(2),
});
export const updateAlbumSchema = createAlbumSchema.extend({ revision });

export const homeSectionTypeSchema = z.enum([
  'hero',
  'about_preview',
  'featured_products',
  'services',
  'projects',
  'gallery',
]);

export const createHomeSectionSchema = z.strictObject({
  type: homeSectionTypeSchema,
  sortOrder: z.number().int().min(0).max(100000).default(0),
  enabled: z.boolean().default(true),
  translations: z.array(homeTranslationSchema).min(1).max(2),
});
export const updateHomeSectionSchema = createHomeSectionSchema.extend({ revision });

export const publishSchema = z.strictObject({
  locale: localeSchema,
  revision,
});

export const reorderSchema = z.strictObject({
  ids: z.array(z.uuid()).min(1).max(500),
});

export const navItemSchema = z.strictObject({
  parentId: z.uuid().nullable(),
  href: internalPath,
  sortOrder: z.number().int().min(0).max(1000),
  enabled: z.boolean(),
  labelAr: z.string().trim().min(1).max(80),
  labelEn: z.string().trim().min(1).max(80),
});

export const listQuerySchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  locale: localeSchema.optional(),
  q: z.string().trim().max(100).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  kind: projectKindSchema.optional(),
  category: z.string().trim().max(160).optional(),
  featured: z.enum(['true', 'false']).optional(),
  sort: z.enum(['sortOrder', 'price_asc', 'price_desc', 'newest']).default('sortOrder'),
});

export const loginSchema = z.strictObject({
  email: z.email().max(200),
  password: z.string().min(12).max(200),
  totp: z.string().min(6).max(80).optional(),
});

export const passwordSchema = z.strictObject({
  password: z.string().min(12).max(200),
});

export const forgotPasswordSchema = z.strictObject({
  email: z.email().max(200),
});

export const resetPasswordSchema = z.strictObject({
  token: z.string().min(20).max(500),
  password: z.string().min(12).max(200),
});

export const createUserSchema = z.strictObject({
  email: z.email().max(200),
  displayName: z.string().trim().min(1).max(120),
  password: z.string().min(12).max(200),
  roleKeys: z.array(z.enum(['owner', 'admin', 'editor', 'support'])).min(1).max(4),
});

export const updateUserSchema = z.strictObject({
  displayName: z.string().trim().min(1).max(120).optional(),
  status: z.enum(['ACTIVE', 'DISABLED']).optional(),
  roleKeys: z.array(z.enum(['owner', 'admin', 'editor', 'support'])).min(1).max(4).optional(),
  revision: revision,
});

export const availabilitySchema = z.strictObject({
  availabilityPreference: z.enum(['AVAILABLE', 'AWAY', 'OFFLINE']),
});

export const contactSchema = z.strictObject({
  name: z.string().trim().min(1).max(120),
  contactMethod: z.string().trim().min(3).max(200),
  subject: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(5000),
  locale: localeSchema,
  companyWebsite: z.string().max(0).optional(),
  turnstileToken: z.string().max(2000).optional(),
});

export const contactStatusSchema = z.strictObject({
  status: z.enum(['NEW', 'READ', 'ARCHIVED']),
});

export const channelSchema = z.strictObject({
  kind: z.enum(['phone', 'email', 'whatsapp', 'address']),
  value: z.string().trim().min(1).max(300),
  enabled: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).default(0),
});

export const socialSchema = z.strictObject({
  network: z.string().trim().min(1).max(40),
  url: z.url().max(500),
  enabled: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).default(0),
});

export const businessHourSchema = z.strictObject({
  weekday: z.number().int().min(1).max(7),
  startMinute: z.number().int().min(0).max(1440).nullable().optional(),
  endMinute: z.number().int().min(0).max(1440).nullable().optional(),
  closed: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(100).default(0),
});

export const settingsTranslationSchema = z.strictObject({
  locale: localeSchema,
  companyName: z.string().trim().min(1).max(160),
  greeting: z.string().trim().max(1000).optional(),
  offlineMessage: z.string().trim().max(1000).optional(),
  footerNote: z.string().trim().max(500).optional(),
});

export const updateSettingsSchema = z.strictObject({
  revision,
  defaultCurrency: z.string().regex(/^[A-Z]{3}$/),
  timezone: z.string().trim().min(1).max(80),
  leaveMessageEnabled: z.boolean(),
  presencePolicy: z.enum(['CONNECTION_ONLY', 'BUSINESS_HOURS']),
  logoMediaId: z.uuid().nullable().optional(),
  mapUrl: z.url().max(500).nullable().optional(),
  translations: z.array(settingsTranslationSchema).min(1).max(2),
  channels: z.array(channelSchema).max(20),
  socialLinks: z.array(socialSchema).max(20),
  hours: z.array(businessHourSchema).max(30),
});

export const seoRedirectSchema = z.strictObject({
  locale: localeSchema,
  oldPath: internalPath,
  newPath: internalPath,
  statusCode: z.union([z.literal(301), z.literal(302)]).default(301),
});

export const mediaTextSchema = z.strictObject({
  locale: localeSchema,
  alt: z.string().trim().max(200),
  caption: z.string().trim().max(300).optional(),
});

export const attachMediaSchema = z.strictObject({
  mediaId: z.uuid(),
  isPrimary: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});

export const chatStartSchema = z.strictObject({
  locale: localeSchema,
  sourceUrl: z.string().trim().max(500).optional(),
  productId: z.uuid().optional(),
});

export const chatMessageSchema = z.strictObject({
  body: z.string().trim().min(1).max(4000),
  clientMessageId: z.string().trim().min(8).max(80),
});

export const conversationPatchSchema = z.strictObject({
  state: z.enum(['OPEN', 'CLOSED']).optional(),
  assignedUserId: z.uuid().nullable().optional(),
});

export const quickReplySchema = z.strictObject({
  enabled: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).default(0),
  translations: z
    .array(
      z.strictObject({
        locale: localeSchema,
        label: z.string().trim().min(1).max(80),
        body: z.string().trim().min(1).max(2000),
      }),
    )
    .min(1)
    .max(2),
});

export const mfaCodeSchema = z.strictObject({
  code: z.string().regex(/^\d{6}$/),
});
