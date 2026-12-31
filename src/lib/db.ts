import 'server-only';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@/generated/prisma/client';

/**
 * Prisma client singleton untuk server (Server Component, Route Handler,
 * Server Action). Jangan pernah diimpor dari komponen client.
 *
 * Prisma 7 membutuhkan driver adapter; koneksi diambil dari DATABASE_URL.
 * Dalam development, instance disimpan di globalThis agar hot reload tidak
 * membuka koneksi baru terus-menerus.
 */

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL belum diatur. Salin .env.example menjadi .env lalu isi nilainya.');
  }
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

export const prisma: PrismaClient = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
