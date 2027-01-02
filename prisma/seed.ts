import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { hashPassword } from '../src/lib/password';

/**
 * Neutral, idempotent demo seed data: 2 teams, 2 projects, 2 users, 2 tasks.
 * Run with `npm run db:seed` once the local database is ready.
 *
 * Demo accounts: if SEED_DEMO_PASSWORD is set (at least 8 characters), demo
 * accounts still using the placeholder are given an Argon2id hash of that
 * password so they can be used for local login. Without that env, demo accounts
 * keep the placeholder that cannot be used to log in.
 */

const DEMO_PASSWORD_HASH_PLACEHOLDER = 'disabled:login-not-implemented';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is not set. Copy .env.example to .env first.');
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main(): Promise<void> {
  const demoPassword = process.env.SEED_DEMO_PASSWORD;
  let demoPasswordHash: string | null = null;
  if (demoPassword) {
    if (demoPassword.length < 8) {
      throw new Error('SEED_DEMO_PASSWORD must be at least 8 characters.');
    }
    demoPasswordHash = await hashPassword(demoPassword);
  }

  const admin = await prisma.user.upsert({
    where: { email: 'admin@demo.local' },
    update: { name: 'Admin Demo' },
    create: {
      email: 'admin@demo.local',
      name: 'Admin Demo',
      passwordHash: demoPasswordHash ?? DEMO_PASSWORD_HASH_PLACEHOLDER,
    },
  });
  if (demoPasswordHash && admin.passwordHash.startsWith('disabled:')) {
    await prisma.user.update({ where: { id: admin.id }, data: { passwordHash: demoPasswordHash } });
  }

  const member = await prisma.user.upsert({
    where: { email: 'anggota@demo.local' },
    update: { name: 'Demo Member' },
    create: {
      email: 'anggota@demo.local',
      name: 'Demo Member',
      passwordHash: demoPasswordHash ?? DEMO_PASSWORD_HASH_PLACEHOLDER,
    },
  });
  if (demoPasswordHash && member.passwordHash.startsWith('disabled:')) {
    await prisma.user.update({ where: { id: member.id }, data: { passwordHash: demoPasswordHash } });
  }

  const alpha = await prisma.team.upsert({
    where: { slug: 'alpha-studio' },
    update: { name: 'Alpha Studio' },
    create: { name: 'Alpha Studio', slug: 'alpha-studio' },
  });

  const beta = await prisma.team.upsert({
    where: { slug: 'beta-works' },
    update: { name: 'Beta Works' },
    create: { name: 'Beta Works', slug: 'beta-works' },
  });

  await prisma.teamMembership.upsert({
    where: { teamId_userId: { teamId: alpha.id, userId: admin.id } },
    update: { role: 'ADMIN' },
    create: { teamId: alpha.id, userId: admin.id, role: 'ADMIN' },
  });
  await prisma.teamMembership.upsert({
    where: { teamId_userId: { teamId: alpha.id, userId: member.id } },
    update: { role: 'MEMBER' },
    create: { teamId: alpha.id, userId: member.id, role: 'MEMBER' },
  });
  await prisma.teamMembership.upsert({
    where: { teamId_userId: { teamId: beta.id, userId: admin.id } },
    update: { role: 'ADMIN' },
    create: { teamId: beta.id, userId: admin.id, role: 'ADMIN' },
  });

  const projectAlpha = await prisma.project.upsert({
    where: { teamId_name: { teamId: alpha.id, name: 'Cashier App' } },
    update: {},
    create: {
      teamId: alpha.id,
      name: 'Cashier App',
      description: 'Sample demo project for the Alpha Studio team.',
      createdById: admin.id,
    },
  });

  const projectBeta = await prisma.project.upsert({
    where: { teamId_name: { teamId: beta.id, name: 'Profile Site' } },
    update: {},
    create: {
      teamId: beta.id,
      name: 'Profile Site',
      description: 'Sample demo project for the Beta Works team.',
      createdById: admin.id,
    },
  });

  await prisma.task.upsert({
    where: { id: 'seed-alpha-task-1' },
    update: {},
    create: {
      id: 'seed-alpha-task-1',
      projectId: projectAlpha.id,
      title: 'Set up the cashier page-content structure',
      status: 'TODO',
      priority: 'MEDIUM',
      position: 0,
      createdById: admin.id,
    },
  });

  await prisma.task.upsert({
    where: { id: 'seed-beta-task-1' },
    update: {},
    create: {
      id: 'seed-beta-task-1',
      projectId: projectBeta.id,
      title: 'Collect profile content',
      status: 'TODO',
      priority: 'LOW',
      position: 0,
      createdById: admin.id,
    },
  });

  console.log(
    `Seed done: teams "${alpha.name}" & "${beta.name}", projects "${projectAlpha.name}" & "${projectBeta.name}".`,
  );
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
