import { config as loadDotenv } from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

loadDotenv({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../../../../.env') });
import { PrismaPg } from '@prisma/adapter-pg';
import { ROLE_GRANTS } from '@alsakr/contracts';
import { PrismaClient } from '../generated/prisma/client.js';
import { hashPassword } from '../modules/auth/passwords.js';

const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;

if (!email || !password || password.length < 12) {
  console.error('Set BOOTSTRAP_ADMIN_EMAIL and a BOOTSTRAP_ADMIN_PASSWORD of at least 12 characters.');
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const existing = await prisma.user.count();
if (existing > 0) {
  console.log('Staff users already exist. Bootstrap was not changed.');
  await prisma.$disconnect();
  process.exit(0);
}

for (const [key, permissions] of Object.entries(ROLE_GRANTS)) {
  const role = await prisma.role.upsert({
    where: { key },
    update: { name: key },
    create: { key, name: key },
  });
  for (const permissionKey of permissions) {
    const permission = await prisma.permission.upsert({
      where: { key: permissionKey },
      update: {},
      create: { key: permissionKey },
    });
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
      update: {},
      create: { roleId: role.id, permissionId: permission.id },
    });
  }
}

const owner = await prisma.role.findUniqueOrThrow({ where: { key: 'owner' } });
await prisma.user.create({
  data: {
    email,
    displayName: 'Owner',
    passwordHash: await hashPassword(password),
    roles: { create: { roleId: owner.id } },
  },
});

console.log(`Created owner ${email}`);
await prisma.$disconnect();
