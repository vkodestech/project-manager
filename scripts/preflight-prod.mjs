// Configuration check before starting production.
// Does not print secret values; only reports problematic variables.
// Run: node scripts/preflight-prod.mjs (or via `npm run preflight:prod`).
// Overrides specifically for testing/local environments:
//   PREFLIGHT_ALLOW_HTTP=1  — allow http:// APP_URL (smoke test only)
//   PREFLIGHT_SKIP_SMTP=1   — skip SMTP check (smoke test only)
//   PREFLIGHT_ALLOW_INSECURE_DB=1 — allow placeholder DB password

const errors = [];
const warnings = [];

function env(name) {
  const value = process.env[name];
  return typeof value === 'string' ? value.trim() : '';
}

function fail(message) {
  errors.push(message);
}

function warn(message) {
  warnings.push(message);
}

function isPlaceholder(value) {
  const lower = value.toLowerCase();
  return (
    lower.includes('ganti-dengan') ||
    lower.includes('replace-with') ||
    lower.includes('random-string') ||
    lower.includes('changeme') ||
    lower.includes('placeholder') ||
    lower.includes('example') ||
    lower.includes('ci-only') ||
    lower.includes('build-time') ||
    lower.includes('min-32')
  );
}

const [nodeMajor, nodeMinor] = process.versions.node.split('.').map(Number);
if (
  !Number.isInteger(nodeMajor) ||
  nodeMajor < 20 ||
  (nodeMajor === 20 && (!Number.isInteger(nodeMinor) || nodeMinor < 19))
) {
  fail(`Node.js >= 20.19 is required (detected ${process.versions.node}).`);
}

if (env('NODE_ENV') !== 'production') {
  fail('NODE_ENV must be "production" for production start.');
}

// DATABASE_URL
const databaseUrl = env('DATABASE_URL');
if (!databaseUrl) {
  fail('DATABASE_URL is required.');
} else {
  try {
    const parsed = new URL(databaseUrl);
    if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
      fail('DATABASE_URL must use the postgresql:// or postgres:// protocol.');
    }
    const password = decodeURIComponent(parsed.password || '');
    if (
      password &&
      env('PREFLIGHT_ALLOW_INSECURE_DB') !== '1' &&
      (isPlaceholder(password) ||
        ['project_manager', 'postgres', 'password', 'changeme'].includes(password.toLowerCase()))
    ) {
      fail('Database password still uses a default/example value; change POSTGRES_PASSWORD.');
    }
    if (!parsed.hostname) fail('DATABASE_URL has no host.');
    if (!parsed.pathname || parsed.pathname === '/') fail('DATABASE_URL has no database name.');
  } catch {
    fail('DATABASE_URL is not a valid URL.');
  }
}

// SESSION_SECRET: at least 32 characters, not a placeholder.
const sessionSecret = env('SESSION_SECRET');
if (!sessionSecret) {
  fail('SESSION_SECRET is required (random, at least 32 characters).');
} else {
  if (sessionSecret.length < 32) fail('SESSION_SECRET must be at least 32 characters.');
  if (isPlaceholder(sessionSecret)) {
    fail('SESSION_SECRET is still a placeholder; fill it with a random value (e.g. openssl rand -base64 48).');
  }
  if (new Set(sessionSecret).size < 8) {
    fail('SESSION_SECRET is too monotonous; use a random value.');
  }
}

// APP_URL: absolute public URL, https in production, no trailing slash.
const appUrl = env('APP_URL');
if (!appUrl) {
  fail('APP_URL is required (public application URL, e.g. https://project-man.example.com).');
} else {
  try {
    const parsed = new URL(appUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      fail('APP_URL must be http(s)://.');
    }
    if (parsed.protocol === 'http:' && env('PREFLIGHT_ALLOW_HTTP') !== '1') {
      fail('APP_URL must be https:// in production (Secure session cookie; set PREFLIGHT_ALLOW_HTTP=1 for local tests only).');
    }
    if (appUrl.endsWith('/')) {
      fail('APP_URL must not end with a slash (reset/invitation links would contain //).');
    }
    if (parsed.search || parsed.hash) {
      fail('APP_URL must not contain a query or fragment.');
    }
  } catch {
    fail('APP_URL is not a valid URL.');
  }
}

// SMTP: required in production so reset/invitation links are actually delivered.
if (env('PREFLIGHT_SKIP_SMTP') !== '1') {
  const smtpHost = env('SMTP_HOST');
  if (!smtpHost) {
    fail('SMTP_HOST is required in production (without it password reset & invitations fail to send).');
  } else if (isPlaceholder(smtpHost)) {
    fail('SMTP_HOST is still a placeholder.');
  }
  const mailFrom = env('MAIL_FROM');
  if (!mailFrom) {
    fail('MAIL_FROM is required (e.g. "Project Manager <no-reply@yourdomain.id>").');
  } else if (!mailFrom.includes('@') || /@(?:[^@\s>]*\.)?(?:localhost|example\.(?:com|org|net))>?$/i.test(mailFrom)) {
    fail('MAIL_FROM must be a valid sender address (not localhost/example).');
  }
}

// PORT/optional
const port = env('PORT') || '3000';
const portNumber = Number(port);
if (!Number.isInteger(portNumber) || portNumber < 1 || portNumber > 65535) {
  fail(`Invalid PORT: ${port}`);
}

if (env('ALLOW_HTTP_APP_URL') === '1') {
  warn('ALLOW_HTTP_APP_URL is not recognized; use PREFLIGHT_ALLOW_HTTP=1 for local tests only.');
}

if (warnings.length > 0) {
  for (const message of warnings) console.warn(`[preflight] WARNING: ${message}`);
}

if (errors.length > 0) {
  console.error('[preflight] Production configuration is not valid yet:');
  for (const message of errors) console.error(`[preflight] - ${message}`);
  process.exit(1);
}

console.log(
  `[preflight] OK — production configuration is valid (node ${process.versions.node}, port ${portNumber}, ` +
    `APP_URL=${appUrl}, SMTP=${env('PREFLIGHT_SKIP_SMTP') === '1' ? 'skipped' : 'active'}).`,
);
