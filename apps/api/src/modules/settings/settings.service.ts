import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import type { z } from 'zod';
import { navItemSchema, updateSettingsSchema } from '@alsakr/contracts';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';

type SettingsInput = z.infer<typeof updateSettingsSchema>;
type NavInput = z.infer<typeof navItemSchema>;

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async get() {
    await this.prisma.companySettings.upsert({
      where: { id: 'default' },
      update: {},
      create: {
        id: 'default',
        translations: {
          create: [
            { locale: 'ar', companyName: 'ALSAKR' },
            { locale: 'en', companyName: 'ALSAKR' },
          ],
        },
      },
    });
    return this.prisma.companySettings.findUniqueOrThrow({
      where: { id: 'default' },
      include: {
        translations: true,
        channels: { orderBy: { sortOrder: 'asc' } },
        socialLinks: { orderBy: { sortOrder: 'asc' } },
        hours: { orderBy: [{ weekday: 'asc' }, { sortOrder: 'asc' }] },
        logoMedia: true,
      },
    });
  }

  async update(input: SettingsInput, actorId: string) {
    try {
      Intl.DateTimeFormat('en-US', { timeZone: input.timezone });
    } catch {
      throw new HttpException({ code: 'validation_error', message: 'Invalid timezone' }, HttpStatus.UNPROCESSABLE_ENTITY);
    }
    const current = await this.prisma.companySettings.findUnique({ where: { id: 'default' } });
    if (!current || current.revision !== input.revision) {
      throw new HttpException({ code: 'conflict', message: 'Settings were updated elsewhere' }, HttpStatus.CONFLICT);
    }
    if (input.logoMediaId) {
      const media = await this.prisma.mediaAsset.findUnique({ where: { id: input.logoMediaId } });
      if (!media || media.status !== 'READY') {
        throw new HttpException({ code: 'validation_error', message: 'Logo media is not ready' }, HttpStatus.UNPROCESSABLE_ENTITY);
      }
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.companySettings.update({
        where: { id: 'default' },
        data: {
          defaultCurrency: input.defaultCurrency,
          timezone: input.timezone,
          leaveMessageEnabled: input.leaveMessageEnabled,
          presencePolicy: input.presencePolicy,
          logoMediaId: input.logoMediaId ?? null,
          mapUrl: input.mapUrl ?? null,
          revision: { increment: 1 },
        },
      });
      await tx.companySettingsTranslation.deleteMany({ where: { settingsId: 'default' } });
      await tx.contactChannel.deleteMany({ where: { settingsId: 'default' } });
      await tx.socialLink.deleteMany({ where: { settingsId: 'default' } });
      await tx.businessHour.deleteMany({ where: { settingsId: 'default' } });
      await tx.companySettingsTranslation.createMany({
        data: input.translations.map((item) => ({
          settingsId: 'default',
          locale: item.locale,
          companyName: item.companyName,
          greeting: item.greeting ?? '',
          offlineMessage: item.offlineMessage ?? '',
          footerNote: item.footerNote ?? '',
        })),
      });
      if (input.channels.length) {
        await tx.contactChannel.createMany({
          data: input.channels.map((item) => ({ ...item, settingsId: 'default' })),
        });
      }
      if (input.socialLinks.length) {
        await tx.socialLink.createMany({
          data: input.socialLinks.map((item) => ({ ...item, settingsId: 'default' })),
        });
      }
      if (input.hours.length) {
        await tx.businessHour.createMany({
          data: input.hours.map((item) => ({
            settingsId: 'default',
            weekday: item.weekday,
            startMinute: item.startMinute ?? null,
            endMinute: item.endMinute ?? null,
            closed: item.closed,
            sortOrder: item.sortOrder,
          })),
        });
      }
      await this.audit.record({ actorId, action: 'settings.update', entityType: 'settings', entityId: 'default' }, tx);
    });
    return this.get();
  }

  listNavigation() {
    return this.prisma.navItem.findMany({ orderBy: [{ sortOrder: 'asc' }, { labelEn: 'asc' }] });
  }

  async createNavigation(input: NavInput, actorId: string) {
    await this.assertNavParent(input.parentId);
    const row = await this.prisma.navItem.create({ data: input });
    await this.audit.record({ actorId, action: 'navigation.create', entityType: 'navItem', entityId: row.id, metadata: { href: row.href } });
    return row;
  }

  async updateNavigation(id: string, input: NavInput, actorId: string) {
    const current = await this.prisma.navItem.findUnique({ where: { id } });
    if (!current) throw new HttpException({ code: 'not_found', message: 'Menu item was not found' }, HttpStatus.NOT_FOUND);
    await this.assertNavParent(input.parentId, id);
    const row = await this.prisma.navItem.update({ where: { id }, data: input });
    await this.audit.record({ actorId, action: 'navigation.update', entityType: 'navItem', entityId: id, metadata: { href: row.href } });
    return row;
  }

  async removeNavigation(id: string, actorId: string) {
    const current = await this.prisma.navItem.findUnique({ where: { id } });
    if (!current) throw new HttpException({ code: 'not_found', message: 'Menu item was not found' }, HttpStatus.NOT_FOUND);
    await this.prisma.$transaction(async (tx) => {
      await tx.navItem.delete({ where: { id } });
      await this.audit.record({ actorId, action: 'navigation.delete', entityType: 'navItem', entityId: id, metadata: { href: current.href } }, tx);
    });
    return { id };
  }

  private async assertNavParent(parentId: string | null, selfId?: string) {
    if (!parentId) return;
    if (parentId === selfId) {
      throw new HttpException({ code: 'validation_error', message: 'A menu item cannot contain itself' }, HttpStatus.UNPROCESSABLE_ENTITY);
    }
    const parent = await this.prisma.navItem.findUnique({ where: { id: parentId } });
    if (!parent || parent.parentId) {
      throw new HttpException({ code: 'validation_error', message: 'Choose a top-level item as the parent' }, HttpStatus.UNPROCESSABLE_ENTITY);
    }
    if (!selfId) return;
    const children = await this.prisma.navItem.count({ where: { parentId: selfId } });
    if (children > 0) {
      throw new HttpException({ code: 'validation_error', message: 'Move or delete sub-items before nesting this item' }, HttpStatus.UNPROCESSABLE_ENTITY);
    }
  }
}
