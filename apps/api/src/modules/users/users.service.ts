import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ROLE_KEYS, type RoleKey } from '@alsakr/contracts';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { hashPassword } from '../auth/passwords.js';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list() {
    const users = await this.prisma.user.findMany({
      orderBy: { createdAt: 'asc' },
      include: { roles: { include: { role: true } } },
    });
    return users.map((user) => ({
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      status: user.status,
      availabilityPreference: user.availabilityPreference,
      mfaEnabled: user.mfaEnabled,
      revision: user.revision,
      roles: user.roles.map((entry) => entry.role.key),
    }));
  }

  async create(input: { email: string; displayName: string; password: string; roleKeys: RoleKey[] }, actorId: string) {
    const email = input.email.trim().toLowerCase();
    const roles = await this.prisma.role.findMany({ where: { key: { in: input.roleKeys } } });
    if (roles.length !== input.roleKeys.length) {
      throw new HttpException({ code: 'validation_error', message: 'Unknown role' }, HttpStatus.UNPROCESSABLE_ENTITY);
    }
    const user = await this.prisma.user.create({
      data: {
        email,
        displayName: input.displayName,
        passwordHash: await hashPassword(input.password),
        roles: { create: roles.map((role) => ({ roleId: role.id })) },
      },
    });
    await this.audit.record({ actorId, action: 'user.create', entityType: 'user', entityId: user.id, metadata: { roles: input.roleKeys.join(',') } });
    return this.list();
  }

  async update(id: string, input: { displayName?: string; status?: 'ACTIVE' | 'DISABLED'; roleKeys?: RoleKey[]; revision: number }, actorId: string) {
    const current = await this.prisma.user.findUnique({ where: { id }, include: { roles: { include: { role: true } } } });
    if (!current || current.revision !== input.revision) {
      throw new HttpException({ code: 'conflict', message: 'This user was updated elsewhere' }, HttpStatus.CONFLICT);
    }
    if (input.status === 'DISABLED' || (input.roleKeys && !input.roleKeys.includes('owner'))) {
      await this.assertRemainingOwner(id, input.roleKeys, input.status);
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          displayName: input.displayName,
          status: input.status,
          revision: { increment: 1 },
        },
      });
      if (input.roleKeys) {
        const roles = await tx.role.findMany({ where: { key: { in: input.roleKeys } } });
        await tx.userRole.deleteMany({ where: { userId: id } });
        await tx.userRole.createMany({ data: roles.map((role) => ({ userId: id, roleId: role.id })) });
      }
      if (input.status === 'DISABLED') {
        await tx.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      }
      await this.audit.record({ actorId, action: 'user.update', entityType: 'user', entityId: id }, tx);
    });
    return this.list();
  }

  async setPassword(id: string, password: string, actorId: string) {
    await this.prisma.user.update({ where: { id }, data: { passwordHash: await hashPassword(password) } });
    await this.prisma.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    await this.audit.record({ actorId, action: 'user.password', entityType: 'user', entityId: id });
    return { ok: true };
  }

  roles() {
    return ROLE_KEYS;
  }

  private async assertRemainingOwner(userId: string, nextRoles?: RoleKey[], status?: string) {
    const owners = await this.prisma.user.findMany({
      where: { status: 'ACTIVE', roles: { some: { role: { key: 'owner' } } } },
      select: { id: true },
    });
    const stillOwner = owners.filter((owner) => owner.id !== userId);
    const keepsOwner = status !== 'DISABLED' && (!nextRoles || nextRoles.includes('owner'));
    if (owners.some((owner) => owner.id === userId) && !keepsOwner && stillOwner.length === 0) {
      throw new HttpException({ code: 'conflict', message: 'The last owner cannot be removed' }, HttpStatus.CONFLICT);
    }
  }
}
