import 'reflect-metadata';
import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
  createParamDecorator,
} from '@nestjs/common';
import { hasPermissions } from '@alsakr/contracts';
import type { Request, Response } from 'express';
import { env } from '../env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { sha256 } from './crypto.js';

export const STAFF_COOKIE = 'alsakr_staff';
export const VISITOR_COOKIE = 'alsakr_visitor';
export const CSRF_COOKIE = 'alsakr_csrf';
const PERMISSIONS_KEY = 'permissions';
const STAFF_KEY = 'staff';

export const RequirePermissions = (...permissions: string[]) => SetMetadata(PERMISSIONS_KEY, permissions);
export const Staff = () => SetMetadata(STAFF_KEY, true);

export type StaffContext = {
  id: string;
  email: string;
  displayName: string;
  sessionId: string;
  permissions: string[];
  mfaEnabled: boolean;
  availabilityPreference: 'AVAILABLE' | 'AWAY' | 'OFFLINE';
  privileged: boolean;
};

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest<Request>().staff;
});

export function cookieOptions(maxAgeMs: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: env().COOKIE_SECURE,
    path: '/',
    maxAge: maxAgeMs,
  };
}

export function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [rawKey, ...rest] = part.trim().split('=');
    if (rawKey === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

function configuredOrigins(base: string): string[] {
  const normalized = base.replace(/\/$/, '');
  const origins = new Set([normalized]);
  try {
    const url = new URL(normalized);
    const alternate = url.hostname.startsWith('www.') ? url.hostname.slice(4) : `www.${url.hostname}`;
    origins.add(`${url.protocol}//${alternate}`);
  } catch {
    return [normalized];
  }
  return [...origins];
}

export function allowedOrigin(origin: string | undefined): boolean {
  const current = env();
  if (!origin) return current.APP_ENV !== 'production';
  const normalized = origin.replace(/\/$/, '');
  const allowed = new Set(configuredOrigins(current.PUBLIC_BASE_URL));
  if (current.APP_ENV !== 'production') {
    allowed.add('http://localhost:3000');
    allowed.add('http://127.0.0.1:3000');
    allowed.add('http://localhost:8080');
    allowed.add('http://127.0.0.1:8080');
    if (allowed.has(normalized)) return true;
    try {
      const url = new URL(normalized);
      const host = url.hostname;
      const devHost =
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host === '::1' ||
        /^10\.\d+\.\d+\.\d+$/.test(host) ||
        /^192\.168\.\d+\.\d+$/.test(host) ||
        /^172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+$/.test(host);
      return (url.protocol === 'http:' || url.protocol === 'https:') && devHost;
    } catch {
      return false;
    }
  }
  return allowed.has(normalized);
}

@Injectable()
export class StaffGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const staffRequired = this.needsStaff(context);
    const required = this.requiredPermissions(context);
    if (!staffRequired && required.length === 0) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const token = readCookie(request.headers.cookie, STAFF_COOKIE);
    if (!token) throw new HttpException({ code: 'unauthenticated', message: 'Sign in required' }, HttpStatus.UNAUTHORIZED);

    const session = await this.prisma.session.findUnique({
      where: { tokenHash: sha256(token) },
      include: { user: { include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } } } },
    });
    const now = new Date();
    if (!session || session.revokedAt || session.expiresAt <= now || session.idleExpiresAt <= now || session.user.status !== 'ACTIVE') {
      throw new HttpException({ code: 'unauthenticated', message: 'Sign in required' }, HttpStatus.UNAUTHORIZED);
    }

    if (now.getTime() - session.lastSeenAt.getTime() > 60_000) {
      const idle = new Date(now.getTime() + 8 * 60 * 60 * 1000);
      await this.prisma.session.update({
        where: { id: session.id },
        data: {
          lastSeenAt: now,
          idleExpiresAt: idle < session.expiresAt ? idle : session.expiresAt,
        },
      });
    }

    const permissions = [
      ...new Set(
        session.user.roles.flatMap((entry) => entry.role.permissions.map((item) => item.permission.key)),
      ),
    ];
    if (!hasPermissions(permissions, required)) {
      throw new HttpException({ code: 'forbidden', message: 'You do not have access' }, HttpStatus.FORBIDDEN);
    }

    const privileged = session.user.roles.some((entry) => entry.role.key === 'owner' || entry.role.key === 'admin');
    request.staff = {
      id: session.user.id,
      email: session.user.email,
      displayName: session.user.displayName,
      sessionId: session.id,
      permissions,
      mfaEnabled: session.user.mfaEnabled,
      availabilityPreference: session.user.availabilityPreference,
      privileged,
    };
    request.sessionCsrfHash = session.csrfTokenHash;

    if (env().MFA_REQUIRED_FOR_PRIVILEGED && privileged && !session.user.mfaEnabled && !this.isMfaSetup(request)) {
      throw new HttpException({ code: 'mfa_required', message: 'Multi-factor authentication is required' }, HttpStatus.FORBIDDEN);
    }
    return true;
  }

  private needsStaff(context: ExecutionContext): boolean {
    return Boolean(Reflect.getMetadata(STAFF_KEY, context.getHandler()) || Reflect.getMetadata(STAFF_KEY, context.getClass()));
  }

  private requiredPermissions(context: ExecutionContext): string[] {
    return (
      Reflect.getMetadata(PERMISSIONS_KEY, context.getHandler()) ??
      Reflect.getMetadata(PERMISSIONS_KEY, context.getClass()) ??
      []
    );
  }

  private isMfaSetup(request: Request): boolean {
    return request.path.endsWith('/auth/mfa/setup') || request.path.endsWith('/auth/mfa/confirm') || request.path.endsWith('/auth/logout') || request.path.endsWith('/auth/me');
  }
}

@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    const request = context.switchToHttp().getRequest<Request>();
    const method = request.method.toUpperCase();
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
    if (!request.staff) return true;
    const origin = request.header('origin') ?? '';
    if (!allowedOrigin(origin)) {
      throw new HttpException({ code: 'csrf', message: 'Origin was rejected' }, HttpStatus.FORBIDDEN);
    }
    const header = request.header('x-csrf-token') ?? '';
    if (!header || sha256(header) !== request.sessionCsrfHash) {
      throw new HttpException({ code: 'csrf', message: 'CSRF token was rejected' }, HttpStatus.FORBIDDEN);
    }
    return true;
  }
}

export function setStaffCookies(response: Response, token: string, csrf: string): void {
  const week = 7 * 24 * 60 * 60 * 1000;
  response.cookie(STAFF_COOKIE, token, cookieOptions(week));
  response.cookie(CSRF_COOKIE, csrf, { ...cookieOptions(week), httpOnly: false });
}

export function clearStaffCookies(response: Response): void {
  response.clearCookie(STAFF_COOKIE, { path: '/' });
  response.clearCookie(CSRF_COOKIE, { path: '/' });
}
