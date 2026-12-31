import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Fallback hanya untuk perintah CLI offline (validate/generate/migrate diff)
// saat .env belum ada. Tidak ada rahasia di sini; nilai produksi selalu datang
// dari environment variable DATABASE_URL.
const LOCAL_DATABASE_URL =
  'postgresql://project_manager:project_manager@localhost:5433/project_manager?schema=public';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? LOCAL_DATABASE_URL,
  },
});
