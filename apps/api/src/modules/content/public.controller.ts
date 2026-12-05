import { Body, Controller, Get, HttpException, HttpStatus, Param, Post, Query, Req } from '@nestjs/common';
import { contactSchema, listQuerySchema, localeSchema, type Locale } from '@alsakr/contracts';
import type { Request } from 'express';
import { ZodPipe } from '../../common/http.js';
import { ContactsService } from '../contacts/contacts.service.js';
import { PublicContentService } from './public.service.js';

function localeOf(value: unknown): Locale {
  const parsed = localeSchema.safeParse(value);
  if (!parsed.success) {
    throw new HttpException({ code: 'validation_error', message: 'Invalid locale' }, HttpStatus.UNPROCESSABLE_ENTITY);
  }
  return parsed.data;
}

@Controller('public')
export class PublicController {
  constructor(
    private readonly content: PublicContentService,
    private readonly contacts: ContactsService,
  ) {}

  @Get('settings')
  settings(@Query('locale') locale: string) {
    return this.content.settings(localeOf(locale));
  }

  @Get('home')
  home(@Query('locale') locale: string) {
    return this.content.home(localeOf(locale));
  }

  @Get('pages/:key')
  async page(@Param('key') key: string, @Query('locale') locale: string) {
    return required(await this.content.page(localeOf(locale), key));
  }

  @Get('categories')
  categories(@Query('locale') locale: string) {
    return this.content.categories(localeOf(locale));
  }

  @Get('products')
  products(@Query(new ZodPipe(listQuerySchema)) query: QueryShape) {
    return this.content.products(localeOf(query.locale), { ...query, featured: query.featured === 'true' });
  }

  @Get('products/:slug')
  async product(@Param('slug') slug: string, @Query('locale') locale: string) {
    return required(await this.content.product(localeOf(locale), slug));
  }

  @Get('services')
  services(@Query(new ZodPipe(listQuerySchema)) query: QueryShape) {
    return this.content.services(localeOf(query.locale), { ...query, featured: query.featured === 'true' });
  }

  @Get('services/:slug')
  async service(@Param('slug') slug: string, @Query('locale') locale: string) {
    return required(await this.content.service(localeOf(locale), slug));
  }

  @Get('projects')
  projects(@Query(new ZodPipe(listQuerySchema)) query: QueryShape) {
    return this.content.projects(localeOf(query.locale), { ...query, kind: 'PROJECT' });
  }

  @Get('projects/:slug')
  async project(@Param('slug') slug: string, @Query('locale') locale: string) {
    return required(await this.content.project(localeOf(locale), slug, 'PROJECT'));
  }

  @Get('previous-work')
  previous(@Query(new ZodPipe(listQuerySchema)) query: QueryShape) {
    return this.content.projects(localeOf(query.locale), { ...query, kind: 'PREVIOUS_WORK' });
  }

  @Get('previous-work/:slug')
  async previousOne(@Param('slug') slug: string, @Query('locale') locale: string) {
    return required(await this.content.project(localeOf(locale), slug, 'PREVIOUS_WORK'));
  }

  @Get('albums')
  albums(@Query(new ZodPipe(listQuerySchema)) query: QueryShape) {
    return this.content.albums(localeOf(query.locale), query);
  }

  @Get('albums/:slug')
  async album(@Param('slug') slug: string, @Query('locale') locale: string) {
    return required(await this.content.album(localeOf(locale), slug));
  }

  @Get('redirect')
  async redirect(@Query('locale') locale: string, @Query('path') path: string) {
    return required(await this.content.redirect(localeOf(locale), path));
  }

  @Get('sitemap')
  sitemap(@Query('locale') locale: string) {
    return this.content.sitemap(localeOf(locale));
  }

  @Post('contact')
  contact(
    @Body(new ZodPipe(contactSchema))
    body: {
      name: string;
      contactMethod: string;
      subject: string;
      body: string;
      locale: Locale;
      companyWebsite?: string;
      turnstileToken?: string;
    },
    @Req() request: Request,
  ) {
    return this.contacts.create(body, request.ip ?? '');
  }
}

type QueryShape = {
  page: number;
  pageSize: number;
  q?: string;
  locale?: Locale;
  category?: string;
  sort: string;
  featured?: string;
};

function required<T>(value: T | null): T {
  if (!value) throw new HttpException({ code: 'not_found', message: 'Not found' }, HttpStatus.NOT_FOUND);
  return value;
}
