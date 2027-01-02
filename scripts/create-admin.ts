import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { AuthValidationError, validateEmail, validateName, validatePassword } from '../src/domain/auth';
import { hashPassword } from '../src/lib/password';

/**
 * Administrator account provisioning (idempotent).
 *
 * Creates or updates a user by email, applies an Argon2id hash to the
 * password, then ensures the user is an ADMIN in the specified team
 * (the team is created if it does not exist). Never prints the hash, and the
 * password is shown only once if it is generated automatically.
 *
 * Example:
 *   npm run create:admin -- --email admin@project-man.local
 *   npm run create:admin -- --email admin@example.id --name "Primary Admin" \
 *     --team "Workspace" --password "StrongPass123!"
 *
 * In production (migrator image):
 *   docker run --rm --network host \
 *     -e DATABASE_URL="postgresql://..." \
 *     project-man:migrator npx tsx scripts/create-admin.ts --email admin@domain.id
 */

interface Options {
  email: string;
  name: string;
  teamName: string;
  teamSlug?: string;
  password?: string;
  help: boolean;
}

const USAGE = `Usage:
  npm run create:admin -- --email <email> [options]

Required:
  --email <email>        Administrator account email (lowercase, unique)

Optional:
  --name <name>          Display name (default: Administrator)
  --team <team name>     Team name owned by the admin (default: Administrator Team)
  --team-slug <slug>     Team slug (default: derived from --team)
  --password <password>  Password 8–128 characters. If omitted, a random one is generated.
  --help                 Show this help

Safe to run repeatedly: an existing user's password & name are updated,
and the team membership is ensured to be ADMIN.`;

function fail(message: string): never {
  console.error(`Error: ${message}`);
  console.error('Run with --help to see usage.');
  process.exit(1);
}

function parseArgs(argv: readonly string[]): Options {
  const options: Partial<Options> = { help: false };
  const takeValue = (index: number, flag: string): string => {
    const value = argv[index + 1];
    if (value === undefined || value.startsWith('--')) fail(`${flag} requires a value.`);
    return value;
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
      continue;
    }
    if (arg === '--email') {
      options.email = takeValue(i, arg);
      i += 1;
      continue;
    }
    if (arg === '--name') {
      options.name = takeValue(i, arg);
      i += 1;
      continue;
    }
    if (arg === '--team') {
      options.teamName = takeValue(i, arg);
      i += 1;
      continue;
    }
    if (arg === '--team-slug') {
      options.teamSlug = takeValue(i, arg);
      i += 1;
      continue;
    }
    if (arg === '--password') {
      options.password = takeValue(i, arg);
      i += 1;
      continue;
    }
    if (arg === undefined) continue;
    fail(`unknown argument: ${arg}`);
  }
  if (options.help) {
    return {
      email: '',
      name: 'Administrator',
      teamName: 'Administrator Team',
      help: true,
    };
  }
  if (!options.email) fail('--email is required.');
  return {
    email: options.email,
    name: options.name ?? 'Administrator',
    teamName: options.teamName ?? 'Administrator Team',
    teamSlug: options.teamSlug,
    password: options.password,
    help: false,
  };
}

function slugify(value: string): string {
  const slug = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return slug.length > 0 ? slug : 'administrator-team';
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(USAGE);
    return;
  }

  let email: string;
  let name: string;
  let password: string;
  let teamName: string;
  try {
    email = validateEmail(options.email);
    name = validateName(options.name);
    teamName = validateName(options.teamName);
    password = options.password === undefined
      ? randomBytes(18).toString('base64url')
      : validatePassword(options.password);
  } catch (error) {
    if (error instanceof AuthValidationError) fail(`${error.field}: ${error.message}`);
    throw error;
  }
  if (teamName.length > 120) fail('--team must be at most 120 characters.');
  const slug = slugify(options.teamSlug ?? teamName);
  if (options.teamSlug !== undefined && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(options.teamSlug)) {
    fail('--team-slug may only contain lowercase letters, digits, and hyphens.');
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    fail('DATABASE_URL is not set. Copy .env.example to .env first.');
  }

  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter });
  const passwordHash = await hashPassword(password);
  try {
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.upsert({
        where: { email },
        update: { name, passwordHash },
        create: { email, name, passwordHash },
      });

      let team = await tx.team.findUnique({ where: { slug } });
      if (!team) {
        team = await tx.team.create({ data: { name: teamName, slug } });
      }

      await tx.teamMembership.upsert({
        where: { teamId_userId: { teamId: team.id, userId: user.id } },
        update: { role: 'ADMIN' },
        create: { teamId: team.id, userId: user.id, role: 'ADMIN' },
      });

      return { user, team };
    });

    console.log('Administrator account ready:');
    console.log(`  Email : ${result.user.email}`);
    console.log(`  Name  : ${result.user.name}`);
    console.log(`  Team  : ${result.team.name} (${result.team.slug}) — role ADMIN`);
    if (options.password === undefined) {
      console.log(`  Password : ${password}`);
      console.log('  (This random password is shown only once. Store it in a safe place.)');
    } else {
      console.log('  Password : as provided via --password (not shown).');
    }
    console.log('Log in at /login then select that team in the team switcher.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('Failed to create administrator account:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
