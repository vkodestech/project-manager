# Tutorial Lengkap Deploy Project Manager di aaPanel

Panduan ini menjelaskan deploy produksi **Project Manager** (Next.js 16 standalone + PostgreSQL 16 + Prisma 7) di server Linux dengan **aaPanel**.

Metode utama yang direkomendasikan adalah fitur **aaPanel → Node.js Project** (sebelumnya bernama *Node Project*), yang sudah menyediakan manajemen runtime Node.js, PM2, project port, domain/Mapping, SSL, log, resource monitor, dan backup project. Referensi resmi: <https://www.aapanel.com/docs/Function/Node.html#node-js-project-overview>.

Alternatif tanpa fitur tersebut (systemd + Nginx manual) tetap disediakan di bagian 8.

Arsitektur akhir:

```text
Browser ──HTTPS(443)──> Nginx aaPanel (site hasil Mapping) ──HTTP──> Next.js standalone (127.0.0.1:3000)
                                   │                                         │
                                   └─ /healthz                              └──> PostgreSQL 16 (127.0.0.1:5432)
```

> Jalankan perintah sebagai `root` (default SSH aaPanel). Ganti semua contoh:
> - domain `pm.example.com` → domain Anda
> - path aplikasi `/www/wwwroot/project-man`
> - versi Node `v22.14.0` → versi yang terpasang

Dokumen terkait:
- Audit kesiapan produksi: [`docs/PRODUCTION-AUDIT.md`](PRODUCTION-AUDIT.md)
- Template siap pakai: [`deploy/aapanel/`](../deploy/aapanel/)
- Operasional Docker/backup umum: [`docs/OPERATIONS.md`](OPERATIONS.md)

---

## 0. Prasyarat

- VPS Linux (Ubuntu 22.04/24.04 atau Debian 12 disarankan), minimal **2 vCPU / 2 GB RAM / 20 GB disk** (build Next.js bisa memakan ~1–1,5 GB RAM; jika RAM 1 GB tambahkan swap 2 GB).
- aaPanel sudah terpasang dan bisa diakses, dengan fitur **Node.js Project** tersedia di menu kiri (update aaPanel bila belum ada).
- Domain/subdomain sudah diarahkan (A record) ke IP VPS.
- Port **80** dan **443** terbuka di firewall cloud/provider dan aaPanel.
- SMTP account untuk email reset password & undangan (mis. Brevo, Postmark, SES SMTP, Mailgun, Gmail app password).
- Akses SSH root.

Cek OS dan resource:

```bash
cat /etc/os-release
free -h
df -h
```

Jika RAM < 2 GB, buat swap:

```bash
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

---

## 1. Firewall & keamanan dasar aaPanel

Di **aaPanel → Security → Firewall**:

- Izinkan: `80/tcp`, `443/tcp` (dan port SSH panel Anda).
- Hapus/tolak akses publik ke: `3000/tcp`, `5432/tcp`.
- Jangan buka port database atau port aplikasi ke internet.

Verifikasi dari SSH:

```bash
ss -lntp | grep -E ':(80|443|3000|5432)\b' || true
```

Nanti setelah aplikasi berjalan, port 3000 dan 5432 harus muncul sebagai `127.0.0.1` saja.

---

## 2. Install Node.js 22 LTS

Project mensyaratkan Node.js `>= 20.19`; gunakan **Node.js 22 LTS** (sama dengan Dockerfile & CI).

### Opsi A — Node version manager di aaPanel Node.js Project (disarankan)

1. Buka **aaPanel → Node.js Project**.
2. Buka **Node version manager**.
3. Install **v22** LTS.
4. Set **Command line ver** (atau **Command version** di halaman project) ke v22. Ini menentukan versi Node untuk tools command-line seperti `npm`, `npx`, dan `prisma`.
5. **Reconnect sesi SSH** setelah mengganti versi command-line. Dokumentasi aaPanel mencatat bahwa project yang sedang berjalan **tidak** otomatis di-restart saat versi command-line diganti.

Verifikasi di SSH:

```bash
node -v   # harus v22.x
npm -v
command -v node
```

Jika `node` belum ditemukan, buka lagi **Node.js Project → Node version manager → Command line ver**, pilih v22, lalu reconnect SSH. Anda juga bisa mencari binari aaPanel secara langsung:

```bash
ls -d /www/server/nodejs/v22*/bin 2>/dev/null || true
export PATH="$(ls -d /www/server/nodejs/v22*/bin | tail -1):$PATH"
node -v
```

Agar permanen untuk shell login:

```bash
NODE_BIN="$(ls -d /www/server/nodejs/v22*/bin | tail -1)"
echo "export PATH=\"$NODE_BIN:\$PATH\"" > /etc/profile.d/project-man-node.sh
chmod 644 /etc/profile.d/project-man-node.sh
```

Catat direktori bin Node untuk unit systemd atau `backup.env` nanti:

```bash
command -v node   # contoh: /www/server/nodejs/v22.14.0/bin/node
```

### Opsi B — NodeSource (system-wide `/usr/bin/node`)

Jika tidak memakai Node version manager aaPanel:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs
node -v && npm -v
```

---

## 3. Install PostgreSQL 16 & siapkan database

Project memakai PostgreSQL 16. Ada dua opsi; pilih salah satu.

### Opsi A — PGDG apt repository (paling deterministik)

```bash
apt-get update
apt-get install -y curl ca-certificates gnupg lsb-release
install -d /usr/share/postgresql-common/pgdg
curl -fsSL https://www.postgresql.org/media/keys/ACCC4CF8.asc \
  -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc
. /etc/os-release
echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt ${VERSION_CODENAME}-pgdg main" \
  > /etc/apt/sources.list.d/pgdg.list
apt-get update
apt-get install -y postgresql-16 postgresql-client-16
systemctl enable --now postgresql
psql --version       # harus 16.x
pg_dump --version    # harus 16.x (penting untuk backup)
```

### Opsi B — PostgreSQL Manager aaPanel

Buka **aaPanel → App Store → PostgreSQL Manager**, install PostgreSQL 16 bila tersedia, lalu buat database & user dari UI. Pastikan versi `pg_dump`/`psql` di PATH juga 16 (biasanya di `/www/server/pgsql/bin`). Tambahkan direktori itu ke `PATH` pada `backup.env` nanti.

### Buat role & database aplikasi

Generate password URL-safe (hanya `A-Z a-z 0-9 - _ . ~`):

```bash
openssl rand -base64 24 | tr '+/' '-_' | tr -d '='
```

Simpan hasilnya di password manager. Lalu buat role & database (ganti `GANTI_PASSWORD_URL_SAFE`):

```bash
su - postgres -c "psql -v ON_ERROR_STOP=1 -c \"CREATE ROLE project_manager LOGIN PASSWORD 'GANTI_PASSWORD_URL_SAFE';\""
su - postgres -c "createdb -O project_manager project_manager"
```

Batasi PostgreSQL hanya listen di localhost:

```bash
su - postgres -c "psql -c \"ALTER SYSTEM SET listen_addresses = '127.0.0.1';\""
systemctl restart postgresql
ss -lntp | grep 5432   # harus 127.0.0.1:5432
```

Uji koneksi (ganti password):

```bash
PGPASSWORD='GANTI_PASSWORD_URL_SAFE' psql -h 127.0.0.1 -U project_manager -d project_manager -c 'SELECT 1;'
```

Catatan keamanan:
- Role `project_manager` sengaja **tidak** diberi `CREATEDB`/superuser.
- Jangan buka port 5432 ke publik.
- Password harus URL-safe karena dipakai di `DATABASE_URL`; jika memakai karakter khusus, URL-encode (`@` → `%40`, `#` → `%23`, dsb).

---

## 4. Ambil kode & install dependency

```bash
mkdir -p /www/wwwroot
cd /www/wwwroot
git clone <URL-REPOSITORY-ANDA> project-man
cd project-man
```

Atau upload arsip source ke `/www/wwwroot/project-man` (tanpa `node_modules`, `.next`, `.env`). Setelah project aaPanel dibuat nanti, repository juga bisa dikelola lewat tab **Git Manager** di project tersebut.

Pastikan tidak ada `.env` lokal yang terbawa:

```bash
ls -la .env* 2>/dev/null || true
rm -f .env .env.production .env.local .env.production.local
```

Install dependency **termasuk devDependencies** (dibutuhkan untuk TypeScript & Prisma CLI saat build):

```bash
cd /www/wwwroot/project-man
npm ci --include=dev
```

> Jangan menjalankan `npm ci` setelah `NODE_ENV=production` diekspor tanpa `--include=dev`, karena npm akan melewati devDependencies dan `next build` gagal.

---

## 5. User aplikasi, file environment, dan preflight

aaPanel Node.js Project merekomendasikan run user **`www`** (user bawaan web server aaPanel). Tutorial ini memakai `www` agar konsisten dengan Mapping/SSL aaPanel. Jika Anda ingin user terisolasi (mis. `projectman`), buat user tersebut dan pilih sebagai **Run User** di project aaPanel, lalu sesuaikan kepemilikan file di bawah.

Pastikan user `www` ada:

```bash
id www
```

Buat file environment di luar web root:

```bash
mkdir -p /etc/project-man
cp /www/wwwroot/project-man/deploy/aapanel/app.env.example /etc/project-man/app.env
nano /etc/project-man/app.env
```

Isi yang wajib disesuaikan:

```dotenv
NODE_ENV=production
PORT=3000
HOSTNAME=127.0.0.1

DATABASE_URL="postgresql://project_manager:GANTI_PASSWORD_URL_SAFE@127.0.0.1:5432/project_manager?schema=public"

# buat dengan: openssl rand -base64 48
SESSION_SECRET="HASIL_OPENSSL_RAND_BASE64_48"

# https, tanpa trailing slash, sama persis dengan origin browser
APP_URL="https://pm.example.com"

SMTP_HOST="smtp.provideranda.com"
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER="user-smtp"
SMTP_PASS="password-smtp"
MAIL_FROM="Project Manager <no-reply@pm.example.com>"
```

Ketentuan penting:
- `APP_URL` **harus** `https://domain-anda` tanpa `/` di akhir. Ini dipakai untuk link reset/undangan dan cek CSRF `Origin`.
- `HOSTNAME=127.0.0.1` agar aplikasi hanya listen di loopback; jangan andalkan firewall saja.
- `SESSION_SECRET` acak minimal 32 karakter; jangan pakai nilai contoh.
- `SMTP_SECURE=true` untuk port 465 (SMTPS); `false` untuk port 587 (STARTTLS).
- Jangan menaruh `.env` di root repo server; cukup file ini.

Amankan file:

```bash
chown root:www /etc/project-man/app.env
chmod 640 /etc/project-man/app.env
```

Uji preflight (wajib lulus sebelum lanjut):

```bash
set -a; . /etc/project-man/app.env; set +a
cd /www/wwwroot/project-man
npm run preflight:prod
```

Output yang diharapkan:

```text
[preflight] OK — production configuration is valid (node v22..., port 3000, APP_URL=https://pm.example.com, SMTP=active).
```

Jika muncul error placeholder/`APP_URL`/SMTP, perbaiki dulu; jangan lanjut.

---

## 6. Migrasi database, build, dan siapkan standalone

Masih dengan environment sudah di-source:

```bash
set -a; . /etc/project-man/app.env; set +a
cd /www/wwwroot/project-man

# 1) Terapkan migrasi Prisma
npm run db:deploy

# 2) Build produksi (postbuild otomatis membersihkan .env/.mail-outbox dari standalone)
npm run build

# 3) Salin aset statis ke folder standalone (wajib; Next standalone tidak menyalinnya otomatis)
mkdir -p .next/standalone/.next
cp -a .next/static .next/standalone/.next/static
if [ -d public ]; then cp -a public .next/standalone/; fi

# 4) Verifikasi artefak
test -f .next/standalone/server.js && echo "server.js OK"
test -d .next/standalone/.next/static && echo "static OK"
ls -la .next/standalone/.env* .next/standalone/.mail-outbox 2>/dev/null || echo "standalone bersih dari env/outbox"
```

> Jangan menjalankan `npm run db:seed` di produksi. Seed membuat akun demo.

### Buat akun administrator pertama

```bash
set -a; . /etc/project-man/app.env; set +a
cd /www/wwwroot/project-man
npm run create:admin -- \
  --email admin@pm.example.com \
  --name "Administrator" \
  --team "Workspace"
```

Perintah ini idempoten dan menampilkan password acak **satu kali** di terminal. Simpan password tersebut di password manager. Untuk menentukan password sendiri, tambahkan `--password 'PasswordKuat...'` (hindari menyimpan di history shell; lebih aman pakai password acak).

### Set kepemilikan file

```bash
chown -R www:www /www/wwwroot/project-man
chown root:www /etc/project-man/app.env
chmod 640 /etc/project-man/app.env
```

---

## 7. Deploy dengan aaPanel Node.js Project (utama)

Fitur **Node.js Project** menggantikan pengelolaan manual process manager + site reverse proxy. Ringkasan fitur menurut dokumentasi aaPanel:

- **Add Project** menyediakan tiga tipe: **Default Project**, **PM2 Project**, dan **Scan Import**.
- **PM2 Project** cocok untuk aplikasi produksi ini karena mendukung Startup File/ecosystem, Run Directory, cluster, memory limit, auto restart, environment variables, run user, project port, dan domain.
- **Mapping** membuat site PHP dan reverse-proxy domain ke project; setelah Mapping aktif, tab **URL rewrite**, **Config**, **SSL**, dan **Website log** tersedia.
- **Domain Manager** menyimpan daftar domain yang dipakai Mapping (minimal satu domain harus ditambahkan sebelum Mapping diaktifkan).
- Project list menyediakan start/stop/restart, **Backup / Restore** (termasuk batch backup: *Only Site File* / *Full Backup*), **Load status**, **Service status**, **Project log**, **Website log**, **Git Manager**, dan **Module**.
- **Scan Import** hanya mendukung project yang dijalankan via `npm`/`pnpm`/`yarn`/PM2; command `node` langsung, script custom, systemd, dan Docker belum didukung.

### 7.1 Buat PM2 Project

Di **aaPanel → Node.js Project → Add Project → PM2 Project**, isi field berikut:

| Field | Nilai untuk Project Manager | Catatan |
| --- | --- | --- |
| Project Name | `project-man` | Nama tampil di daftar project/PM2 |
| Node Version | `v22` (LTS) | Harus Node `>= 20.19`; samakan dengan build |
| Startup File | `server.js` | Atau `ecosystem.config.cjs` bila memakai env file (lihat 7.2) |
| Run Directory | `/www/wwwroot/project-man/.next/standalone` | Folder hasil build standalone |
| Cluster | `1` | Jangan >1 dulu; Next standalone + PM2 cluster butuh pengujian khusus |
| Memory Limit | `512` MB (atau `1024` bila RAM cukup) | PM2 restart otomatis bila terlampaui |
| Auto Restart | Aktif | Restart bila proses keluar |
| Pkg Manager | `npm` | Pilih sesuai repo |
| Do not install node_module | **Centang/aktifkan** | Dependency sudah di-install di repo root; folder standalone tidak perlu `npm install` |
| More settings → Run User | `www` | Rekomendasi aaPanel; pastikan file milik `www` |
| More settings → Project Port | `3000` | Harus sama dengan `PORT`; port salah menyebabkan 502 |
| More settings → Environment Variables | Lihat 7.2 | Bisa diisi di UI atau lewat ecosystem |
| More settings → Domain names | `pm.example.com` | Opsional di sini; bisa lewat Domain Manager |
| Release port | **Jangan aktifkan** | Port 3000 harus tetap loopback; akses publik lewat Nginx |

Simpan project. Buka **Project config** dan pastikan opsi **start with the system / starts with the system** aktif agar project ikut naik saat server reboot.

> **Jangan** menjalankan `next start`. Dengan `output: 'standalone'`, entry point produksi adalah `node server.js` di `.next/standalone`.

### 7.2 Environment variables untuk project aaPanel

Project butuh variabel dari `/etc/project-man/app.env`. Ada dua cara yang didukung:

**Cara A — isi langsung di UI (paling sederhana):**

Di **PM2 Project → More settings → Environment Variables**, masukkan pasangan key/value yang sama dengan isi `/etc/project-man/app.env`:

```text
NODE_ENV=production
PORT=3000
HOSTNAME=127.0.0.1
DATABASE_URL=postgresql://project_manager:GANTI_PASSWORD@127.0.0.1:5432/project_manager?schema=public
SESSION_SECRET=HASIL_OPENSSL_RAND_BASE64_48
APP_URL=https://pm.example.com
SMTP_HOST=smtp.provideranda.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=user-smtp
SMTP_PASS=password-smtp
MAIL_FROM=Project Manager <no-reply@pm.example.com>
```

File `/etc/project-man/app.env` tetap dipakai untuk preflight CLI, migrasi, backup, dan fallback systemd. Jika Anda merotasi secret/password, perbarui **kedua tempat** (file dan UI project) lalu restart project.

**Cara B — ecosystem.config.cjs membaca `/etc/project-man/app.env` (single source of truth):**

Buat file `/www/wwwroot/project-man/ecosystem.config.cjs`:

```js
const fs = require('node:fs');

function readEnvFile(file) {
  const env = {};
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    env[match[1]] = value;
  }
  return env;
}

module.exports = {
  apps: [
    {
      name: 'project-man',
      cwd: '/www/wwwroot/project-man/.next/standalone',
      script: 'server.js',
      instances: 1,
      exec_mode: 'fork',
      env: readEnvFile('/etc/project-man/app.env'),
    },
  ],
};
```

Lalu di **PM2 Project**, set **Startup File** ke `/www/wwwroot/project-man/ecosystem.config.cjs` (path absolut; sesuaikan jika UI meminta path relatif terhadap Run Directory), biarkan field Environment Variables kosong, dan pastikan Run Directory tetap `/www/wwwroot/project-man/.next/standalone`. File `/etc/project-man/app.env` harus bisa dibaca user `www` (`root:www`, mode `640`).

Catatan: aaPanel menjalankan proses sesuai field project; setelah mengubah env atau kode, klik **Restart** di daftar project. Untuk memastikan env valid sebelum restart, jalankan manual:

```bash
set -a; . /etc/project-man/app.env; set +a
cd /www/wwwroot/project-man && npm run preflight:prod
```

> Berbeda dengan alternatif systemd (bagian 8), PM2 Project aaPanel tidak menjalankan hook preflight otomatis. Jalankan preflight setiap kali env berubah; jika ingin guard otomatis saat start, gunakan alternatif systemd atau wrapper Default Project (7.7).

### 7.3 Domain Manager dan Mapping

1. Buka project `project-man` → **Domain Manager**.
2. Tambahkan domain `pm.example.com` (satu domain per baris; wildcard `*.domain.com` didukung). Minimal satu domain harus ada sebelum Mapping bisa diaktifkan.
3. Buka tab **Mapping**, aktifkan Mapping. aaPanel akan membuat site PHP dan reverse-proxy domain tersebut ke project port `3000` (mendukung Nginx dan Apache).
4. Setelah Mapping aktif, tab **URL rewrite**, **Config**, **SSL**, dan **Website log** muncul di project.

Jangan membuat site reverse-proxy manual terpisah untuk domain yang sama; cukup gunakan Mapping agar konfigurasi tidak dobel.

### 7.4 SSL di project aaPanel

1. Buka tab **SSL** pada project (tersedia setelah Mapping aktif).
2. Terbitkan sertifikat Let's Encrypt untuk `pm.example.com` dan aktifkan HTTPS/Force HTTPS bila tersedia.
3. Pastikan sertifikat mencakup domain yang dipakai (termasuk `www` bila ditambahkan ke Domain Manager).
4. Jika ada redirect HTTP → HTTPS, pastikan lokasi `/.well-known/acme-challenge/` tetap bisa diakses lewat HTTP agar renewal otomatis tidak gagal. Jangan hapus lokasi ACME dari konfigurasi site yang dibuat aaPanel.

### 7.5 Hardening Nginx lewat tab Config

Buka **project → Config** (setelah Mapping aktif). Konfigurasi ini adalah site Nginx yang dibuat aaPanel untuk domain Anda. Sesuaikan tanpa menghapus blok SSL/ACME yang dikelola aaPanel:

- **Upload limit:** tambahkan/ubah di blok `server` 443:
  ```nginx
  client_max_body_size 5m;
  ```
  Default aaPanel 1m akan memblokir upload gambar proyek (maks 2 MB) dan lampiran tugas (maks 3 MB/upload). Nilai 5m memberi margin multipart.
- **Proxy headers** di blok `location /` yang meneruskan ke project:
  ```nginx
  proxy_http_version 1.1;
  proxy_set_header Host $host;
  proxy_set_header X-Real-IP $remote_addr;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  proxy_set_header X-Forwarded-Proto $scheme;
  proxy_set_header Connection "";
  proxy_read_timeout 60s;
  ```
- **Hapus location statis regex** bawaan template lama aaPanel, misalnya `location ~ .*\.(js|css|jpg|png|gif|ico)$` atau sejenisnya. Jika dibiarkan, request `/_next/static/...` bisa dijawab Nginx (404) alih-alih diteruskan ke Next.js. Semua halaman dan aset Next.js harus lewat `proxy_pass` ke `127.0.0.1:3000`.
- **HSTS** (aktifkan setelah HTTPS terbukti normal):
  ```nginx
  add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
  ```
- **Rate limit (opsional):** tambahkan zone di blok `http { }` pada `/www/server/nginx/conf/nginx.conf` (lihat [`deploy/aapanel/nginx-http-limits.conf`](../deploy/aapanel/nginx-http-limits.conf)):
  ```nginx
  limit_req_zone $binary_remote_addr zone=pm_auth_limit:10m rate=20r/m;
  limit_req_zone $binary_remote_addr zone=pm_api_limit:10m rate=120r/m;
  ```
  Lalu di lokasi yang sesuai:
  ```nginx
  location ~ ^/api/auth/(login|register|forgot-password|reset-password)$ {
      limit_req zone=pm_auth_limit burst=10 nodelay;
      proxy_pass http://127.0.0.1:3000;
  }
  location /api/ {
      limit_req zone=pm_api_limit burst=40 nodelay;
      proxy_pass http://127.0.0.1:3000;
  }
  ```
  Jika tidak ingin mengubah `nginx.conf` global, lewati rate limit Nginx; aplikasi tetap membatasi login di database.
- **Referensi konfigurasi lengkap:** [`deploy/aapanel/nginx-project-man.conf`](../deploy/aapanel/nginx-project-man.conf). File ini bisa dipakai sebagai acuan manual/systemd; untuk site hasil Mapping, terapkan direktif yang sama di tab **Config** dan pertahankan path sertifikat serta blok ACME milik aaPanel.

Tes dan reload Nginx:

```bash
/www/server/nginx/sbin/nginx -t
/www/server/nginx/sbin/nginx -s reload
```

Jika `nginx -t` gagal `unknown "pm_auth_limit" zone`, berarti zone di `nginx.conf` belum ditambahkan; tambahkan atau komentari dulu baris `limit_req`.

### 7.6 Start, verifikasi, dan operasional project

1. Di daftar **Node.js Project**, klik **Start** pada `project-man` (status harus running; PID/CPU/RAM tampil).
2. Cek log runtime lewat tab **Project log** atau dari SSH:
   ```bash
   curl -sS http://127.0.0.1:3000/api/health; echo
   ss -lntp | grep 3000   # harus 127.0.0.1:3000
   ```
   Output health yang benar:
   ```json
   {"status":"ok","database":"ok","timestamp":"..."}
   ```
3. Cek dari domain:
   ```bash
   curl -fsS https://pm.example.com/api/health; echo
   curl -sI https://pm.example.com/login | sed -n '1,25p'
   curl -s -o /dev/null -w 'http_redirect=%{http_code}\n' http://pm.example.com/
   curl -s -o /dev/null -w 'csrf_check=%{http_code}\n' -X POST https://pm.example.com/api/auth/login \
     -H 'Content-Type: application/json' -d '{}'
   ```
   Hasil yang diharapkan: health 200, HTTP redirect 301, `csrf_check` 403, header HSTS/keamanan ada, tanpa `X-Powered-By`.
4. Gunakan tab **Service status**, **Load status**, **Project log**, dan **Website log** untuk troubleshooting.
5. **Backup/Restore** di daftar project aaPanel adalah backup file project/site, **bukan** pengganti backup database PostgreSQL. Tetap jalankan backup database di bagian 10.

### 7.7 Alternatif Default Project dan catatan Scan Import

**Default Project** cocok bila Anda ingin start command custom. Dokumentasi aaPanel menyebut field: Path, Project Name, Run User, Node.js runtime, Pkg Manager, Install dependencies, Start command (wajib), Project Port (wajib), dan More settings (remark, domain). Environment variables tidak tercantum untuk Default Project, jadi gunakan wrapper yang memuat `/etc/project-man/app.env`:

Buat `/www/wwwroot/project-man/scripts/start-aapanel.sh`:

```bash
#!/usr/bin/env bash
set -euo pipefail
set -a
. /etc/project-man/app.env
set +a

# Pastikan node yang dipakai adalah Node v22 yang dipilih di aaPanel.
# Jika `node` tidak ditemukan saat start, ganti dengan path absolut, mis.:
# NODE_BIN=/www/server/nodejs/v22.14.0/bin/node
NODE_BIN="${NODE_BIN:-node}"

"$NODE_BIN" /www/wwwroot/project-man/scripts/preflight-prod.mjs
cd /www/wwwroot/project-man/.next/standalone
exec "$NODE_BIN" server.js
```

```bash
chmod 750 /www/wwwroot/project-man/scripts/start-aapanel.sh
chown www:www /www/wwwroot/project-man/scripts/start-aapanel.sh
```

Di **Add Project → Default Project**:

| Field | Nilai |
| --- | --- |
| Path | `/www/wwwroot/project-man` |
| Project Name | `project-man` |
| Run User | `www` |
| Node.js runtime | `v22` |
| Pkg Manager | `npm` |
| Install dependencies | Nonaktifkan (dependency sudah di-install & di-build manual) |
| Start command | `bash /www/wwwroot/project-man/scripts/start-aapanel.sh` |
| Project Port | `3000` |
| More settings → Domain | `pm.example.com` (atau lewat Domain Manager) |

Setelah itu lakukan Mapping, SSL, dan hardening Config seperti bagian 7.3–7.6. Port yang salah biasanya menyebabkan **502 Bad Gateway**; pastikan project port `3000` dan aplikasi listen di `127.0.0.1:3000`.

**Scan Import** tidak dipakai untuk deploy baru ini karena hanya mendukung proses `npm`/`pnpm`/`yarn`/PM2 dan tidak mendukung command `node` langsung, script custom, systemd, atau Docker. Fitur ini berguna untuk mengimpor project PM2 yang sudah berjalan sebelumnya.

---

## 8. Alternatif: systemd + Nginx manual

Gunakan bagian ini hanya jika Anda **tidak** memakai aaPanel Node.js Project untuk process management. Jangan menjalankan systemd dan project aaPanel sekaligus pada port 3000.

Unit systemd sudah tersedia di [`deploy/aapanel/project-man.service`](../deploy/aapanel/project-man.service) (memakai `User=www`, `EnvironmentFile=/etc/project-man/app.env`, dan `ExecStartPre` preflight):

```bash
cp /www/wwwroot/project-man/deploy/aapanel/project-man.service /etc/systemd/system/project-man.service
NODE_BIN_DIR="$(dirname "$(command -v node)")"
sed -i "s#^Environment=PATH=.*#Environment=PATH=${NODE_BIN_DIR}:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin#" /etc/systemd/system/project-man.service
grep -E '^(User|Group|WorkingDirectory|EnvironmentFile|Environment|ExecStart)' /etc/systemd/system/project-man.service
systemctl daemon-reload
systemctl enable --now project-man
systemctl status project-man --no-pager
```

Untuk Nginx manual:

1. Buat site di **aaPanel → Website → Add Site** dengan root kosong `/www/wwwroot/project-man-public` dan PHP **Static/Pure static**.
2. Aktifkan **SSL → Let's Encrypt** dan **Force HTTPS**.
3. Salin template site config (ganti domain dan pastikan path sertifikat sesuai):
   ```bash
   DOMAIN="pm.example.com"
   sed "s/pm\.example\.com/${DOMAIN}/g" \
     /www/wwwroot/project-man/deploy/aapanel/nginx-project-man.conf \
     > /www/server/panel/vhost/nginx/${DOMAIN}.conf
   /www/server/nginx/sbin/nginx -t && /www/server/nginx/sbin/nginx -s reload
   ```
4. Jika memakai rate limit di template, tambahkan zone dari `deploy/aapanel/nginx-http-limits.conf` ke blok `http { }` pada `/www/server/nginx/conf/nginx.conf` terlebih dahulu.
5. Verifikasi dengan perintah `curl` yang sama seperti bagian 7.6.

---

## 9. Uji fungsional di browser

Buka `https://pm.example.com`:

1. Login dengan akun admin yang dibuat di langkah 6.
2. Buat proyek, tambahkan task, checklist, komentar.
3. Upload gambar proyek (maks 2 MB) dan lampiran tugas (PDF/PNG/JPG/WebP, maks 2 MB/file, 3 MB/upload) — pastikan tidak ada 413.
4. Logout lalu login lagi (cookie `pm_session` harus tersimpan; jika selalu kembali ke `/login`, cek HTTPS/`APP_URL`).
5. Uji **Forgot password** dengan email Anda; pastikan email masuk dari `MAIL_FROM`. Jika gagal, cek **Project log** aaPanel atau:
   ```bash
   journalctl -u project-man -n 100 --no-pager | grep -E 'mail_failed|error'
   ```
   dan pastikan outbound SMTP (587/465) tidak diblokir provider VPS.

---

## 10. Backup harian & restore drill

### 10.1 Konfigurasi backup

Buat file backup env (tanpa password di URL; gunakan `PGPASSWORD`):

```bash
cp /www/wwwroot/project-man/deploy/aapanel/backup.env.example /etc/project-man/backup.env
nano /etc/project-man/backup.env
```

Sesuaikan minimal:
- `PGPASSWORD` = password database.
- `BACKUP_DIR=/www/backup/project-man`.
- `BACKUP_KEEP=14`.
- `PATH` harus memuat bin Node **dan** bin PostgreSQL 16. Contoh:
  ```bash
  PATH="/www/server/nodejs/v22.14.0/bin:/usr/lib/postgresql/16/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
  ```
  (`backup-db.sh` memanggil `node` untuk parsing URL dan `pg_dump` untuk dump.)

Amankan & pasang wrapper:

```bash
chmod 600 /etc/project-man/backup.env
cp /www/wwwroot/project-man/deploy/aapanel/project-man-backup.sh /usr/local/sbin/project-man-backup.sh
chmod 700 /usr/local/sbin/project-man-backup.sh
mkdir -p /www/backup/project-man && chmod 700 /www/backup/project-man
/usr/local/sbin/project-man-backup.sh
ls -lh /www/backup/project-man
```

Output harus `Backup OK: ...` dan terbentuk `.dump` + `.dump.sha256`.

### 10.2 Jadwalkan di aaPanel Cron

Buka **aaPanel → Cron → Add Task**:

- Type: **Shell Script**
- Name: `project-man-backup`
- Period: harian `02:00` (atau sesuai kebijakan)
- Script:
  ```bash
  /usr/local/sbin/project-man-backup.sh >> /var/log/project-man-backup.log 2>&1
  ```

Klik **Run** untuk tes manual, lalu cek:

```bash
tail -n 20 /var/log/project-man-backup.log
ls -lh /www/backup/project-man
```

### 10.3 Salinan offsite terenkripsi (wajib untuk produksi)

Backup di server yang sama bukan backup jika disk/server hilang. Contoh dengan `rclone` (sesuaikan remote) atau `scp`:

```bash
# contoh setelah rclone configured:
rclone copy /www/backup/project-man remote:project-man-backup --include 'project_manager_*.dump*'
```

Enkripsi sebelum keluar server bila perlu, mis. dengan `age` atau `gpg`. Simpan kunci terpisah dari backup. Retensi minimum PRD: 7 salinan harian; `BACKUP_KEEP=14` memberi margin. Salin arsip mingguan/bulanan ke lokasi terpisah sebelum rotasi menghapusnya.

### 10.4 Restore drill bulanan (database terisolasi)

`scripts/restore-drill.sh` membuat database `<db>_drill_<UTC>`, me-restore, memverifikasi tabel inti + migrasi, dan **tidak menghapus** database drill (operator yang menghapus setelah smoke test). Skrip membutuhkan role yang boleh `CREATE DATABASE`, jadi jangan pakai role aplikasi `project_manager` untuk drill.

Buat role drill khusus (sekali):

```bash
openssl rand -base64 24 | tr '+/' '-_' | tr -d '='
su - postgres -c "psql -c \"CREATE ROLE project_manager_drill LOGIN CREATEDB PASSWORD 'GANTI_PASSWORD_DRILL';\""
```

Jalankan drill:

```bash
set -a; . /etc/project-man/backup.env; set +a
cd /www/wwwroot/project-man
DATABASE_URL="postgresql://project_manager_drill:GANTI_PASSWORD_DRILL@127.0.0.1:5432/project_manager?schema=public" \
  bash scripts/restore-drill.sh
```

Skrip akan mencetak `DRILL OK: ...` dan perintah `DROP DATABASE` untuk pembersihan. Catat hasil di tabel *Restore test notes* pada `docs/OPERATIONS.md`. Jangan arahkan drill ke database produksi aktif.

---

## 11. Monitoring & log

- **Health check:** `GET https://pm.example.com/api/health` → `200` jika aplikasi + DB sehat, `503` jika DB bermasalah.
- Tambahkan cron aaPanel tiap 5 menit (contoh):
  ```bash
  curl -fsS --max-time 5 https://pm.example.com/api/health >/dev/null || echo "health failed $(date -Is)" >> /var/log/project-man-health.log
  ```
- Gunakan monitoring eksternal (Uptime Kuma/Healthchecks.io) agar tahu jika server mati total.
- **Project log** aaPanel menampilkan output runtime project; **Website log** (setelah Mapping) menampilkan access/error/security scan log; **Load status** menampilkan resource, koneksi jaringan, dan open files.
- Log aplikasi berupa JSON di journald (systemd) atau Project log (aaPanel):
  ```bash
  journalctl -u project-man -f
  journalctl -u project-man --since '1 hour ago' | grep '"level":"error"'
  ```
  Event penting: `api.request` (`method`, `status`, `durationMs`, `requestId`), `api.unhandled_error`, `api.csrf_rejected`, `auth.login.failed`, `auth.login.success`, `auth.password_reset.mail_failed`, `health.database_failed`.
- Batasi retensi log agar disk tidak penuh:
  ```bash
  journalctl --vacuum-time=30d
  ```
  atau atur `SystemMaxUse=` di `/etc/systemd/journald.conf` lalu `systemctl restart systemd-journald`. Bersihkan juga log aaPanel secara berkala.
- Alert minimal: error log, lonjakan `api.csrf_rejected`, lonjakan `auth.login.failed`, health gagal.

---

## 12. Update & rollback

### Update rilis

```bash
# 1) Backup dulu
/usr/local/sbin/project-man-backup.sh

# 2) Ambil kode baru (atau pull lewat Git Manager di project aaPanel)
cd /www/wwwroot/project-man
git pull --ff-only

# 3) Install & build
npm ci --include=dev
set -a; . /etc/project-man/app.env; set +a
npm run preflight:prod
npm run db:deploy
npm run build
mkdir -p .next/standalone/.next
cp -a .next/static .next/standalone/.next/static
if [ -d public ]; then cp -a public .next/standalone/; fi

# 4) Kepemilikan & restart
chown -R www:www /www/wwwroot/project-man
chown root:www /etc/project-man/app.env
chmod 640 /etc/project-man/app.env
```

Restart:
- **aaPanel Node.js Project:** klik **Restart** pada project `project-man` (atau tombol restart di **Service status**).
- **systemd:** `systemctl restart project-man`.

Lalu cek:

```bash
curl -fsS http://127.0.0.1:3000/api/health; echo
```

### Rollback kode

Migrasi Prisma bersifat **forward-only** (tidak ada rollback otomatis). Untuk rollback kode:

```bash
cd /www/wwwroot/project-man
git checkout <tag-atau-commit-stabil-sebelumnya>
npm ci --include=dev
set -a; . /etc/project-man/app.env; set +a
npm run build
mkdir -p .next/standalone/.next && cp -a .next/static .next/standalone/.next/static
chown -R www:www /www/wwwroot/project-man
```

Restart project lewat aaPanel (atau `systemctl restart project-man`). Jika migrasi baru tidak kompatibel dengan kode lama, pulihkan database dari backup terakhir (koordinasi dengan operator; jangan restore ke database produksi tanpa persetujuan dan backup baru).

---

## 13. Troubleshooting

| Gejala | Penyebab umum | Solusi |
| --- | --- | --- |
| `502 Bad Gateway` | Project port salah, service mati, atau Mapping salah | Menurut docs aaPanel: cek **Project Port**, **Service status**, dan **Mapping**; cek juga `Project log` dan `ss -lntp \| grep 3000` |
| `node: command not found` / versi Node salah | Command line/Command version belum diset atau sesi SSH lama | Set **Node version manager → Command line ver** atau **Command version** ke v22, lalu reconnect SSH. Project yang berjalan tidak otomatis restart saat versi command-line diganti |
| Domain tidak terbuka | Domain belum ditambahkan, Mapping nonaktif, port belum terbuka, atau SSL salah | Cek **Domain Manager**, pastikan **Mapping** aktif, port 80/443 terbuka, dan sertifikat SSL mencakup domain |
| PM2 Monitor tidak ada data | PM2 berjalan di user/instance berbeda atau daemon error | Pastikan PM2 instance berjalan di user yang diharapkan (mis. `www`), klik **Refresh**, cek daemon/RPC socket dan runtime Node |
| Project gagal start karena `npm install` di folder standalone | Opsi install dependencies aktif | Aktifkan **Do not install node_module** di PM2 Project; install dependency hanya di repo root lalu build |
| `413 Request Entity Too Large` saat upload | Nginx masih default 1m / config belum reload | Tambahkan `client_max_body_size 5m;` di tab **Config** (atau site config manual), lalu `nginx -t && nginx -s reload` |
| Login browser `403 CSRF_REJECTED` | `APP_URL` beda domain/skema/trailing slash; header proxy hilang | Samakan `APP_URL=https://domain` tanpa `/`; restart project; pastikan `Host` dan `X-Forwarded-Proto` di-set Nginx |
| Login sukses tapi kembali ke `/login` | Cookie `Secure` tidak tersimpan karena akses HTTP / sertifikat tidak valid | Pastikan HTTPS/Force HTTPS aktif dan buka via `https://` |
| CSS/JS 404, halaman tanpa gaya | `.next/static` belum disalin ke standalone, atau location regex statis aaPanel mencuri `/_next/static` | Copy ulang `.next/static` ke `.next/standalone/.next/static`; hapus location regex statis di tab **Config** / site config |
| `npm run build` gagal / OOM | RAM 1 GB / devDependencies tidak terpasang | Tambah swap 2 GB; jalankan `npm ci --include=dev` sebelum build |
| Preflight gagal `placeholder`/`APP_URL`/SMTP | Env belum diisi atau typo | Edit `/etc/project-man/app.env` (dan UI Environment Variables bila memakai Cara A), source ulang, jalankan `npm run preflight:prod` |
| Env tidak terbaca oleh project aaPanel | Hanya diisi di file, tidak di UI/ecosystem | Isi Environment Variables di PM2 Project atau gunakan `ecosystem.config.cjs` yang membaca `/etc/project-man/app.env`; restart project |
| `password authentication failed` / DB refused | Password salah/karakter khusus tak di-encode; PostgreSQL tidak listen lokal | Uji `psql`; cek `listen_addresses`; gunakan password URL-safe |
| `prisma migrate deploy` gagal koneksi | Environment belum di-source | `set -a; . /etc/project-man/app.env; set +a` lalu ulangi |
| Backup: `node: command not found` | `PATH` di `backup.env` tidak memuat bin Node | Tambahkan direktori bin Node ke `PATH` di `/etc/project-man/backup.env` |
| Backup: `pg_dump: server version mismatch` | Client `pg_dump` lebih lama dari server | Install `postgresql-client-16`; arahkan `PATH` ke `/usr/lib/postgresql/16/bin` |
| Restore drill: `permission denied to create database` | Memakai role aplikasi tanpa `CREATEDB` | Gunakan role drill khusus dengan `CREATEDB` (lihat langkah 10.4) |
| Email reset/undangan tidak terkirim | SMTP salah/blokir outbound/`SMTP_SECURE` salah | Cek Project log / `mail_failed`; uji port 587/465; untuk 465 set `SMTP_SECURE=true`; undangan bisa di-**Resend** |
| `next start` warning standalone | Menjalankan `next start` padahal output standalone | Jalankan `node server.js` dari `.next/standalone` (PM2 Project/Default wrapper/systemd sudah benar) |

---

## 14. Checklist akhir go-live

- [ ] `https://pm.example.com/api/health` → 200 `status: ok`
- [ ] `http://` redirect 301 ke `https://`
- [ ] `ss -lntp`: 3000 & 5432 hanya `127.0.0.1`; firewall publik hanya 80/443
- [ ] Project aaPanel `project-man` berstatus running, start-with-system aktif, port 3000 benar
- [ ] Domain ada di Domain Manager, Mapping aktif, SSL valid, Config Nginx ter-hardening
- [ ] Login/logout, buat proyek/task, upload gambar & lampiran berhasil
- [ ] Forgot password mengirim email dan link reset berfungsi
- [ ] Backup harian aaPanel sukses, checksum valid, ada salinan offsite terenkripsi
- [ ] Restore drill minimal sekali berhasil dan database drill sudah dihapus
- [ ] Monitoring health + alert error aktif; retensi log diatur
- [ ] Prosedur update & rollback diketahui; tidak menjalankan `db:seed` di produksi
