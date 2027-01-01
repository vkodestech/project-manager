// Pemeriksaan konfigurasi sebelum start produksi.
// Tidak mencetak nilai rahasia; hanya melaporkan variabel yang bermasalah.
// Jalankan: node scripts/preflight-prod.mjs (atau via `npm run preflight:prod`).
// Override khusus uji/lingkungan lokal:
//   PREFLIGHT_ALLOW_HTTP=1  — izinkan APP_URL http:// (hanya untuk smoke test)
//   PREFLIGHT_SKIP_SMTP=1   — lewati pemeriksaan SMTP (hanya untuk smoke test)
//   PREFLIGHT_ALLOW_INSECURE_DB=1 — izinkan password DB placeholder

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
    lower.includes('changeme') ||
    lower.includes('placeholder') ||
    lower.includes('example') ||
    lower.includes('ci-only') ||
    lower.includes('build-time')
  );
}

const nodeMajor = Number(process.versions.node.split('.')[0]);
if (Number.isNaN(nodeMajor) || nodeMajor < 20) {
  fail(`Node.js >= 20.19 dibutuhkan (terdeteksi ${process.versions.node}).`);
}

if (env('NODE_ENV') !== 'production') {
  fail('NODE_ENV harus "production" untuk start produksi.');
}

// DATABASE_URL
const databaseUrl = env('DATABASE_URL');
if (!databaseUrl) {
  fail('DATABASE_URL wajib diisi.');
} else {
  try {
    const parsed = new URL(databaseUrl);
    if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
      fail('DATABASE_URL harus memakai protokol postgresql:// atau postgres://.');
    }
    const password = decodeURIComponent(parsed.password || '');
    if (
      password &&
      env('PREFLIGHT_ALLOW_INSECURE_DB') !== '1' &&
      ['project_manager', 'postgres', 'password', 'changeme'].includes(password.toLowerCase())
    ) {
      fail('Password database masih memakai nilai bawaan/contoh; ganti POSTGRES_PASSWORD.');
    }
    if (!parsed.hostname) fail('DATABASE_URL tidak memiliki host.');
    if (!parsed.pathname || parsed.pathname === '/') fail('DATABASE_URL tidak memiliki nama database.');
  } catch {
    fail('DATABASE_URL bukan URL yang valid.');
  }
}

// SESSION_SECRET: minimal 32 karakter, bukan placeholder.
const sessionSecret = env('SESSION_SECRET');
if (!sessionSecret) {
  fail('SESSION_SECRET wajib diisi (acak, minimal 32 karakter).');
} else {
  if (sessionSecret.length < 32) fail('SESSION_SECRET minimal 32 karakter.');
  if (isPlaceholder(sessionSecret)) {
    fail('SESSION_SECRET masih berupa placeholder; isi dengan nilai acak (mis. openssl rand -base64 48).');
  }
  if (new Set(sessionSecret).size < 8) {
    fail('SESSION_SECRET terlalu monoton; gunakan nilai acak.');
  }
}

// APP_URL: URL publik absolut, https di produksi, tanpa garis miring di akhir.
const appUrl = env('APP_URL');
if (!appUrl) {
  fail('APP_URL wajib diisi (URL publik aplikasi, mis. https://project-man.example.com).');
} else {
  try {
    const parsed = new URL(appUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      fail('APP_URL harus http(s)://.');
    }
    if (parsed.protocol === 'http:' && env('PREFLIGHT_ALLOW_HTTP') !== '1') {
      fail('APP_URL wajib https:// di produksi (cookie sesi Secure; set PREFLIGHT_ALLOW_HTTP=1 hanya untuk uji lokal).');
    }
    if (appUrl.endsWith('/')) {
      fail('APP_URL tidak boleh diakhiri garis miring (tautan reset/undangan akan memuat //).');
    }
    if (parsed.search || parsed.hash) {
      fail('APP_URL tidak boleh memuat query atau fragmen.');
    }
  } catch {
    fail('APP_URL bukan URL yang valid.');
  }
}

// SMTP: wajib di produksi agar tautan reset/undangan benar-benar terkirim.
if (env('PREFLIGHT_SKIP_SMTP') !== '1') {
  const smtpHost = env('SMTP_HOST');
  if (!smtpHost) {
    fail('SMTP_HOST wajib diisi di produksi (tanpa itu reset kata sandi & undangan gagal terkirim).');
  } else if (isPlaceholder(smtpHost)) {
    fail('SMTP_HOST masih berupa placeholder.');
  }
  const mailFrom = env('MAIL_FROM');
  if (!mailFrom) {
    fail('MAIL_FROM wajib diisi (mis. "Project Manager <no-reply@domainanda.id>").');
  } else if (!mailFrom.includes('@') || /@(localhost|example\.(com|org|net))>?$/i.test(mailFrom)) {
    fail('MAIL_FROM harus alamat pengirim yang valid (bukan localhost/example).');
  }
}

// PORT/opsional
const port = env('PORT') || '3000';
const portNumber = Number(port);
if (!Number.isInteger(portNumber) || portNumber < 1 || portNumber > 65535) {
  fail(`PORT tidak valid: ${port}`);
}

if (env('ALLOW_HTTP_APP_URL') === '1') {
  warn('ALLOW_HTTP_APP_URL tidak dikenal; gunakan PREFLIGHT_ALLOW_HTTP=1 hanya untuk uji lokal.');
}

if (warnings.length > 0) {
  for (const message of warnings) console.warn(`[preflight] PERINGATAN: ${message}`);
}

if (errors.length > 0) {
  console.error('[preflight] Konfigurasi produksi belum memenuhi syarat:');
  for (const message of errors) console.error(`[preflight] - ${message}`);
  process.exit(1);
}

console.log(
  `[preflight] OK — konfigurasi produksi valid (node ${process.versions.node}, port ${portNumber}, ` +
    `APP_URL=${appUrl}, SMTP=${env('PREFLIGHT_SKIP_SMTP') === '1' ? 'dilewati' : 'aktif'}).`,
);
