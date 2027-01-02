// Remove files that Next.js may copy into `.next/standalone` during build:
// `.env*` fallback files (per Next.js docs) and the development mail outbox.
// Production secrets must come from the process environment / systemd
// EnvironmentFile, never from a file shipped inside the build artifact.
import { rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const standalone = fileURLToPath(new URL('../.next/standalone/', import.meta.url));
const targets = [
  '.env',
  '.env.local',
  '.env.production',
  '.env.production.local',
  '.mail-outbox',
];

for (const target of targets) {
  await rm(`${standalone}${target}`, { recursive: true, force: true });
}
