import { Body, Controller, Get, Param, Patch, Post, Query, Req, Res } from '@nestjs/common';
import {
  availabilitySchema,
  chatMessageSchema,
  chatStartSchema,
  conversationPatchSchema,
} from '@alsakr/contracts';
import type { Request, Response } from 'express';
import { ZodPipe } from '../../common/http.js';
import { CurrentUser, RequirePermissions, Staff, VISITOR_COOKIE, cookieOptions, readCookie, type StaffContext } from '../../common/staff.js';
import { ChatService } from './chat.service.js';
import { PresenceService } from '../presence/presence.service.js';

@Controller('public/chat')
export class PublicChatController {
  constructor(
    private readonly chat: ChatService,
    private readonly presence: PresenceService,
  ) {}

  @Get('status')
  async status() {
    return { status: await this.presence.snapshot() };
  }

  @Post('session')
  async session(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const issued = await this.chat.issueVisitor(readCookie(request.headers.cookie, VISITOR_COOKIE), request.header('user-agent'));
    response.cookie(VISITOR_COOKIE, issued.token, cookieOptions(30 * 24 * 60 * 60 * 1000));
    return { expiresAt: issued.expiresAt };
  }

  @Post('conversations')
  async open(@Req() request: Request, @Body(new ZodPipe(chatStartSchema)) body: { locale: 'ar' | 'en'; sourceUrl?: string; productId?: string }) {
    const visitor = await this.requireVisitor(request);
    return this.chat.open(visitor.id, body);
  }

  @Get('conversations/:id/messages')
  async messages(@Req() request: Request, @Param('id') id: string, @Query('after') after?: string) {
    const visitor = await this.requireVisitor(request);
    return this.chat.visitorMessages(id, visitor.id, Number(after ?? 0));
  }

  @Post('conversations/:id/messages')
  async send(
    @Req() request: Request,
    @Param('id') id: string,
    @Body(new ZodPipe(chatMessageSchema)) body: { body: string; clientMessageId: string },
  ) {
    const visitor = await this.requireVisitor(request);
    return this.chat.visitorSend(id, visitor.id, body.body, body.clientMessageId);
  }

  private async requireVisitor(request: Request) {
    const visitor = await this.chat.visitorFromToken(readCookie(request.headers.cookie, VISITOR_COOKIE));
    if (!visitor) {
      const { HttpException, HttpStatus } = await import('@nestjs/common');
      throw new HttpException({ code: 'unauthenticated', message: 'Chat session required' }, HttpStatus.UNAUTHORIZED);
    }
    return visitor;
  }
}

@Controller('admin/chat')
@Staff()
export class AdminChatController {
  constructor(
    private readonly chat: ChatService,
    private readonly presence: PresenceService,
  ) {}

  @Get('conversations')
  @RequirePermissions('chat.view')
  list(@Query('state') state?: 'OPEN' | 'CLOSED', @Query('q') q?: string, @CurrentUser() user?: StaffContext) {
    return this.chat.staffList(state, q, user?.id);
  }

  @Get('conversations/:id/messages')
  @RequirePermissions('chat.view')
  messages(@Param('id') id: string, @Query('after') after?: string) {
    return this.chat.staffMessages(id, Number(after ?? 0));
  }

  @Post('conversations/:id/messages')
  @RequirePermissions('chat.reply')
  send(
    @Param('id') id: string,
    @Body(new ZodPipe(chatMessageSchema)) body: { body: string; clientMessageId: string },
    @CurrentUser() user: StaffContext,
  ) {
    return this.chat.staffSend(id, user.id, body.body, body.clientMessageId);
  }

  @Patch('conversations/:id')
  @RequirePermissions('chat.assign')
  patch(
    @Param('id') id: string,
    @Body(new ZodPipe(conversationPatchSchema)) body: { state?: 'OPEN' | 'CLOSED'; assignedUserId?: string | null },
    @CurrentUser() user: StaffContext,
  ) {
    return this.chat.patch(id, body, user.id);
  }

  @Post('conversations/:id/read')
  @RequirePermissions('chat.view')
  read(@Param('id') id: string, @Body() body: { sequence?: number }, @CurrentUser() user: StaffContext) {
    return this.chat.markRead(id, `staff:${user.id}`, Number(body.sequence ?? 0));
  }

  @Patch('availability')
  @RequirePermissions('chat.reply')
  availability(@Body(new ZodPipe(availabilitySchema)) body: { availabilityPreference: 'AVAILABLE' | 'AWAY' | 'OFFLINE' }, @CurrentUser() user: StaffContext) {
    return this.presence.setPreference(user.id, body.availabilityPreference);
  }
}
