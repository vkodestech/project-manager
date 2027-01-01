import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { hashPassword } from '../src/lib/password';

/**
 * Seed data demo netral dan idempoten: 2 tim, 2 proyek, 2 pengguna, 2 tugas.
 * Jalankan dengan `npm run db:seed` setelah database lokal siap.
 *
 * Akun demo: bila SEED_DEMO_PASSWORD diatur (minimal 8 karakter), akun demo
 * yang masih memakai placeholder akan diberi hash Argon2id dari password
 * tersebut sehingga dapat dipakai login lokal. Tanpa env itu, akun demo tetap
 * memakai placeholder yang tidak dapat dipakai login.
 */

const DEMO_PASSWORD_HASH_PLACEHOLDER = 'disabled:login-belum-diimplementasikan';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL belum diatur. Salin .env.example menjadi .env terlebih dahulu.');
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main(): Promise<void> {
  const demoPassword = process.env.SEED_DEMO_PASSWORD;
  let demoPasswordHash: string | null = null;
  if (demoPassword) {
    if (demoPassword.length < 8) {
      throw new Error('SEED_DEMO_PASSWORD minimal 8 karakter.');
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
    update: { name: 'Anggota Demo' },
    create: {
      email: 'anggota@demo.local',
      name: 'Anggota Demo',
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
    where: { teamId_name: { teamId: alpha.id, name: 'Aplikasi Kasir' } },
    update: {},
    create: {
      teamId: alpha.id,
      name: 'Aplikasi Kasir',
      description: 'Contoh proyek demo untuk tim Alpha Studio.',
      createdById: admin.id,
    },
  });

  const projectBeta = await prisma.project.upsert({
    where: { teamId_name: { teamId: beta.id, name: 'Situs Profil' } },
    update: {},
    create: {
      teamId: beta.id,
      name: 'Situs Profil',
      description: 'Contoh proyek demo untuk tim Beta Works.',
      createdById: admin.id,
    },
  });

  await prisma.task.upsert({
    where: { id: 'seed-alpha-task-1' },
    update: {},
    create: {
      id: 'seed-alpha-task-1',
      projectId: projectAlpha.id,
      title: 'Siapkan struktur halaman kasir',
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
      title: 'Kumpulkan konten profil',
      status: 'TODO',
      priority: 'LOW',
      position: 0,
      createdById: admin.id,
    },
  });

  console.log(
    `Seed selesai: tim "${alpha.name}" & "${beta.name}", proyek "${projectAlpha.name}" & "${projectBeta.name}".`,
  );
}

main()
  .catch((error: unknown) => {
    console.error('Seed gagal:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
