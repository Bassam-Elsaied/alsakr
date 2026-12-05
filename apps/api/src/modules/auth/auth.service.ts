import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { Secret, TOTP } from 'otpauth';
import type { Response } from 'express';
import { env } from '../../env.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { decryptSecret, encryptSecret, randomToken, sha256 } from '../../common/crypto.js';
import { clearStaffCookies, setStaffCookies } from '../../common/staff.js';
import { hashPassword, verifyPassword } from './passwords.js';
import { RateLimitService } from '../../security/rate-limit.service.js';

const GENERIC = 'The email or password is incorrect';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly limits: RateLimitService,
  ) {}

  async login(input: { email: string; password: string; totp?: string }, ip: string, response: Response) {
    await this.limits.consume(`login:${ip}`, 5, 15 * 60);
    const email = input.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
    });
    const valid = user ? await verifyPassword(user.passwordHash, input.password) : false;
    if (!user || !valid || user.status !== 'ACTIVE') {
      throw new HttpException({ code: 'unauthenticated', message: GENERIC }, HttpStatus.UNAUTHORIZED);
    }
    if (user.mfaEnabled) {
      if (!input.totp || !(await this.verifyTotp(user.id, input.totp))) {
        throw new HttpException({ code: 'mfa_required', message: 'Authentication code required' }, HttpStatus.UNAUTHORIZED);
      }
    }
    await this.prisma.session.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
    const token = randomToken();
    const csrf = randomToken();
    const now = new Date();
    await this.prisma.session.create({
      data: {
        userId: user.id,
        tokenHash: sha256(token),
        csrfTokenHash: sha256(csrf),
        expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
        idleExpiresAt: new Date(now.getTime() + 8 * 60 * 60 * 1000),
        ip,
      },
    });
    setStaffCookies(response, token, csrf);
    await this.audit.record({ actorId: user.id, action: 'auth.login', entityType: 'user', entityId: user.id });
    return this.profile(user.id);
  }

  async logout(sessionId: string | undefined, response: Response) {
    if (sessionId) {
      await this.prisma.session.update({ where: { id: sessionId }, data: { revokedAt: new Date() } });
    }
    clearStaffCookies(response);
    return { ok: true };
  }

  async profile(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
    });
    const permissions = [
      ...new Set(user.roles.flatMap((entry) => entry.role.permissions.map((item) => item.permission.key))),
    ];
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      status: user.status,
      availabilityPreference: user.availabilityPreference,
      mfaEnabled: user.mfaEnabled,
      roles: user.roles.map((entry) => entry.role.key),
      permissions,
      mfaEnrollmentRequired:
        env().MFA_REQUIRED_FOR_PRIVILEGED &&
        !user.mfaEnabled &&
        user.roles.some((entry) => entry.role.key === 'owner' || entry.role.key === 'admin'),
    };
  }

  async forgot(email: string, ip: string) {
    await this.limits.consume(`reset:${ip}`, 5, 60 * 60);
    const user = await this.prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (user && user.status === 'ACTIVE' && env().SMTP_HOST) {
      const token = randomToken();
      await this.prisma.passwordReset.create({
        data: {
          userId: user.id,
          tokenHash: sha256(token),
          expiresAt: new Date(Date.now() + 30 * 60 * 1000),
        },
      });
      await this.prisma.outboxEvent.create({
        data: {
          type: 'mail.password-reset',
          payload: { email: user.email, token },
        },
      });
    }
    return { ok: true };
  }

  async reset(token: string, password: string) {
    const row = await this.prisma.passwordReset.findUnique({ where: { tokenHash: sha256(token) } });
    if (!row || row.usedAt || row.expiresAt < new Date()) {
      throw new HttpException({ code: 'validation_error', message: 'Reset link is invalid' }, HttpStatus.UNPROCESSABLE_ENTITY);
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: row.userId }, data: { passwordHash: await hashPassword(password) } });
      await tx.passwordReset.update({ where: { id: row.id }, data: { usedAt: new Date() } });
      await tx.session.updateMany({ where: { userId: row.userId, revokedAt: null }, data: { revokedAt: new Date() } });
      await this.audit.record({ actorId: row.userId, action: 'auth.password-reset', entityType: 'user', entityId: row.userId }, tx);
    });
    return { ok: true };
  }

  async beginMfa(userId: string, email: string) {
    const secret = new Secret({ size: 20 });
    await this.prisma.mfaSecret.upsert({
      where: { userId },
      update: { secretEnc: encryptSecret(secret.base32, env().SESSION_SECRET), enabledAt: null },
      create: { userId, secretEnc: encryptSecret(secret.base32, env().SESSION_SECRET) },
    });
    const totp = new TOTP({ issuer: 'ALSAKR', label: email, algorithm: 'SHA1', digits: 6, period: 30, secret });
    return { otpauthUrl: totp.toString(), secret: secret.base32 };
  }

  async confirmMfa(userId: string, code: string, sessionId?: string) {
    if (!(await this.verifyTotp(userId, code, false))) {
      throw new HttpException({ code: 'validation_error', message: 'Authentication code was rejected' }, HttpStatus.UNPROCESSABLE_ENTITY);
    }
    const codes = Array.from({ length: 8 }, () => randomToken(9));
    await this.prisma.$transaction(async (tx) => {
      await tx.mfaSecret.update({ where: { userId }, data: { enabledAt: new Date() } });
      await tx.user.update({ where: { id: userId }, data: { mfaEnabled: true } });
      await tx.recoveryCode.deleteMany({ where: { userId } });
      await tx.recoveryCode.createMany({
        data: codes.map((item) => ({ userId, codeHash: sha256(item) })),
      });
      await tx.session.updateMany({
        where: { userId, revokedAt: null, ...(sessionId ? { NOT: { id: sessionId } } : {}) },
        data: { revokedAt: new Date() },
      });
      await this.audit.record({ actorId: userId, action: 'auth.mfa-enabled', entityType: 'user', entityId: userId }, tx);
    });
    return { recoveryCodes: codes };
  }

  private async verifyTotp(userId: string, code: string, requireEnabled = true): Promise<boolean> {
    const row = await this.prisma.mfaSecret.findUnique({ where: { userId } });
    if (!row || (requireEnabled && !row.enabledAt)) {
      const recovery = await this.prisma.recoveryCode.findFirst({
        where: { userId, codeHash: sha256(code), usedAt: null },
      });
      if (!recovery) return false;
      await this.prisma.recoveryCode.update({ where: { id: recovery.id }, data: { usedAt: new Date() } });
      return true;
    }
    const secret = Secret.fromBase32(decryptSecret(row.secretEnc, env().SESSION_SECRET));
    const totp = new TOTP({ issuer: 'ALSAKR', algorithm: 'SHA1', digits: 6, period: 30, secret });
    const delta = totp.validate({ token: code, window: 1 });
    if (delta !== null) return true;
    const recovery = await this.prisma.recoveryCode.findFirst({
      where: { userId, codeHash: sha256(code), usedAt: null },
    });
    if (!recovery) return false;
    await this.prisma.recoveryCode.update({ where: { id: recovery.id }, data: { usedAt: new Date() } });
    return true;
  }
}
