import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import type { Locale } from '@alsakr/contracts';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { sanitizeRichText } from '../../security/sanitize.js';
import { ENTITIES, entityTags, type EntityConfig, type EntityName } from './content.registry.js';
import { jsonSafe } from './json-safe.js';

type Db = PrismaService | Prisma.TransactionClient;
type Row = Record<string, unknown>;

function model(db: Db, name: string) {
  return (db as unknown as Record<string, {
    findUnique: (args: unknown) => Promise<Row | null>;
    findMany: (args: unknown) => Promise<Row[]>;
    count: (args: unknown) => Promise<number>;
    create: (args: unknown) => Promise<Row>;
    update: (args: unknown) => Promise<Row>;
    updateMany: (args: unknown) => Promise<unknown>;
    delete: (args: unknown) => Promise<Row>;
    upsert: (args: unknown) => Promise<Row>;
  }>)[name];
}

@Injectable()
export class ContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(name: EntityName, query: {
    page: number;
    pageSize: number;
    q?: string;
    status?: string;
    kind?: string;
  }) {
    const config = ENTITIES[name];
    const where: Record<string, unknown> = {};
    const translationSome: Record<string, unknown> = {};
    if (query.kind && name === 'project') where.kind = query.kind;
    if (query.q) {
      translationSome.OR = config.searchable.map((field) => ({
        [field]: { contains: query.q, mode: 'insensitive' },
      }));
    }
    if (query.status === 'ARCHIVED') where.archivedAt = { not: null };
    if (query.status && query.status !== 'ARCHIVED') {
      where.archivedAt = null;
      translationSome.status = query.status;
    }
    if (Object.keys(translationSome).length > 0) where.translations = { some: translationSome };
    const skip = (query.page - 1) * query.pageSize;
    const [total, items] = await Promise.all([
      model(this.prisma, config.parent).count({ where }),
      model(this.prisma, config.parent).findMany({
        where,
        skip,
        take: query.pageSize,
        orderBy: config.orderBy,
        include: this.include(config),
      }),
    ]);
    return { items: items.map((item) => jsonSafe(item)), page: query.page, pageSize: query.pageSize, total };
  }

  async get(name: EntityName, id: string) {
    const config = ENTITIES[name];
    const row = await model(this.prisma, config.parent).findUnique({
      where: { id },
      include: this.include(config),
    });
    if (!row) throw new HttpException({ code: 'not_found', message: 'Not found' }, HttpStatus.NOT_FOUND);
    return jsonSafe(row);
  }

  async create(name: EntityName, parent: Row, translations: Row[], actorId: string) {
    const config = ENTITIES[name];
    this.assertLocales(translations);
    const clean = translations.map((item) => this.cleanTranslation(config, item));
    const created = await this.prisma.$transaction(async (tx) => {
      const row = await model(tx, config.parent).create({ data: parent });
      for (const translation of clean) {
        await model(tx, config.translation).create({
          data: { ...translation, [config.fk]: row.id },
        });
      }
      await this.audit.record({ actorId, action: `${name}.create`, entityType: name, entityId: String(row.id) }, tx);
      return row.id as string;
    });
    return this.get(name, created);
  }

  async update(name: EntityName, id: string, parent: Row, translations: Row[], revision: number, actorId: string) {
    const config = ENTITIES[name];
    this.assertLocales(translations);
    const clean = translations.map((item) => this.cleanTranslation(config, item));
    await this.prisma.$transaction(async (tx) => {
      const current = await model(tx, config.parent).findUnique({ where: { id } });
      if (!current) throw new HttpException({ code: 'not_found', message: 'Not found' }, HttpStatus.NOT_FOUND);
      if (current.revision !== revision) {
        throw new HttpException({ code: 'conflict', message: 'This record was updated elsewhere' }, HttpStatus.CONFLICT);
      }
      await model(tx, config.parent).update({
        where: { id },
        data: { ...parent, revision: { increment: 1 } },
      });
      for (const translation of clean) {
        const locale = translation.locale as Locale;
        const existing = await model(tx, config.translation).findUnique({
          where: { [config.compound]: { [config.fk]: id, locale } },
        });
        if (existing) {
          await model(tx, config.translation).update({ where: { id: existing.id }, data: translation });
        } else {
          await model(tx, config.translation).create({ data: { ...translation, [config.fk]: id } });
        }
      }
      await this.audit.record({ actorId, action: `${name}.update`, entityType: name, entityId: id }, tx);
    });
    return this.get(name, id);
  }

  async publish(name: EntityName, id: string, locale: Locale, revision: number, actorId: string) {
    const config = ENTITIES[name];
    await this.prisma.$transaction(async (tx) => {
      const parent = await model(tx, config.parent).findUnique({ where: { id } });
      if (!parent) throw new HttpException({ code: 'not_found', message: 'Not found' }, HttpStatus.NOT_FOUND);
      if (parent.revision !== revision) {
        throw new HttpException({ code: 'conflict', message: 'This record was updated elsewhere' }, HttpStatus.CONFLICT);
      }
      const row = await model(tx, config.translation).findUnique({
        where: { [config.compound]: { [config.fk]: id, locale } },
      });
      if (!row) throw new HttpException({ code: 'not_found', message: 'Translation not found' }, HttpStatus.NOT_FOUND);
      const missing = config.fields.filter((field) => field.required && !hasText(row[field.draft]));
      if (missing.length > 0) {
        throw new HttpException(
          {
            code: 'validation_error',
            message: 'Required fields are incomplete',
            fieldErrors: missing.map((field) => ({ field: field.draft, code: 'too_small', message: '' })),
          },
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
      }
      const data: Row = { status: 'PUBLISHED', publishedAt: new Date() };
      for (const field of config.fields) data[field.published] = row[field.draft] ?? null;
      const previous = typeof row.publishedSlug === 'string' ? row.publishedSlug : null;
      const nextSlug = String(row.slug);
      await model(tx, config.translation).update({ where: { id: row.id }, data });
      await this.writeRedirect(tx, config, parent, locale, previous, nextSlug);
      await model(tx, config.parent).update({ where: { id }, data: { revision: { increment: 1 } } });
      const tags = entityTags(name, locale, nextSlug, previous);
      await tx.outboxEvent.create({ data: { type: 'content.published', payload: { tags } } });
      await this.audit.record(
        { actorId, action: `${name}.publish`, entityType: name, entityId: id, metadata: { locale } },
        tx,
      );
    });
    return this.get(name, id);
  }

  async unpublish(name: EntityName, id: string, locale: Locale, revision: number, actorId: string) {
    const config = ENTITIES[name];
    await this.prisma.$transaction(async (tx) => {
      const parent = await model(tx, config.parent).findUnique({ where: { id } });
      if (!parent || parent.revision !== revision) {
        throw new HttpException({ code: 'conflict', message: 'This record was updated elsewhere' }, HttpStatus.CONFLICT);
      }
      const row = await model(tx, config.translation).findUnique({
        where: { [config.compound]: { [config.fk]: id, locale } },
      });
      if (!row) throw new HttpException({ code: 'not_found', message: 'Not found' }, HttpStatus.NOT_FOUND);
      await model(tx, config.translation).update({ where: { id: row.id }, data: { status: 'DRAFT' } });
      await model(tx, config.parent).update({ where: { id }, data: { revision: { increment: 1 } } });
      const slug = String(row.publishedSlug ?? row.slug);
      await tx.outboxEvent.create({
        data: { type: 'content.published', payload: { tags: entityTags(name, locale, slug) } },
      });
      await this.audit.record(
        { actorId, action: `${name}.unpublish`, entityType: name, entityId: id, metadata: { locale } },
        tx,
      );
    });
    return this.get(name, id);
  }

  async archive(name: EntityName, id: string, actorId: string) {
    if (name === 'page') {
      throw new HttpException({ code: 'forbidden', message: 'Pages are unpublished instead of archived' }, HttpStatus.FORBIDDEN);
    }
    const config = ENTITIES[name];
    await this.prisma.$transaction(async (tx) => {
      const current = await model(tx, config.parent).findUnique({ where: { id } });
      if (!current) throw new HttpException({ code: 'not_found', message: 'Not found' }, HttpStatus.NOT_FOUND);
      await model(tx, config.parent).update({
        where: { id },
        data: { archivedAt: new Date(), revision: { increment: 1 } },
      });
      await tx.outboxEvent.create({
        data: { type: 'content.published', payload: { tags: ['home:ar', 'home:en', `catalog:ar`, `catalog:en`] } },
      });
      await this.audit.record({ actorId, action: `${name}.archive`, entityType: name, entityId: id }, tx);
    });
    return this.get(name, id);
  }

  async restore(name: EntityName, id: string, actorId: string) {
    const config = ENTITIES[name];
    await model(this.prisma, config.parent).update({
      where: { id },
      data: { archivedAt: null, revision: { increment: 1 } },
    });
    await this.audit.record({ actorId, action: `${name}.restore`, entityType: name, entityId: id });
    return this.get(name, id);
  }

  async setProductPriceVisibility(showPrice: boolean, actorId: string) {
    const count = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.product.updateMany({
        data: { showPrice, revision: { increment: 1 } },
      });
      await tx.outboxEvent.create({
        data: { type: 'content.published', payload: { tags: ['home:ar', 'home:en', 'catalog:ar', 'catalog:en'] } },
      });
      await this.audit.record(
        { actorId, action: 'product.prices', entityType: 'product', metadata: { showPrice, count: updated.count } },
        tx,
      );
      return updated.count;
    });
    return { showPrice, count };
  }

  async reorder(name: EntityName, ids: string[], actorId: string) {
    const config = ENTITIES[name];
    await this.prisma.$transaction(async (tx) => {
      for (const [index, id] of ids.entries()) {
        await model(tx, config.parent).update({ where: { id }, data: { sortOrder: index } });
      }
      await this.audit.record({ actorId, action: `${name}.reorder`, entityType: name, entityId: ids[0] ?? null }, tx);
    });
    return { ok: true };
  }

  async attachMedia(name: EntityName, id: string, mediaId: string, isPrimary: boolean | undefined, actorId: string) {
    const config = ENTITIES[name];
    if (!config.media) {
      throw new HttpException({ code: 'validation_error', message: 'This content has no media gallery' }, HttpStatus.UNPROCESSABLE_ENTITY);
    }
    const media = await this.prisma.mediaAsset.findUnique({ where: { id: mediaId } });
    if (!media || media.status !== 'READY') {
      throw new HttpException({ code: 'validation_error', message: 'Media is not ready' }, HttpStatus.UNPROCESSABLE_ENTITY);
    }
    await this.prisma.$transaction(async (tx) => {
      if (isPrimary && config.media?.primary) {
        await model(tx, config.media.delegate).updateMany({
          where: { [config.media.fk]: id },
          data: { isPrimary: false },
        });
      }
      if (name === 'album' && isPrimary) {
        await tx.album.update({ where: { id }, data: { coverMediaId: mediaId } });
      }
      const existing = await model(tx, config.media!.delegate).findUnique({
        where: { [`${config.fk}_mediaId`]: { [config.fk]: id, mediaId } },
      });
      if (!existing) {
        await model(tx, config.media!.delegate).create({
          data: {
            [config.fk]: id,
            mediaId,
            ...(config.media?.primary ? { isPrimary: Boolean(isPrimary) } : {}),
          },
        });
      }
      await this.audit.record({ actorId, action: `${name}.media.attach`, entityType: name, entityId: id, metadata: { mediaId } }, tx);
    });
    return this.get(name, id);
  }

  async detachMedia(name: EntityName, id: string, mediaId: string, actorId: string) {
    const config = ENTITIES[name];
    if (!config.media) throw new HttpException({ code: 'not_found', message: 'Not found' }, HttpStatus.NOT_FOUND);
    await model(this.prisma, config.media.delegate).delete({
      where: { [`${config.fk}_mediaId`]: { [config.fk]: id, mediaId } },
    });
    await this.audit.record({ actorId, action: `${name}.media.detach`, entityType: name, entityId: id, metadata: { mediaId } });
    return this.get(name, id);
  }

  private include(config: EntityConfig) {
    return {
      translations: true,
      ...(config.media
        ? {
            media: {
              orderBy: { sortOrder: 'asc' },
              include: { media: { include: { translations: true } } },
            },
          }
        : {}),
      ...(config.parent === 'product' ? { category: true } : {}),
      ...(config.parent === 'category' ? { _count: { select: { products: true } } } : {}),
    };
  }

  private assertLocales(translations: Row[]) {
    const locales = translations.map((item) => item.locale);
    if (new Set(locales).size !== locales.length) {
      throw new HttpException({ code: 'validation_error', message: 'Duplicate locale' }, HttpStatus.UNPROCESSABLE_ENTITY);
    }
  }

  private cleanTranslation(config: EntityConfig, translation: Row): Row {
    const next = { ...translation };
    for (const field of config.fields) {
      if (field.rich && typeof next[field.draft] === 'string') {
        const text = String(next[field.draft]).trim();
        if (text.startsWith('{')) {
          try {
            JSON.parse(text);
            next[field.draft] = text;
            continue;
          } catch {
            /* Page text that is not a document is sanitized as HTML. */
          }
        }
        next[field.draft] = sanitizeRichText(String(next[field.draft]));
      }
    }
    return next;
  }

  private async writeRedirect(
    tx: Prisma.TransactionClient,
    config: EntityConfig,
    parent: Row,
    locale: Locale,
    previous: string | null,
    nextSlug: string,
  ) {
    if (!previous || previous === nextSlug) return;
    const oldPath = config.path(parent, previous);
    const newPath = config.path(parent, nextSlug);
    if (!oldPath || !newPath || oldPath === newPath) return;
    if (oldPath.startsWith('//') || newPath.startsWith('//')) return;
    const existing = await tx.seoRedirect.findUnique({ where: { locale_oldPath: { locale, oldPath: newPath } } });
    if (existing) {
      throw new HttpException({ code: 'conflict', message: 'Redirect would loop' }, HttpStatus.CONFLICT);
    }
    await tx.seoRedirect.upsert({
      where: { locale_oldPath: { locale, oldPath } },
      update: { newPath, statusCode: 301 },
      create: { locale, oldPath, newPath, statusCode: 301 },
    });
  }
}

function hasText(value: unknown): boolean {
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return value !== null && value !== undefined;
}
