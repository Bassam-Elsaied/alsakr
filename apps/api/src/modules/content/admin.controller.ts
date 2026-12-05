import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import {
  attachMediaSchema,
  createAlbumSchema,
  createCategorySchema,
  createHomeSectionSchema,
  createPageSchema,
  createProductSchema,
  productPriceVisibilitySchema,
  createProjectSchema,
  createServiceSchema,
  listQuerySchema,
  publishSchema,
  reorderSchema,
  updateAlbumSchema,
  updateCategorySchema,
  updateHomeSectionSchema,
  updatePageSchema,
  updateProductSchema,
  updateProjectSchema,
  updateServiceSchema,
  type Locale,
} from '@alsakr/contracts';
import { ZodPipe } from '../../common/http.js';
import { CurrentUser, RequirePermissions, Staff, type StaffContext } from '../../common/staff.js';
import { ContentService } from './content.service.js';
import { HomeService } from './home.service.js';

type PublishBody = { locale: Locale; revision: number };

@Controller('admin/pages')
@Staff()
@RequirePermissions('content.read')
export class PagesAdminController {
  constructor(private readonly content: ContentService) {}

  @Get()
  list(@Query(new ZodPipe(listQuerySchema)) query: { page: number; pageSize: number; q?: string; status?: string }) {
    return this.content.list('page', query);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.content.get('page', id);
  }

  @Post()
  @RequirePermissions('content.edit')
  create(@Body(new ZodPipe(createPageSchema)) body: { key: string; translations: Record<string, unknown>[] }, @CurrentUser() user: StaffContext) {
    return this.content.create('page', { key: body.key }, body.translations, user.id);
  }

  @Patch(':id')
  @RequirePermissions('content.edit')
  update(@Param('id') id: string, @Body(new ZodPipe(updatePageSchema)) body: { revision: number; translations: Record<string, unknown>[] }, @CurrentUser() user: StaffContext) {
    return this.content.update('page', id, {}, body.translations, body.revision, user.id);
  }

  @Post(':id/publish')
  @RequirePermissions('content.publish')
  publish(@Param('id') id: string, @Body(new ZodPipe(publishSchema)) body: PublishBody, @CurrentUser() user: StaffContext) {
    return this.content.publish('page', id, body.locale, body.revision, user.id);
  }

  @Post(':id/unpublish')
  @RequirePermissions('content.publish')
  unpublish(@Param('id') id: string, @Body(new ZodPipe(publishSchema)) body: PublishBody, @CurrentUser() user: StaffContext) {
    return this.content.unpublish('page', id, body.locale, body.revision, user.id);
  }
}

@Controller('admin/home')
@Staff()
@RequirePermissions('content.read')
export class HomeAdminController {
  constructor(private readonly home: HomeService) {}

  @Get()
  list() {
    return this.home.list();
  }

  @Post()
  @RequirePermissions('content.edit')
  create(@Body(new ZodPipe(createHomeSectionSchema)) body: { type: string; sortOrder: number; enabled: boolean; translations: { locale: Locale; content: Record<string, unknown> }[] }, @CurrentUser() user: StaffContext) {
    return this.home.create(body, user.id);
  }

  @Patch(':id')
  @RequirePermissions('content.edit')
  update(@Param('id') id: string, @Body(new ZodPipe(updateHomeSectionSchema)) body: { type: string; sortOrder: number; enabled: boolean; revision: number; translations: { locale: Locale; content: Record<string, unknown> }[] }, @CurrentUser() user: StaffContext) {
    return this.home.update(id, body, user.id);
  }

  @Post(':id/publish')
  @RequirePermissions('content.publish')
  publish(@Param('id') id: string, @Body(new ZodPipe(publishSchema)) body: PublishBody, @CurrentUser() user: StaffContext) {
    return this.home.publish(id, body.locale, body.revision, user.id);
  }

  @Delete(':id')
  @RequirePermissions('content.edit')
  remove(@Param('id') id: string, @CurrentUser() user: StaffContext) {
    return this.home.remove(id, user.id);
  }

  @Post('reorder')
  @RequirePermissions('content.edit')
  reorder(@Body(new ZodPipe(reorderSchema)) body: { ids: string[] }, @CurrentUser() user: StaffContext) {
    return this.home.reorder(body.ids, user.id);
  }
}

@Controller('admin/categories')
@Staff()
@RequirePermissions('content.read')
export class CategoriesAdminController {
  constructor(private readonly content: ContentService) {}

  @Get()
  list(@Query(new ZodPipe(listQuerySchema)) query: { page: number; pageSize: number; q?: string; status?: string }) {
    return this.content.list('category', query);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.content.get('category', id);
  }

  @Post()
  @RequirePermissions('content.edit')
  create(@Body(new ZodPipe(createCategorySchema)) body: { parentId?: string | null; sortOrder: number; translations: Record<string, unknown>[] }, @CurrentUser() user: StaffContext) {
    return this.content.create('category', { parentId: body.parentId ?? null, sortOrder: body.sortOrder }, body.translations, user.id);
  }

  @Patch(':id')
  @RequirePermissions('content.edit')
  update(@Param('id') id: string, @Body(new ZodPipe(updateCategorySchema)) body: { parentId?: string | null; sortOrder: number; revision: number; translations: Record<string, unknown>[] }, @CurrentUser() user: StaffContext) {
    const parent: { sortOrder: number; parentId?: string | null } = { sortOrder: body.sortOrder };
    if (body.parentId !== undefined) parent.parentId = body.parentId;
    return this.content.update('category', id, parent, body.translations, body.revision, user.id);
  }

  @Post(':id/publish')
  @RequirePermissions('content.publish')
  publish(@Param('id') id: string, @Body(new ZodPipe(publishSchema)) body: PublishBody, @CurrentUser() user: StaffContext) {
    return this.content.publish('category', id, body.locale, body.revision, user.id);
  }

  @Post(':id/archive')
  @RequirePermissions('content.publish')
  archive(@Param('id') id: string, @CurrentUser() user: StaffContext) {
    return this.content.archive('category', id, user.id);
  }

  @Post('reorder')
  @RequirePermissions('content.edit')
  reorder(@Body(new ZodPipe(reorderSchema)) body: { ids: string[] }, @CurrentUser() user: StaffContext) {
    return this.content.reorder('category', body.ids, user.id);
  }
}

@Controller('admin/products')
@Staff()
@RequirePermissions('content.read')
export class ProductsAdminController {
  constructor(private readonly content: ContentService) {}

  @Get()
  list(@Query(new ZodPipe(listQuerySchema)) query: { page: number; pageSize: number; q?: string; status?: string }) {
    return this.content.list('product', query);
  }

  @Post('prices')
  @RequirePermissions('content.edit')
  prices(@Body(new ZodPipe(productPriceVisibilitySchema)) body: { showPrice: boolean }, @CurrentUser() user: StaffContext) {
    return this.content.setProductPriceVisibility(body.showPrice, user.id);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.content.get('product', id);
  }

  @Post()
  @RequirePermissions('content.edit')
  create(
    @Body(new ZodPipe(createProductSchema))
    body: { categoryId?: string | null; price?: string | null; currency: string; showPrice: boolean; featured: boolean; sortOrder: number; translations: Record<string, unknown>[] },
    @CurrentUser() user: StaffContext,
  ) {
    const { translations, ...parent } = body;
    return this.content.create('product', { ...parent, categoryId: parent.categoryId ?? null, price: parent.price ?? null }, translations, user.id);
  }

  @Patch(':id')
  @RequirePermissions('content.edit')
  update(
    @Param('id') id: string,
    @Body(new ZodPipe(updateProductSchema))
    body: { categoryId?: string | null; price?: string | null; currency: string; showPrice: boolean; featured: boolean; sortOrder: number; revision: number; translations: Record<string, unknown>[] },
    @CurrentUser() user: StaffContext,
  ) {
    const { translations, revision, ...parent } = body;
    return this.content.update('product', id, { ...parent, categoryId: parent.categoryId ?? null, price: parent.price ?? null }, translations, revision, user.id);
  }

  @Post(':id/publish')
  @RequirePermissions('content.publish')
  publish(@Param('id') id: string, @Body(new ZodPipe(publishSchema)) body: PublishBody, @CurrentUser() user: StaffContext) {
    return this.content.publish('product', id, body.locale, body.revision, user.id);
  }

  @Post(':id/unpublish')
  @RequirePermissions('content.publish')
  unpublish(@Param('id') id: string, @Body(new ZodPipe(publishSchema)) body: PublishBody, @CurrentUser() user: StaffContext) {
    return this.content.unpublish('product', id, body.locale, body.revision, user.id);
  }

  @Post(':id/archive')
  @RequirePermissions('content.publish')
  archive(@Param('id') id: string, @CurrentUser() user: StaffContext) {
    return this.content.archive('product', id, user.id);
  }

  @Post(':id/restore')
  @RequirePermissions('content.publish')
  restore(@Param('id') id: string, @CurrentUser() user: StaffContext) {
    return this.content.restore('product', id, user.id);
  }

  @Post('reorder')
  @RequirePermissions('content.edit')
  reorder(@Body(new ZodPipe(reorderSchema)) body: { ids: string[] }, @CurrentUser() user: StaffContext) {
    return this.content.reorder('product', body.ids, user.id);
  }

  @Post(':id/media')
  @RequirePermissions('media.manage')
  attach(@Param('id') id: string, @Body(new ZodPipe(attachMediaSchema)) body: { mediaId: string; isPrimary?: boolean }, @CurrentUser() user: StaffContext) {
    return this.content.attachMedia('product', id, body.mediaId, body.isPrimary, user.id);
  }
}

@Controller('admin/services')
@Staff()
@RequirePermissions('content.read')
export class ServicesAdminController {
  constructor(private readonly content: ContentService) {}

  @Get()
  list(@Query(new ZodPipe(listQuerySchema)) query: { page: number; pageSize: number; q?: string; status?: string }) {
    return this.content.list('service', query);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.content.get('service', id);
  }

  @Post()
  @RequirePermissions('content.edit')
  create(@Body(new ZodPipe(createServiceSchema)) body: { featured: boolean; sortOrder: number; translations: Record<string, unknown>[] }, @CurrentUser() user: StaffContext) {
    return this.content.create('service', { featured: body.featured, sortOrder: body.sortOrder }, body.translations, user.id);
  }

  @Patch(':id')
  @RequirePermissions('content.edit')
  update(@Param('id') id: string, @Body(new ZodPipe(updateServiceSchema)) body: { featured: boolean; sortOrder: number; revision: number; translations: Record<string, unknown>[] }, @CurrentUser() user: StaffContext) {
    return this.content.update('service', id, { featured: body.featured, sortOrder: body.sortOrder }, body.translations, body.revision, user.id);
  }

  @Post('reorder')
  @RequirePermissions('content.edit')
  reorder(@Body(new ZodPipe(reorderSchema)) body: { ids: string[] }, @CurrentUser() user: StaffContext) {
    return this.content.reorder('service', body.ids, user.id);
  }

  @Post(':id/publish')
  @RequirePermissions('content.publish')
  publish(@Param('id') id: string, @Body(new ZodPipe(publishSchema)) body: PublishBody, @CurrentUser() user: StaffContext) {
    return this.content.publish('service', id, body.locale, body.revision, user.id);
  }

  @Post(':id/archive')
  @RequirePermissions('content.publish')
  archive(@Param('id') id: string, @CurrentUser() user: StaffContext) {
    return this.content.archive('service', id, user.id);
  }

  @Post(':id/media')
  @RequirePermissions('media.manage')
  attach(@Param('id') id: string, @Body(new ZodPipe(attachMediaSchema)) body: { mediaId: string; isPrimary?: boolean }, @CurrentUser() user: StaffContext) {
    return this.content.attachMedia('service', id, body.mediaId, body.isPrimary, user.id);
  }
}

@Controller('admin/projects')
@Staff()
@RequirePermissions('content.read')
export class ProjectsAdminController {
  constructor(private readonly content: ContentService) {}

  @Get()
  list(@Query(new ZodPipe(listQuerySchema)) query: { page: number; pageSize: number; q?: string; status?: string; kind?: 'PROJECT' | 'PREVIOUS_WORK' }) {
    return this.content.list('project', query);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.content.get('project', id);
  }

  @Post()
  @RequirePermissions('content.edit')
  create(
    @Body(new ZodPipe(createProjectSchema))
    body: { kind: 'PROJECT' | 'PREVIOUS_WORK'; featured: boolean; sortOrder: number; year?: number | null; location?: string | null; translations: Record<string, unknown>[] },
    @CurrentUser() user: StaffContext,
  ) {
    const { translations, ...parent } = body;
    return this.content.create('project', parent, translations, user.id);
  }

  @Patch(':id')
  @RequirePermissions('content.edit')
  update(
    @Param('id') id: string,
    @Body(new ZodPipe(updateProjectSchema))
    body: { kind: 'PROJECT' | 'PREVIOUS_WORK'; featured: boolean; sortOrder: number; year?: number | null; location?: string | null; revision: number; translations: Record<string, unknown>[] },
    @CurrentUser() user: StaffContext,
  ) {
    const { translations, revision, ...parent } = body;
    return this.content.update('project', id, parent, translations, revision, user.id);
  }

  @Post('reorder')
  @RequirePermissions('content.edit')
  reorder(@Body(new ZodPipe(reorderSchema)) body: { ids: string[] }, @CurrentUser() user: StaffContext) {
    return this.content.reorder('project', body.ids, user.id);
  }

  @Post(':id/publish')
  @RequirePermissions('content.publish')
  publish(@Param('id') id: string, @Body(new ZodPipe(publishSchema)) body: PublishBody, @CurrentUser() user: StaffContext) {
    return this.content.publish('project', id, body.locale, body.revision, user.id);
  }

  @Post(':id/archive')
  @RequirePermissions('content.publish')
  archive(@Param('id') id: string, @CurrentUser() user: StaffContext) {
    return this.content.archive('project', id, user.id);
  }

  @Post(':id/media')
  @RequirePermissions('media.manage')
  attach(@Param('id') id: string, @Body(new ZodPipe(attachMediaSchema)) body: { mediaId: string; isPrimary?: boolean }, @CurrentUser() user: StaffContext) {
    return this.content.attachMedia('project', id, body.mediaId, body.isPrimary, user.id);
  }
}

@Controller('admin/albums')
@Staff()
@RequirePermissions('content.read')
export class AlbumsAdminController {
  constructor(private readonly content: ContentService) {}

  @Get()
  list(@Query(new ZodPipe(listQuerySchema)) query: { page: number; pageSize: number; q?: string; status?: string }) {
    return this.content.list('album', query);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.content.get('album', id);
  }

  @Post()
  @RequirePermissions('content.edit')
  create(@Body(new ZodPipe(createAlbumSchema)) body: { sortOrder: number; coverMediaId?: string | null; translations: Record<string, unknown>[] }, @CurrentUser() user: StaffContext) {
    return this.content.create('album', { sortOrder: body.sortOrder, coverMediaId: body.coverMediaId ?? null }, body.translations, user.id);
  }

  @Patch(':id')
  @RequirePermissions('content.edit')
  update(@Param('id') id: string, @Body(new ZodPipe(updateAlbumSchema)) body: { sortOrder: number; coverMediaId?: string | null; revision: number; translations: Record<string, unknown>[] }, @CurrentUser() user: StaffContext) {
    return this.content.update('album', id, { sortOrder: body.sortOrder, coverMediaId: body.coverMediaId ?? null }, body.translations, body.revision, user.id);
  }

  @Post(':id/publish')
  @RequirePermissions('content.publish')
  publish(@Param('id') id: string, @Body(new ZodPipe(publishSchema)) body: PublishBody, @CurrentUser() user: StaffContext) {
    return this.content.publish('album', id, body.locale, body.revision, user.id);
  }

  @Post(':id/archive')
  @RequirePermissions('content.publish')
  archive(@Param('id') id: string, @CurrentUser() user: StaffContext) {
    return this.content.archive('album', id, user.id);
  }

  @Post(':id/media')
  @RequirePermissions('media.manage')
  attach(@Param('id') id: string, @Body(new ZodPipe(attachMediaSchema)) body: { mediaId: string; isPrimary?: boolean }, @CurrentUser() user: StaffContext) {
    return this.content.attachMedia('album', id, body.mediaId, body.isPrimary, user.id);
  }
}
