import { HttpException } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayConnection,
  type OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { allowedOrigin, readCookie, STAFF_COOKIE, VISITOR_COOKIE } from '../../common/staff.js';
import { sha256 } from '../../common/crypto.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { hasPermissions } from '@alsakr/contracts';
import { ChatService } from './chat.service.js';
import { PresenceService } from '../presence/presence.service.js';
import { RealtimeService } from './realtime.service.js';

@WebSocketGateway({ namespace: 'visitor', cors: { origin: true, credentials: true } })
export class VisitorGateway implements OnGatewayConnection {
  @WebSocketServer() server!: Server;

  constructor(
    private readonly chat: ChatService,
    private readonly presence: PresenceService,
    private readonly realtime: RealtimeService,
  ) {}

  afterInit(): void {
    this.presence.changes.on('changed', (status: string) => {
      this.server?.emit('presence.changed', { status });
    });
    this.realtime.on((event) => {
      const rooms = [
        event.conversationId ? `conversation:${event.conversationId}` : '',
        event.visitorSessionId ? `visitor:${event.visitorSessionId}` : '',
      ].filter(Boolean);
      if (!this.server || rooms.length === 0) return;
      this.server.to(rooms).emit(event.type, event);
    });
  }

  async handleConnection(socket: Socket): Promise<void> {
    if (!allowedOrigin(socket.handshake.headers.origin)) {
      socket.disconnect(true);
      return;
    }
    const token = readCookie(socket.handshake.headers.cookie, VISITOR_COOKIE);
    const session = await this.chat.visitorFromToken(token);
    if (!session) {
      socket.disconnect(true);
      return;
    }
    socket.data.visitorSessionId = session.id;
    await socket.join(`visitor:${session.id}`);
    const openConversations = await this.chat.openConversationIds(session.id);
    await Promise.all(openConversations.map((id) => socket.join(`conversation:${id}`)));
    socket.emit('presence.snapshot', { status: await this.presence.snapshot() });
  }

  @SubscribeMessage('conversation.join')
  async join(@ConnectedSocket() socket: Socket, @MessageBody() body: { conversationId?: string }) {
    if (!body?.conversationId) return { error: 'invalid' };
    try {
      const thread = await this.chat.visitorMessages(body.conversationId, socket.data.visitorSessionId as string, 0);
      await socket.join(`conversation:${body.conversationId}`);
      return { state: thread.state, messages: thread.messages };
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'failed' };
    }
  }

  @SubscribeMessage('message.send')
  async send(
    @ConnectedSocket() socket: Socket,
    @MessageBody() body: { conversationId?: string; body?: string; clientMessageId?: string },
  ) {
    if (!body.conversationId || !body.body || !body.clientMessageId) return { error: 'invalid' };
    try {
      const message = await this.chat.visitorSend(
        body.conversationId,
        socket.data.visitorSessionId as string,
        body.body,
        body.clientMessageId,
      );
      await socket.join(`conversation:${body.conversationId}`);
      return {
        id: message.id,
        body: message.body,
        authorType: message.authorType,
        sequence: message.sequence,
        createdAt: message.createdAt,
        clientMessageId: message.clientMessageId,
      };
    } catch (error) {
      return { error: socketError(error) };
    }
  }

  @SubscribeMessage('typing')
  async typing(@ConnectedSocket() socket: Socket, @MessageBody() body: { conversationId?: string; active?: boolean }) {
    if (!body.conversationId) return { error: 'invalid' };
    const now = Date.now();
    if (body.active && now - Number(socket.data.typingAt ?? 0) < 700) return { ok: true };
    socket.data.typingAt = now;
    try {
      await this.chat.signalTyping(body.conversationId, 'VISITOR', !!body.active, socket.data.visitorSessionId as string);
    } catch {
      return { error: 'invalid' };
    }
    return { ok: true };
  }
}

@WebSocketGateway({ namespace: 'staff', cors: { origin: true, credentials: true } })
export class StaffGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server!: Server;

  constructor(
    private readonly prisma: PrismaService,
    private readonly chat: ChatService,
    private readonly presence: PresenceService,
    private readonly realtime: RealtimeService,
  ) {}

  afterInit(): void {
    this.realtime.on((event) => {
      if (event.conversationId) this.server?.to('staff:inbox').emit(event.type, event);
    });
    this.presence.changes.on('revoke', (userId: string) => {
      void this.server?.fetchSockets().then((sockets) => {
        for (const socket of sockets) {
          if (socket.data.userId === userId) socket.disconnect(true);
        }
      });
    });
  }

  async handleConnection(socket: Socket): Promise<void> {
    if (!allowedOrigin(socket.handshake.headers.origin)) {
      socket.disconnect(true);
      return;
    }
    const token = readCookie(socket.handshake.headers.cookie, STAFF_COOKIE);
    if (!token) {
      socket.disconnect(true);
      return;
    }
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: sha256(token) },
      include: { user: { include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } } } },
    });
    if (!session || session.revokedAt || session.expiresAt <= new Date() || session.user.status !== 'ACTIVE') {
      socket.disconnect(true);
      return;
    }
    const permissions = session.user.roles.flatMap((entry) => entry.role.permissions.map((item) => item.permission.key));
    socket.data.userId = session.user.id;
    socket.data.permissions = permissions;
    if (hasPermissions(permissions, ['chat.view'])) await socket.join('staff:inbox');
    if (hasPermissions(permissions, ['chat.reply'])) {
      await this.presence.register(session.user.id, socket.id);
      const timer = setInterval(() => {
        void this.presence.heartbeat(session.user.id, socket.id);
      }, 15000);
      socket.data.heartbeat = timer;
    }
    socket.emit('presence.snapshot', { status: await this.presence.snapshot() });
  }

  async handleDisconnect(socket: Socket): Promise<void> {
    const timer = socket.data.heartbeat as NodeJS.Timeout | undefined;
    if (timer) clearInterval(timer);
    const userId = socket.data.userId as string | undefined;
    if (userId) await this.presence.disconnect(userId, socket.id);
  }

  @SubscribeMessage('presence.heartbeat')
  async heartbeat(@ConnectedSocket() socket: Socket) {
    const userId = socket.data.userId as string | undefined;
    if (userId) await this.presence.heartbeat(userId, socket.id);
    return { ok: true };
  }

  @SubscribeMessage('conversation.join')
  async join(@ConnectedSocket() socket: Socket, @MessageBody() body: { conversationId?: string }) {
    if (!hasPermissions((socket.data.permissions as string[]) ?? [], ['chat.view']) || !body.conversationId) return { error: 'forbidden' };
    await socket.join(`conversation:${body.conversationId}`);
    return this.chat.staffMessages(body.conversationId, 0);
  }

  @SubscribeMessage('message.send')
  async send(
    @ConnectedSocket() socket: Socket,
    @MessageBody() body: { conversationId?: string; body?: string; clientMessageId?: string },
  ) {
    if (!hasPermissions((socket.data.permissions as string[]) ?? [], ['chat.reply'])) return { error: 'forbidden' };
    if (!body.conversationId || !body.body || !body.clientMessageId || !socket.data.userId) return { error: 'invalid' };
    try {
      const message = await this.chat.staffSend(body.conversationId, socket.data.userId as string, body.body, body.clientMessageId);
      return {
        id: message.id,
        body: message.body,
        authorType: message.authorType,
        sequence: message.sequence,
        createdAt: message.createdAt,
        clientMessageId: message.clientMessageId,
      };
    } catch (error) {
      return { error: socketError(error) };
    }
  }

  @SubscribeMessage('typing')
  async typing(@ConnectedSocket() socket: Socket, @MessageBody() body: { conversationId?: string; active?: boolean }) {
    if (!hasPermissions((socket.data.permissions as string[]) ?? [], ['chat.reply'])) return { error: 'forbidden' };
    if (!body.conversationId) return { error: 'invalid' };
    const now = Date.now();
    if (body.active && now - Number(socket.data.typingAt ?? 0) < 700) return { ok: true };
    socket.data.typingAt = now;
    try {
      await this.chat.signalTyping(body.conversationId, 'STAFF', !!body.active);
    } catch {
      return { error: 'invalid' };
    }
    return { ok: true };
  }
}

function socketError(error: unknown): string {
  if (error instanceof HttpException) {
    const response = error.getResponse();
    if (typeof response === 'object' && response && 'code' in response) return String(response.code);
  }
  return 'failed';
}
