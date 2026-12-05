import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuditService } from './modules/audit/audit.service.js';
import { AuthController } from './modules/auth/auth.controller.js';
import { AuthService } from './modules/auth/auth.service.js';
import { AdminChatController, PublicChatController } from './modules/chat/chat.controller.js';
import { StaffGateway, VisitorGateway } from './modules/chat/chat.gateway.js';
import { ChatService } from './modules/chat/chat.service.js';
import { RealtimeService } from './modules/chat/realtime.service.js';
import {
  AlbumsAdminController,
  CategoriesAdminController,
  HomeAdminController,
  PagesAdminController,
  ProductsAdminController,
  ProjectsAdminController,
  ServicesAdminController,
} from './modules/content/admin.controller.js';
import { ContentService } from './modules/content/content.service.js';
import { HomeService } from './modules/content/home.service.js';
import { PublicContentService } from './modules/content/public.service.js';
import { PublicController } from './modules/content/public.controller.js';
import { ContactsService } from './modules/contacts/contacts.service.js';
import { HealthController } from './modules/health/health.controller.js';
import { MediaService } from './modules/media/media.service.js';
import {
  AuditAdminController,
  ContactsAdminController,
  MediaAdminController,
  NavigationAdminController,
  RedirectsAdminController,
  SettingsAdminController,
  UsersAdminController,
} from './modules/platform/platform.controller.js';
import { PresenceService } from './modules/presence/presence.service.js';
import { SettingsService } from './modules/settings/settings.service.js';
import { UsersService } from './modules/users/users.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { RedisModule } from './redis/redis.module.js';
import { RateLimitService } from './security/rate-limit.service.js';
import { CsrfGuard, StaffGuard } from './common/staff.js';

@Module({
  imports: [PrismaModule, RedisModule],
  controllers: [
    HealthController,
    AuthController,
    PublicController,
    PublicChatController,
    AdminChatController,
    PagesAdminController,
    HomeAdminController,
    CategoriesAdminController,
    ProductsAdminController,
    ServicesAdminController,
    ProjectsAdminController,
    AlbumsAdminController,
    MediaAdminController,
    NavigationAdminController,
    SettingsAdminController,
    ContactsAdminController,
    UsersAdminController,
    AuditAdminController,
    RedirectsAdminController,
  ],
  providers: [
    AuditService,
    AuthService,
    RateLimitService,
    ContentService,
    PublicContentService,
    HomeService,
    ContactsService,
    SettingsService,
    MediaService,
    UsersService,
    ChatService,
    PresenceService,
    RealtimeService,
    VisitorGateway,
    StaffGateway,
    { provide: APP_GUARD, useClass: StaffGuard },
    { provide: APP_GUARD, useClass: CsrfGuard },
  ],
})
export class AppModule {}
