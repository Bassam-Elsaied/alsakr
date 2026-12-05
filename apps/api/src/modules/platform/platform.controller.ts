import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { z } from 'zod';
import {
  contactStatusSchema,
  createUserSchema,
  listQuerySchema,
  mediaTextSchema,
  navItemSchema,
  passwordSchema,
  seoRedirectSchema,
  updateSettingsSchema,
  updateUserSchema,
} from '@alsakr/contracts';
import { ZodPipe } from '../../common/http.js';
import { CurrentUser, RequirePermissions, Staff, type StaffContext } from '../../common/staff.js';
import { ContactsService } from '../contacts/contacts.service.js';
import { MediaService } from '../media/media.service.js';
import { SettingsService } from '../settings/settings.service.js';
import { UsersService } from '../users/users.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';

const contactListSchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['NEW', 'READ', 'ARCHIVED']).optional(),
});

@Controller('admin/media')
@Staff()
@RequirePermissions('media.manage')
export class MediaAdminController {
  constructor(private readonly media: MediaService) {}

  @Get()
  list(@Query(new ZodPipe(listQuerySchema)) query: { page: number; pageSize: number }) {
    return this.media.list(query.page, query.pageSize);
  }

  @Post('upload')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 8 * 1024 * 1024 } }))
  upload(@UploadedFile() file: { buffer: Buffer; size: number; mimetype: string }, @CurrentUser() user: StaffContext) {
    return this.media.upload(file, user.id);
  }

  @Patch(':id/text')
  text(
    @Param('id') id: string,
    @Body(new ZodPipe(mediaTextSchema)) body: { locale: 'ar' | 'en'; alt: string; caption?: string },
    @CurrentUser() user: StaffContext,
  ) {
    return this.media.updateText(id, body.locale, body.alt, body.caption, user.id);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: StaffContext) {
    return this.media.remove(id, user.id);
  }
}

@Controller('admin/settings')
@Staff()
@RequirePermissions('settings.manage')
export class SettingsAdminController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  get() {
    return this.settings.get();
  }

  @Patch()
  update(@Body(new ZodPipe(updateSettingsSchema)) body: Parameters<SettingsService['update']>[0], @CurrentUser() user: StaffContext) {
    return this.settings.update(body, user.id);
  }
}

@Controller('admin/navigation')
@Staff()
@RequirePermissions('content.read')
export class NavigationAdminController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  list() {
    return this.settings.listNavigation();
  }

  @Post()
  @RequirePermissions('content.edit')
  create(@Body(new ZodPipe(navItemSchema)) body: Parameters<SettingsService['createNavigation']>[0], @CurrentUser() user: StaffContext) {
    return this.settings.createNavigation(body, user.id);
  }

  @Patch(':id')
  @RequirePermissions('content.edit')
  update(@Param('id') id: string, @Body(new ZodPipe(navItemSchema)) body: Parameters<SettingsService['updateNavigation']>[1], @CurrentUser() user: StaffContext) {
    return this.settings.updateNavigation(id, body, user.id);
  }

  @Delete(':id')
  @RequirePermissions('content.edit')
  remove(@Param('id') id: string, @CurrentUser() user: StaffContext) {
    return this.settings.removeNavigation(id, user.id);
  }
}

@Controller('admin/contacts')
@Staff()
@RequirePermissions('contacts.view')
export class ContactsAdminController {
  constructor(private readonly contacts: ContactsService) {}

  @Get()
  list(@Query(new ZodPipe(contactListSchema)) query: { page: number; pageSize: number; status?: 'NEW' | 'READ' | 'ARCHIVED' }) {
    return this.contacts.list(query.page, query.pageSize, query.status);
  }

  @Patch(':id')
  @RequirePermissions('contacts.handle')
  update(@Param('id') id: string, @Body(new ZodPipe(contactStatusSchema)) body: { status: 'NEW' | 'READ' | 'ARCHIVED' }, @CurrentUser() user: StaffContext) {
    return this.contacts.updateStatus(id, body.status, user.id);
  }

  @Delete(':id')
  @RequirePermissions('contacts.handle')
  remove(@Param('id') id: string) {
    return this.contacts.remove(id);
  }
}

@Controller('admin/users')
@Staff()
@RequirePermissions('users.manage')
export class UsersAdminController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list() {
    return this.users.list();
  }

  @Post()
  create(
    @Body(new ZodPipe(createUserSchema))
    body: { email: string; displayName: string; password: string; roleKeys: Array<'owner' | 'admin' | 'editor' | 'support'> },
    @CurrentUser() user: StaffContext,
  ) {
    return this.users.create(body, user.id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(new ZodPipe(updateUserSchema))
    body: { displayName?: string; status?: 'ACTIVE' | 'DISABLED'; roleKeys?: Array<'owner' | 'admin' | 'editor' | 'support'>; revision: number },
    @CurrentUser() user: StaffContext,
  ) {
    return this.users.update(id, body, user.id);
  }

  @Post(':id/password')
  password(@Param('id') id: string, @Body(new ZodPipe(passwordSchema)) body: { password: string }, @CurrentUser() user: StaffContext) {
    return this.users.setPassword(id, body.password, user.id);
  }
}

@Controller('admin/audit')
@Staff()
@RequirePermissions('audit.read')
export class AuditAdminController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@Query(new ZodPipe(listQuerySchema)) query: { page: number; pageSize: number }) {
    const [total, items] = await Promise.all([
      this.prisma.auditLog.count(),
      this.prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: { actor: { select: { id: true, displayName: true, email: true } } },
      }),
    ]);
    return { items, page: query.page, pageSize: query.pageSize, total };
  }
}

@Controller('admin/redirects')
@Staff()
@RequirePermissions('seo.manage')
export class RedirectsAdminController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  list() {
    return this.prisma.seoRedirect.findMany({ orderBy: { createdAt: 'desc' }, take: 200 });
  }

  @Post()
  create(@Body(new ZodPipe(seoRedirectSchema)) body: { locale: 'ar' | 'en'; oldPath: string; newPath: string; statusCode: number }) {
    return this.prisma.seoRedirect.upsert({
      where: { locale_oldPath: { locale: body.locale, oldPath: body.oldPath } },
      update: { newPath: body.newPath, statusCode: body.statusCode },
      create: body,
    });
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.prisma.seoRedirect.delete({ where: { id } });
  }
}
