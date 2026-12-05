import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import type { Locale } from '@alsakr/contracts';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { jsonSafe } from './json-safe.js';

type HomeTranslation = { locale: Locale; content: Record<string, unknown> };

@Injectable()
export class HomeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list() {
    const items = await this.prisma.homeSection.findMany({
      orderBy: { sortOrder: 'asc' },
      include: { translations: true },
    });
    return items.map((item) => jsonSafe(item));
  }

  async create(input: { type: string; sortOrder: number; enabled: boolean; translations: HomeTranslation[] }, actorId: string) {
    const row = await this.prisma.homeSection.create({
      data: {
        type: input.type,
        sortOrder: input.sortOrder,
        enabled: input.enabled,
        translations: { create: input.translations.map((item) => ({ locale: item.locale, content: item.content as Prisma.InputJsonValue })) },
      },
    });
    await this.audit.record({ actorId, action: 'home.create', entityType: 'homeSection', entityId: row.id });
    return this.get(row.id);
  }

  async get(id: string) {
    const row = await this.prisma.homeSection.findUnique({ where: { id }, include: { translations: true } });
    if (!row) throw new HttpException({ code: 'not_found', message: 'Not found' }, HttpStatus.NOT_FOUND);
    return jsonSafe(row);
  }

  async update(id: string, input: { type: string; sortOrder: number; enabled: boolean; translations: HomeTranslation[]; revision: number }, actorId: string) {
    const current = await this.prisma.homeSection.findUnique({ where: { id } });
    if (!current || current.revision !== input.revision) {
      throw new HttpException({ code: 'conflict', message: 'This section was updated elsewhere' }, HttpStatus.CONFLICT);
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.homeSection.update({
        where: { id },
        data: { type: input.type, sortOrder: input.sortOrder, enabled: input.enabled, revision: { increment: 1 } },
      });
      for (const translation of input.translations) {
        await tx.homeSectionTranslation.upsert({
          where: { sectionId_locale: { sectionId: id, locale: translation.locale } },
          update: { content: translation.content as Prisma.InputJsonValue },
          create: { sectionId: id, locale: translation.locale, content: translation.content as Prisma.InputJsonValue },
        });
      }
      await this.audit.record({ actorId, action: 'home.update', entityType: 'homeSection', entityId: id }, tx);
    });
    return this.get(id);
  }

  async publish(id: string, locale: Locale, revision: number, actorId: string) {
    await this.prisma.$transaction(async (tx) => {
      const section = await tx.homeSection.findUnique({ where: { id } });
      if (!section || section.revision !== revision) {
        throw new HttpException({ code: 'conflict', message: 'This section was updated elsewhere' }, HttpStatus.CONFLICT);
      }
      const translation = await tx.homeSectionTranslation.findUnique({
        where: { sectionId_locale: { sectionId: id, locale } },
      });
      const content = translation?.content as { title?: string } | null;
      if (!translation || !content?.title) {
        throw new HttpException({ code: 'validation_error', message: 'Title is required' }, HttpStatus.UNPROCESSABLE_ENTITY);
      }
      await tx.homeSectionTranslation.update({
        where: { id: translation.id },
        data: { status: 'PUBLISHED', publishedContent: translation.content ?? undefined, publishedAt: new Date() },
      });
      await tx.homeSection.update({ where: { id }, data: { revision: { increment: 1 } } });
      await tx.outboxEvent.create({ data: { type: 'content.published', payload: { tags: [`home:${locale}`] } } });
      await this.audit.record({ actorId, action: 'home.publish', entityType: 'homeSection', entityId: id, metadata: { locale } }, tx);
    });
    return this.get(id);
  }

  async remove(id: string, actorId: string) {
    const row = await this.prisma.homeSection.findUnique({ where: { id } });
    if (!row) throw new HttpException({ code: 'not_found', message: 'Not found' }, HttpStatus.NOT_FOUND);
    await this.prisma.homeSection.delete({ where: { id } });
    await this.audit.record({ actorId, action: 'home.delete', entityType: 'homeSection', entityId: id });
    return this.list();
  }

  async reorder(ids: string[], actorId: string) {
    await this.prisma.$transaction(async (tx) => {
      for (const [index, id] of ids.entries()) {
        await tx.homeSection.update({ where: { id }, data: { sortOrder: index } });
      }
      await this.audit.record({ actorId, action: 'home.reorder', entityType: 'homeSection', entityId: ids[0] ?? null }, tx);
    });
    return this.list();
  }
}
