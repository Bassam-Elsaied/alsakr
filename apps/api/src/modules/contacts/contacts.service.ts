import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { turnstileConfigured } from '@alsakr/config';
import type { Locale } from '@alsakr/contracts';
import { env } from '../../env.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { sha256 } from '../../common/crypto.js';
import { RateLimitService } from '../../security/rate-limit.service.js';

type ContactInput = {
  name: string;
  contactMethod: string;
  subject: string;
  body: string;
  locale: Locale;
  companyWebsite?: string;
  turnstileToken?: string;
};

@Injectable()
export class ContactsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly limits: RateLimitService,
  ) {}

  async create(input: ContactInput, ip: string) {
    if (input.companyWebsite) return { ok: true };
    await this.limits.consume(`contact:${ip || 'unknown'}`, 5, 60 * 60);
    const current = env();
    if (turnstileConfigured(current)) {
      const passed = await verifyTurnstile(input.turnstileToken, current.TURNSTILE_SECRET ?? '', ip);
      if (!passed) {
        throw new HttpException({ code: 'validation_error', message: 'Spam check failed' }, HttpStatus.UNPROCESSABLE_ENTITY);
      }
    }
    await this.prisma.contactMessage.create({
      data: {
        name: input.name,
        contactMethod: input.contactMethod,
        subject: input.subject,
        body: input.body,
        locale: input.locale,
        ipHash: ip ? sha256(ip) : null,
      },
    });
    return { ok: true };
  }

  async list(page: number, pageSize: number, status?: string) {
    const where = status ? { status: status as 'NEW' | 'READ' | 'ARCHIVED' } : {};
    const [total, items] = await Promise.all([
      this.prisma.contactMessage.count({ where }),
      this.prisma.contactMessage.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return { items, page, pageSize, total };
  }

  async updateStatus(id: string, status: 'NEW' | 'READ' | 'ARCHIVED', actorId: string) {
    return this.prisma.contactMessage.update({
      where: { id },
      data: {
        status,
        handledById: actorId,
        handledAt: new Date(),
      },
    });
  }

  async remove(id: string) {
    const existing = await this.prisma.contactMessage.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new HttpException({ code: 'not_found', message: 'Message not found' }, HttpStatus.NOT_FOUND);
    await this.prisma.contactMessage.delete({ where: { id } });
    return { ok: true };
  }
}

async function verifyTurnstile(token: string | undefined, secret: string, ip: string): Promise<boolean> {
  if (!token) return false;
  const body = new URLSearchParams({ secret, response: token, remoteip: ip });
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body,
  });
  if (!response.ok) return false;
  const payload = (await response.json()) as { success?: boolean };
  return payload.success === true;
}
