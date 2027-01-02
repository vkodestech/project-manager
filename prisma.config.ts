import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Fallback only for offline CLI commands (validate/generate/migrate diff)
// when .env does not exist yet. No secrets here; production values always come
// from the DATABASE_URL environment variable.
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
