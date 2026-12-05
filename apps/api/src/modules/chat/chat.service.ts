import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import type { Locale, MessageAuthorType } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { randomToken, sha256 } from '../../common/crypto.js';
import { RateLimitService } from '../../security/rate-limit.service.js';
import { RealtimeService, type RealtimeEvent } from './realtime.service.js';

const VISITOR_TTL_MS = 30 * 24 * 60 * 60 * 1000;

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    private readonly limits: RateLimitService,
  ) {}

  async issueVisitor(existingToken: string | undefined, userAgent?: string) {
    if (existingToken) {
      const session = await this.prisma.visitorSession.findUnique({ where: { tokenHash: sha256(existingToken) } });
      if (session && session.expiresAt > new Date()) {
        const expiresAt = new Date(Date.now() + VISITOR_TTL_MS);
        await this.prisma.visitorSession.update({ where: { id: session.id }, data: { expiresAt } });
        return { token: existingToken, sessionId: session.id, expiresAt };
      }
    }
    const token = randomToken();
    const expiresAt = new Date(Date.now() + VISITOR_TTL_MS);
    const session = await this.prisma.visitorSession.create({
      data: { tokenHash: sha256(token), expiresAt, userAgent },
    });
    return { token, sessionId: session.id, expiresAt };
  }

  async openConversationIds(visitorSessionId: string) {
    const rows = await this.prisma.conversation.findMany({
      where: { visitorSessionId, state: 'OPEN' },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  async visitorFromToken(token: string | undefined) {
    if (!token) return null;
    const session = await this.prisma.visitorSession.findUnique({ where: { tokenHash: sha256(token) } });
    if (!session || session.expiresAt <= new Date()) return null;
    return session;
  }

  async open(visitorSessionId: string, input: { locale: Locale; sourceUrl?: string; productId?: string }) {
    const existing = await this.prisma.conversation.findFirst({
      where: { visitorSessionId, state: 'OPEN' },
      orderBy: { updatedAt: 'desc' },
    });
    if (existing) {
      if (input.productId && existing.productId !== input.productId) {
        await this.prisma.conversation.update({
          where: { id: existing.id },
          data: { productId: input.productId, sourceUrl: input.sourceUrl },
        });
        const product = await this.prisma.product.findUnique({
          where: { id: input.productId },
          include: { translations: true },
        });
        const name = product?.translations.find((item) => item.locale === input.locale)?.name ?? product?.translations[0]?.name;
        if (name) {
          await this.append({
            conversationId: existing.id,
            authorType: 'SYSTEM',
            authorKey: 'system',
            body: input.locale === 'ar' ? `استفسار عن المنتج: ${name}` : `Product inquiry: ${name}`,
            clientMessageId: `product-${input.productId}-${existing.id}`,
          });
        }
      }
      return this.conversationForVisitor(existing.id, visitorSessionId);
    }
    const created = await this.prisma.conversation.create({
      data: {
        visitorSessionId,
        locale: input.locale,
        sourceUrl: input.sourceUrl,
        productId: input.productId,
      },
    });
    return this.conversationForVisitor(created.id, visitorSessionId);
  }

  async visitorMessages(conversationId: string, visitorSessionId: string, after = 0) {
    const conversation = await this.owned(conversationId, visitorSessionId);
    return { state: conversation.state, messages: await this.messages(conversationId, after) };
  }

  async visitorSend(conversationId: string, visitorSessionId: string, body: string, clientMessageId: string) {
    await this.limits.consume(`chat:${visitorSessionId}`, 30, 60);
    await this.owned(conversationId, visitorSessionId);
    return this.append({
      conversationId,
      authorType: 'VISITOR',
      authorKey: `visitor:${visitorSessionId}`,
      body,
      clientMessageId,
    });
  }

  async staffList(state?: 'OPEN' | 'CLOSED', q?: string, staffId?: string) {
    const conversations = await this.prisma.conversation.findMany({
      where: {
        state,
        ...(q
          ? {
              OR: [
                { messages: { some: { body: { contains: q, mode: 'insensitive' } } } },
                { product: { translations: { some: { name: { contains: q, mode: 'insensitive' } } } } },
              ],
            }
          : {}),
      },
      orderBy: { lastMessageAt: 'desc' },
      take: 100,
      include: {
        messages: { orderBy: { sequence: 'desc' }, take: 1 },
        reads: true,
        product: { include: { translations: true } },
      },
    });
    return conversations.map((conversation) => {
      const read = staffId ? conversation.reads.find((item) => item.participantKey === `staff:${staffId}`) : undefined;
      const productName = conversation.product?.translations.find((item) => item.locale === conversation.locale)?.name
        ?? conversation.product?.translations[0]?.name
        ?? null;
      return {
        id: conversation.id,
        state: conversation.state,
        locale: conversation.locale,
        sourceUrl: conversation.sourceUrl,
        productId: conversation.productId,
        productName,
        assignedUserId: conversation.assignedUserId,
        lastMessageAt: conversation.lastMessageAt,
        preview: conversation.messages[0]?.body ?? '',
        previewAuthor: conversation.messages[0]?.authorType ?? null,
        lastSequence: conversation.nextSequence,
        unread: Math.max(0, conversation.nextSequence - (read?.lastReadSequence ?? 0)),
      };
    });
  }

  async staffMessages(conversationId: string, after = 0) {
    const conversation = await this.prisma.conversation.findUnique({ where: { id: conversationId } });
    if (!conversation) throw new HttpException({ code: 'not_found', message: 'Not found' }, HttpStatus.NOT_FOUND);
    return { conversation, messages: await this.messages(conversationId, after) };
  }

  async staffSend(conversationId: string, userId: string, body: string, clientMessageId: string) {
    return this.append({
      conversationId,
      authorType: 'STAFF',
      authorKey: `staff:${userId}`,
      staffId: userId,
      body,
      clientMessageId,
    });
  }

  async patch(conversationId: string, input: { state?: 'OPEN' | 'CLOSED'; assignedUserId?: string | null }, actorId: string) {
    const previous = await this.prisma.conversation.findUnique({ where: { id: conversationId } });
    if (!previous) throw new HttpException({ code: 'not_found', message: 'Not found' }, HttpStatus.NOT_FOUND);
    const conversation = await this.prisma.conversation.update({
      where: { id: conversationId },
      data: {
        state: input.state,
        assignedUserId: input.assignedUserId,
      },
    });
    await this.prisma.auditLog.create({
      data: { actorId, action: 'chat.update', entityType: 'conversation', entityId: conversationId },
    });
    if (input.state === 'CLOSED' && previous.state !== 'CLOSED') {
      await this.append({
        conversationId,
        authorType: 'SYSTEM',
        authorKey: 'system',
        body: previous.locale === 'ar' ? 'أنهى الفريق المحادثة.' : 'The team ended this conversation.',
        clientMessageId: `ended-${conversationId}-${Date.now()}`,
      });
    }
    await this.publish({ type: 'conversation.updated', conversationId, state: conversation.state });
    return conversation;
  }

  async signalTyping(conversationId: string, authorType: 'VISITOR' | 'STAFF', active: boolean, visitorSessionId?: string) {
    if (authorType === 'VISITOR') {
      const conversation = await this.owned(conversationId, visitorSessionId ?? '');
      if (conversation.state !== 'OPEN') return;
    } else {
      const conversation = await this.prisma.conversation.findUnique({ where: { id: conversationId }, select: { state: true } });
      if (!conversation || conversation.state !== 'OPEN') return;
    }
    await this.publish({ type: 'typing', conversationId, authorType, active });
  }

  async markRead(conversationId: string, participantKey: string, sequence: number) {
    await this.prisma.conversationRead.upsert({
      where: { conversationId_participantKey: { conversationId, participantKey } },
      update: { lastReadSequence: sequence },
      create: { conversationId, participantKey, lastReadSequence: sequence },
    });
    await this.publish({ type: 'message.read', conversationId, participantKey, sequence });
  }

  private async owned(conversationId: string, visitorSessionId: string) {
    const conversation = await this.prisma.conversation.findFirst({ where: { id: conversationId, visitorSessionId } });
    if (!conversation) throw new HttpException({ code: 'not_found', message: 'Not found' }, HttpStatus.NOT_FOUND);
    return conversation;
  }

  private async messages(conversationId: string, after: number) {
    return this.prisma.chatMessage.findMany({
      where: { conversationId, sequence: { gt: after } },
      orderBy: { sequence: 'asc' },
      take: 100,
      select: { id: true, authorType: true, body: true, sequence: true, createdAt: true, clientMessageId: true },
    });
  }

  private async conversationForVisitor(id: string, visitorSessionId: string) {
    const conversation = await this.owned(id, visitorSessionId);
    const messages = await this.messages(id, 0);
    return { conversation, messages };
  }

  private async append(input: {
    conversationId: string;
    authorType: MessageAuthorType;
    authorKey: string;
    staffId?: string;
    body: string;
    clientMessageId: string;
  }) {
    try {
      const message = await this.prisma.$transaction(async (tx) => {
        const existing = await tx.chatMessage.findUnique({
          where: {
            conversationId_authorKey_clientMessageId: {
              conversationId: input.conversationId,
              authorKey: input.authorKey,
              clientMessageId: input.clientMessageId,
            },
          },
        });
        if (existing) return existing;
        const conversation = await tx.conversation.findUnique({ where: { id: input.conversationId } });
        if (!conversation) throw new HttpException({ code: 'not_found', message: 'Not found' }, HttpStatus.NOT_FOUND);
        if (conversation.state !== 'OPEN' && input.authorType !== 'SYSTEM') {
          throw new HttpException({ code: 'conflict', message: 'Conversation is closed' }, HttpStatus.CONFLICT);
        }
        const updated = await tx.conversation.update({
          where: { id: input.conversationId },
          data: { nextSequence: { increment: 1 }, lastMessageAt: new Date() },
        });
        const created = await tx.chatMessage.create({
          data: {
            conversationId: input.conversationId,
            authorType: input.authorType,
            authorKey: input.authorKey,
            staffId: input.staffId,
            body: input.body,
            clientMessageId: input.clientMessageId,
            sequence: updated.nextSequence,
          },
        });
        await tx.outboxEvent.create({
          data: { type: 'chat.message', payload: { conversationId: input.conversationId, messageId: created.id } },
        });
        return created;
      });
      await this.publish({
        type: 'message.created',
        conversationId: message.conversationId,
        messageId: message.id,
        message: {
          id: message.id,
          body: message.body,
          authorType: message.authorType,
          sequence: message.sequence,
          createdAt: message.createdAt,
          clientMessageId: message.clientMessageId,
        },
      });
      return message;
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === 'P2002') {
        const existing = await this.prisma.chatMessage.findUnique({
          where: {
            conversationId_authorKey_clientMessageId: {
              conversationId: input.conversationId,
              authorKey: input.authorKey,
              clientMessageId: input.clientMessageId,
            },
          },
        });
        if (existing) return existing;
      }
      throw error;
    }
  }

  private async publish(payload: RealtimeEvent) {
    if (payload.conversationId && !payload.visitorSessionId) {
      const conversation = await this.prisma.conversation.findUnique({
        where: { id: payload.conversationId },
        select: { visitorSessionId: true },
      });
      payload = { ...payload, visitorSessionId: conversation?.visitorSessionId };
    }
    this.realtime.fanout(payload);
  }
}
