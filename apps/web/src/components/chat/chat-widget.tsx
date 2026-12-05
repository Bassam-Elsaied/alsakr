'use client';

import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { Clock3, MessageCircle, Send, X } from 'lucide-react';
import { BrandMark } from '@/components/public/brand-mark';
import type { Settings } from '@/lib/api';

type Status = 'online' | 'offline' | 'unknown';
type ChatMessage = { id: string; body: string; authorType: string; sequence: number; clientMessageId?: string | null };
type ChatThreadPayload = { state?: string; messages?: ChatMessage[] };

const dayNames = {
  ar: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

function formatMinute(value: number) {
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
}

function readThread(payload: ChatMessage[] | ChatThreadPayload | null): { state: string; messages: ChatMessage[] } {
  if (Array.isArray(payload)) return { state: 'OPEN', messages: payload };
  return {
    state: payload?.state ?? 'OPEN',
    messages: Array.isArray(payload?.messages) ? payload.messages : [],
  };
}

function bubbleClass(authorType: string) {
  if (authorType === 'STAFF') return 'bubble-staff';
  if (authorType === 'SYSTEM') return 'bubble-system';
  return 'bubble-visitor';
}

export function ChatWidget({ locale, settings }: { locale: 'ar' | 'en'; settings: Settings | null }) {
  const dockRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<Socket | null>(null);
  const conversationIdRef = useRef<string | null>(null);
  const leavingRef = useRef(false);
  const activityRef = useRef(0);
  const knownIds = useRef(new Set<string>());
  const typingPulse = useRef<{ active: boolean; lastSent: number; timer?: number }>({ active: false, lastSent: 0 });
  const openingChat = useRef(false);
  const mergeRef = useRef<(message: ChatMessage) => void>(() => undefined);
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [status, setStatus] = useState<Status>('unknown');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [ended, setEnded] = useState(false);
  const [staffTyping, setStaffTyping] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [unread, setUnread] = useState(0);
  const copy = locale === 'ar'
    ? { open: 'فتح المحادثة', online: 'متاح الآن', offline: 'غير متاح حالياً', unknown: 'جارٍ التحقق من الاتصال', send: 'إرسال', placeholder: 'اكتب رسالتك', close: 'إغلاق', ended: 'أنهى الفريق المحادثة. اكتب رسالة لبدء محادثة جديدة.', again: 'اكتب لبدء محادثة جديدة', typing: 'يكتب الآن' }
    : { open: 'Open chat', online: 'Online', offline: 'Currently offline', unknown: 'Checking connection', send: 'Send', placeholder: 'Write a message', close: 'Close', ended: 'The team ended this chat. Write a message to start a new one.', again: 'Write to start a new chat', typing: 'Typing' };

  function markSeen(next: ChatMessage[]) {
    const staffCount = next.filter((item) => item.authorType === 'STAFF').length;
    sessionStorage.setItem('alsakr-chat-seen', String(staffCount));
    setUnread(0);
  }

  function rememberUnread(next: ChatMessage[]) {
    const visible = sessionStorage.getItem('alsakr-chat-open') === 'open';
    if (visible) {
      markSeen(next);
      return;
    }
    const staffCount = next.filter((item) => item.authorType === 'STAFF').length;
    const seen = Number(sessionStorage.getItem('alsakr-chat-seen') ?? '0');
    setUnread(Math.max(0, staffCount - seen));
  }

  function applyThread(id: string, payload: ChatMessage[] | ChatThreadPayload | null) {
    const thread = readThread(payload);
    for (const item of thread.messages) knownIds.current.add(item.id);
    setMessages((current) => {
      const pending = current.filter((item) => item.clientMessageId && item.id === item.clientMessageId && !thread.messages.some((row) => row.id === item.id || row.clientMessageId === item.clientMessageId));
      return [...thread.messages, ...pending];
    });
    if (thread.state === 'CLOSED') {
      conversationIdRef.current = null;
      sessionStorage.removeItem('alsakr-conversation');
      setEnded(true);
      setUnread(0);
      return;
    }
    conversationIdRef.current = id;
    sessionStorage.setItem('alsakr-conversation', id);
    setEnded(false);
    rememberUnread(thread.messages);
  }

  function joinConversation(id: string) {
    const socket = socketRef.current;
    if (!socket?.connected) return Promise.resolve();
    return socket.timeout(4000).emitWithAck('conversation.join', { conversationId: id }).catch(() => undefined);
  }

  useEffect(() => {
    setOpen(sessionStorage.getItem('alsakr-chat-open') === 'open');
  }, []);

  function closeChat() {
    if (!open || leavingRef.current) return;
    leavingRef.current = true;
    setLeaving(true);
    sessionStorage.setItem('alsakr-chat-open', 'closed');
    window.setTimeout(() => {
      leavingRef.current = false;
      setLeaving(false);
      setOpen(false);
    }, 240);
  }

  function openChat() {
    leavingRef.current = false;
    setLeaving(false);
    setOpen(true);
    sessionStorage.setItem('alsakr-chat-open', 'open');
    markSeen(messages);
  }

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      const dock = dockRef.current;
      if (!dock || dock.contains(event.target as Node)) return;
      closeChat();
    }
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  useEffect(() => {
    const node = streamRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, open, sending, ended, staffTyping]);

  useEffect(() => {
    let socket: Socket | undefined;
    let cancelled = false;
    let typingTimer = 0;
    const origin = process.env.NEXT_PUBLIC_REALTIME_ORIGIN ?? '';
    async function start() {
      await fetch('/api/v1/public/chat/session', { method: 'POST', credentials: 'include' });
      if (cancelled) return;
      const statusResponse = await fetch('/api/v1/public/chat/status', { cache: 'no-store' });
      if (statusResponse.ok) {
        const payload = (await statusResponse.json()) as { status: Status };
        if (!cancelled) setStatus(payload.status);
      } else if (!cancelled) setStatus('unknown');
      const savedId = sessionStorage.getItem('alsakr-conversation');
      if (savedId) {
        const stamp = activityRef.current;
        const history = await fetch(`/api/v1/public/chat/conversations/${savedId}/messages`, { credentials: 'include' });
        if (!cancelled && activityRef.current === stamp && history.ok) applyThread(savedId, (await history.json()) as ChatThreadPayload);
        else if (!cancelled && activityRef.current === stamp && (history.status === 404 || history.status === 401)) sessionStorage.removeItem('alsakr-conversation');
      }
      if (cancelled) return;
      socket = io(`${origin}/visitor`, { path: '/socket.io', withCredentials: true, transports: ['websocket', 'polling'] });
      socketRef.current = socket;
      socket.on('connect', () => {
        const id = conversationIdRef.current;
        if (id) socket?.emit('conversation.join', { conversationId: id });
      });
      socket.on('presence.snapshot', (payload: { status: Status }) => setStatus(payload.status));
      socket.on('presence.changed', (payload: { status: Status }) => setStatus(payload.status));
      socket.on('connect_error', () => setStatus('unknown'));
      socket.on('typing', (event: { conversationId?: string; authorType?: string; active?: boolean }) => {
        if (event.authorType !== 'STAFF' || !event.conversationId || event.conversationId !== conversationIdRef.current) return;
        window.clearTimeout(typingTimer);
        if (!event.active) {
          setStaffTyping(false);
          return;
        }
        setStaffTyping(true);
        typingTimer = window.setTimeout(() => setStaffTyping(false), 2800);
      });
      socket.on('message.created', async (event: { conversationId?: string; message?: ChatMessage }) => {
        const currentId = conversationIdRef.current;
        if (!event.conversationId || !currentId || event.conversationId !== currentId) return;
        if (event.message?.id && event.message.body) {
          mergeRef.current(event.message);
          return;
        }
        const history = await fetch(`/api/v1/public/chat/conversations/${event.conversationId}/messages`, { credentials: 'include' });
        if (!history.ok || cancelled) return;
        applyThread(event.conversationId, (await history.json()) as ChatThreadPayload);
      });
      socket.on('conversation.updated', async (event: { conversationId?: string; state?: string }) => {
        const currentId = conversationIdRef.current;
        if (event.state !== 'CLOSED' || !event.conversationId || event.conversationId !== currentId) return;
        const history = await fetch(`/api/v1/public/chat/conversations/${event.conversationId}/messages`, { credentials: 'include' });
        if (cancelled) return;
        if (history.ok) applyThread(event.conversationId, (await history.json()) as ChatThreadPayload);
        else {
          conversationIdRef.current = null;
          sessionStorage.removeItem('alsakr-conversation');
          setEnded(true);
        }
      });
    }
    void start();
    return () => {
      cancelled = true;
      window.clearTimeout(typingTimer);
      socket?.disconnect();
      if (socketRef.current === socket) socketRef.current = null;
    };
  }, []);

  async function ensureConversation(productId?: string) {
    activityRef.current += 1;
    const response = await fetch('/api/v1/public/chat/conversations', {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ locale, sourceUrl: window.location.href, productId }),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { conversation: { id: string; state?: string }; messages: ChatMessage[] };
    applyThread(payload.conversation.id, { state: payload.conversation.state ?? 'OPEN', messages: payload.messages });
    await joinConversation(payload.conversation.id);
    return payload.conversation.id;
  }

  const openChatRef = useRef(openChat);
  const ensureRef = useRef(ensureConversation);
  openChatRef.current = openChat;
  ensureRef.current = ensureConversation;

  useEffect(() => {
    const onInquiry = (event: Event) => {
      const detail = (event as CustomEvent<{ productId?: string }>).detail;
      openChatRef.current();
      void ensureRef.current(detail?.productId);
    };
    window.addEventListener('alsakr:inquire', onInquiry);
    return () => window.removeEventListener('alsakr:inquire', onInquiry);
  }, []);

  function mergeMessage(message: ChatMessage) {
    const fresh = !knownIds.current.has(message.id);
    knownIds.current.add(message.id);
    setMessages((current) => {
      const index = current.findIndex((item) => item.id === message.id || (message.clientMessageId && item.clientMessageId === message.clientMessageId));
      if (index === -1) return [...current, message];
      const next = current.slice();
      next[index] = { ...current[index], ...message, clientMessageId: message.clientMessageId ?? current[index]?.clientMessageId };
      return next;
    });
    if (message.authorType === 'STAFF') setStaffTyping(false);
    if (fresh && message.authorType === 'STAFF') {
      const visible = sessionStorage.getItem('alsakr-chat-open') === 'open';
      if (visible) {
        const seen = Number(sessionStorage.getItem('alsakr-chat-seen') ?? '0') + 1;
        sessionStorage.setItem('alsakr-chat-seen', String(seen));
        setUnread(0);
      } else setUnread((count) => count + 1);
    }
  }
  mergeRef.current = mergeMessage;

  function emitTyping(active: boolean) {
    const id = conversationIdRef.current;
    const socket = socketRef.current;
    if (!id || !socket?.connected) return;
    socket.emit('typing', { conversationId: id, active });
  }

  function noteTyping(hasText: boolean) {
    const now = Date.now();
    window.clearTimeout(typingPulse.current.timer);
    if (!hasText) {
      if (typingPulse.current.active) {
        typingPulse.current.active = false;
        emitTyping(false);
      }
      return;
    }
    if (!typingPulse.current.active || now - typingPulse.current.lastSent > 1000) {
      typingPulse.current.active = true;
      typingPulse.current.lastSent = now;
      emitTyping(true);
    }
    if (!conversationIdRef.current && !ended && !openingChat.current) {
      openingChat.current = true;
      void ensureConversation().finally(() => {
        openingChat.current = false;
        if (typingPulse.current.active) emitTyping(true);
      });
    }
    typingPulse.current.timer = window.setTimeout(() => {
      typingPulse.current.active = false;
      emitTyping(false);
    }, 1400);
  }

  async function send() {
    const body = draft.trim();
    if (!body || sending) return;
    noteTyping(false);
    setDraft('');
    setSending(true);
    activityRef.current += 1;
    let id = conversationIdRef.current;
    if (!id || ended) {
      setEnded(false);
      if (ended) setMessages([]);
      conversationIdRef.current = null;
      id = await ensureConversation();
    }
    if (!id) {
      setSending(false);
      setDraft(body);
      return;
    }
    const clientMessageId = crypto.randomUUID();
    mergeMessage({ id: clientMessageId, body, authorType: 'VISITOR', sequence: 0, clientMessageId });
    await joinConversation(id);
    const socket = socketRef.current;
    if (socket?.connected) {
      try {
        const ack = (await socket.timeout(4000).emitWithAck('message.send', { conversationId: id, body, clientMessageId })) as ChatMessage & { error?: string };
        if (ack?.error === 'conflict') {
          setSending(false);
          knownIds.current.delete(clientMessageId);
          setMessages((current) => current.filter((item) => item.clientMessageId !== clientMessageId));
          conversationIdRef.current = null;
          sessionStorage.removeItem('alsakr-conversation');
          setEnded(true);
          setDraft(body);
          return;
        }
        if (ack?.id) {
          mergeMessage({ ...ack, body: ack.body || body, authorType: ack.authorType || 'VISITOR', clientMessageId });
          setSending(false);
          return;
        }
      } catch {
        // The HTTP request below still stores the message.
      }
    }
    const response = await fetch(`/api/v1/public/chat/conversations/${id}/messages`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ body, clientMessageId }),
    });
    setSending(false);
    if (response.status === 409) {
      knownIds.current.delete(clientMessageId);
      setMessages((current) => current.filter((item) => item.clientMessageId !== clientMessageId));
      conversationIdRef.current = null;
      sessionStorage.removeItem('alsakr-conversation');
      setEnded(true);
      setDraft(body);
      return;
    }
    if (!response.ok) {
      knownIds.current.delete(clientMessageId);
      setMessages((current) => current.filter((item) => item.id !== clientMessageId));
      setDraft(body);
      return;
    }
    mergeMessage((await response.json()) as ChatMessage);
  }

  const label = status === 'online' ? copy.online : status === 'offline' ? copy.offline : copy.unknown;
  const hours = (settings?.hours ?? []).filter((row) => row.weekday >= 0);
  return (
    <div className="chat-dock" ref={dockRef}>
      {open ? (
        <section className={`chat-panel${leaving ? ' is-leaving' : ''}`} aria-label={copy.open}>
          <header className="chat-head">
            <span className="chat-avatar"><BrandMark variant="gold" alt="" /></span>
            <div>
              <strong>ALSAKR</strong>
              <p>
                <span className={`status-dot ${status === 'online' ? 'is-online' : status === 'offline' ? 'is-offline' : ''}`} />
                {' '}
                {label}
              </p>
            </div>
            <div className="chat-tools">
              <button type="button" aria-label={copy.close} title={copy.close} onClick={closeChat}>
                <X className="icon" aria-hidden="true" />
              </button>
            </div>
          </header>
          <div className="chat-stream" ref={streamRef}>
            {status !== 'online' ? (
              <div className="offline-card">
                {settings?.offlineMessage ? <p>{settings.offlineMessage}</p> : null}
                {hours.map((row) => (
                  <p key={row.weekday} className="channel">
                    <Clock3 className="icon icon-sm" aria-hidden="true" />
                    <span>
                      {dayNames[locale][row.weekday] ?? row.weekday}
                      {': '}
                      {row.closed || row.startMinute == null || row.endMinute == null
                        ? locale === 'ar' ? 'مغلق' : 'Closed'
                        : `${formatMinute(row.startMinute)}–${formatMinute(row.endMinute)}`}
                    </span>
                  </p>
                ))}
                {settings?.channels.map((channel) => (
                  <p key={`${channel.kind}-${channel.value}`}>{channel.kind}: {channel.value}</p>
                ))}
              </div>
            ) : null}
            {settings?.greeting ? <p className="offline-card">{settings.greeting}</p> : null}
            {messages.map((message) => (
              <p key={message.id} className={`bubble ${bubbleClass(message.authorType)}`}>{message.body}</p>
            ))}
            {staffTyping ? (
              <p className="typing-cue" role="status">
                <span className="typing-dots" aria-hidden="true"><i /><i /><i /></span>
                {copy.typing}
              </p>
            ) : null}
            {ended ? <p className="chat-ended">{copy.ended}</p> : null}
          </div>
          <form className="chat-form" onSubmit={(event) => { event.preventDefault(); void send(); }}>
            <input className="input" value={draft} aria-label={ended ? copy.again : copy.placeholder} placeholder={ended ? copy.again : copy.placeholder} onChange={(event) => { const value = event.target.value; setDraft(value); noteTyping(value.trim().length > 0); }} />
            <button className="icon-btn" type="submit" aria-label={copy.send} title={copy.send} disabled={sending}>
              <Send className="icon" aria-hidden="true" />
            </button>
          </form>
        </section>
      ) : null}
      <button
        className={`chat-launcher${open && !leaving ? ' is-open' : ''}`}
        type="button"
        aria-label={open ? copy.close : copy.open}
        aria-expanded={open}
        title={open ? copy.close : copy.open}
        onClick={() => {
          if (open) closeChat();
          else openChat();
        }}
      >
        <MessageCircle className="icon icon-lg" aria-hidden="true" />
        {unread > 0 ? <span className="chat-badge">{unread}</span> : null}
      </button>
    </div>
  );
}

export function inquire(productId: string) {
  window.dispatchEvent(new CustomEvent('alsakr:inquire', { detail: { productId } }));
}
