# Panduan Menggunakan Fitur Divisions

Dokumen ini menjelaskan cara membuat dan menggunakan **Divisions** (divisi) di Project Manager.

## 1. Konsep dasar

- **Divisi** adalah pengelompokan opsional di dalam satu tim/workspace.
- Satu member, satu undangan, dan satu project dapat terhubung ke **maksimal satu divisi**.
- Divisi **tidak membatasi visibilitas**. Semua member tim tetap dapat melihat semua project dan task tim.
- Nama divisi harus unik di dalam satu tim (tidak membedakan huruf besar/kecil). Contoh: `Engineering` dan `engineering` dianggap sama.
- Divisi bersifat per tim. Divisi tim A tidak terlihat di tim B.

### Arti "Unassigned"

Label **Unassigned** atau **No division** berarti data tersebut **belum dimasukkan ke divisi mana pun**. Ini kondisi normal dan bukan error. Untuk mengisinya, buat divisi terlebih dahulu, lalu pilih divisi tersebut dari form member, undangan, atau project.

## 2. Peran dan akses

| Aksi | ADMIN | MEMBER |
| --- | --- | --- |
| Melihat daftar divisi | Ya | Ya |
| Membuat divisi | Ya | Tidak |
| Mengubah/menghapus divisi | Ya | Tidak |
| Mengatur divisi member | Ya | Tidak |
| Memilih divisi saat menambah/mengundang member | Ya | Tidak |
| Memilih divisi pada project | Ya | Tidak (hanya melihat badge/filter) |
| Melihat badge dan memfilter project per divisi | Ya | Ya |

Jika tombol **New division** tidak muncul di halaman Divisions, kemungkinan Anda login sebagai `MEMBER` atau belum memiliki tim aktif. Minta ADMIN tim untuk membuat divisi atau mengubah role Anda.

## 3. Membuat divisi

1. Pastikan tim/workspace yang benar sedang aktif (lihat pemilih tim di sidebar).
2. Buka menu **Divisions** di sidebar, atau buka langsung `/divisions`.
3. Sebagai ADMIN, klik tombol **New division**.
4. Isi:
   - **Division name** — wajib, maksimal 80 karakter, unik per tim.
   - **Description** — opsional, maksimal 500 karakter.
5. Klik **Create division**.
6. Divisi baru langsung muncul di daftar divisi dan pilihan divisi di halaman Members serta Projects.

Contoh nama divisi: `Engineering`, `Design`, `Marketing`, `Operations`, `Finance`.

## 4. Mengubah dan menghapus divisi

### Mengubah
1. Buka `/divisions`.
2. Klik **Edit** pada divisi yang diinginkan.
3. Ubah nama atau deskripsi, lalu klik **Save changes**.
4. Perubahan nama otomatis terlihat pada member, undangan, dan project yang memakai divisi tersebut.

### Menghapus
1. Buka `/divisions`.
2. Klik **Delete** pada divisi.
3. Konfirmasi dengan **Delete division**.

Saat divisi dihapus:
- Member, undangan, dan project **tidak ikut terhapus**.
- Relasi mereka menjadi `Unassigned` / tanpa divisi.
- Project dan task tetap utuh.

## 5. Mengatur divisi member

### Member yang sudah ada
1. Buka menu **Members** (`/members`).
2. Sebagai ADMIN, pada baris member terdapat dropdown divisi di samping dropdown role.
3. Pilih divisi yang diinginkan, atau pilih **Unassigned** untuk melepas divisi.
4. Perubahan langsung tersimpan.

### Menambah member baru
1. Di halaman **Members**, klik **Add member**.
2. Isi nama, email, password, dan role.
3. Pilih divisi pada field **Division** (opsional).
4. Klik **Add member**. Member langsung masuk ke divisi yang dipilih.

### Mengundang member
1. Di halaman **Members**, klik **Invite member**.
2. Isi email dan role.
3. Pilih divisi pada field **Division** (opsional).
4. Klik **Send invitation**.
5. Saat undangan diterima, member otomatis mendapat divisi tersebut.
6. Jika divisi tersebut dihapus sebelum undangan diterima, undangan tetap valid dan member masuk tanpa divisi.

## 6. Mengatur divisi pada project

### Saat membuat project
1. Buka menu **Projects** (`/projects`).
2. Sebagai ADMIN, klik tombol tambah project.
3. Isi nama, deskripsi, status, dan pilih **Division** (opsional).
4. Simpan project.

### Saat mengedit project
1. Buka kartu project atau halaman detail project.
2. Sebagai ADMIN pada project aktif, klik **Edit project**.
3. Pilih atau ubah **Division**, lalu simpan.
4. Project yang diarsipkan tidak dapat diedit sampai dipulihkan.

Divisi project ditampilkan sebagai badge pada kartu project dan halaman detail project.

## 7. Melihat dan memfilter project berdasarkan divisi

1. Buka `/projects`.
2. Jika tim sudah memiliki minimal satu divisi, akan muncul filter **Division** di samping filter status.
3. Pilih divisi lalu klik **Filter**.
4. Project akan ditampilkan hanya untuk divisi tersebut.
5. Untuk melihat semua project, ketik URL `/projects` atau pilih **All divisions** lalu klik **Filter**.
6. Filter dapat dikombinasikan dengan filter status dan arsip.

Filter divisi hanya muncul jika tim sudah memiliki divisi. Jika belum ada divisi, buat terlebih dahulu di `/divisions`.

## 8. Aturan dan validasi

- Nama divisi wajib diisi dan unik per tim tanpa membedakan huruf besar/kecil.
- Panjang nama maksimal 80 karakter; deskripsi maksimal 500 karakter.
- `divisionId` harus milik tim yang sama dengan member, undangan, atau project. Menggunakan divisi dari tim lain akan ditolak.
- Hanya ADMIN yang dapat membuat, mengubah, menghapus divisi, serta mengubah divisi member/project/undangan.
- Member lain tetap dapat melihat daftar divisi, badge project, dan menggunakan filter divisi.
- Menghapus divisi menggunakan `ON DELETE SET NULL`, sehingga tidak ada data member/project yang hilang.

## 9. API (untuk integrasi)

Semua endpoint membutuhkan sesi login dan header tim aktif (`pm_team` / mekanisme aktif tim yang sama dengan endpoint tim lain).

| Method | Path | Akses | Fungsi |
| --- | --- | --- | --- |
| `GET` | `/api/divisions` | Member tim | Daftar divisi tim aktif |
| `POST` | `/api/divisions` | ADMIN | Membuat divisi baru |
| `PATCH` | `/api/divisions/[id]` | ADMIN | Mengubah nama/deskripsi divisi |
| `DELETE` | `/api/divisions/[id]` | ADMIN | Menghapus divisi |

Contoh body `POST /api/divisions`:

```json
{
  "name": "Engineering",
  "description": "Tim produk dan rekayasa"
}
```

Contoh body `PATCH /api/divisions/[id]`:

```json
{
  "name": "Product Engineering",
  "description": "Tim produk dan rekayasa"
}
```

Field `divisionId` juga dapat dikirim (bernilai ID divisi atau `null`) pada:

- `POST /api/teams/members`
- `PATCH /api/teams/members/[userId]`
- `POST /api/teams/invitations`
- `POST /api/projects`
- `PATCH /api/projects/[id]`

## 10. Troubleshooting

| Masalah | Penyebab umum | Solusi |
| --- | --- | --- |
| Tidak ada tombol **New division** | Anda bukan ADMIN atau belum punya tim aktif | Minta ADMIN membuat divisi / pilih tim aktif |
| Nama divisi ditolak | Nama sudah dipakai di tim yang sama (termasuk beda kapitalisasi) | Gunakan nama lain |
| Divisi tidak muncul di form member/project | Divisi belum dibuat di tim aktif | Buat di `/divisions`, lalu refresh halaman |
| Data masih **Unassigned** | Belum dipilih divisi saat membuat/mengedit data | Edit member/project dan pilih divisi |
| Filter divisi tidak muncul di Projects | Tim belum memiliki divisi | Buat minimal satu divisi |
| Divisi hilang dari member/project | Divisi dihapus | Data tetap aman; buat divisi baru lalu assign ulang |

## 11. Batasan saat ini

- Satu member/project/undangan hanya dapat memiliki satu divisi.
- Belum ada fitur pindah divisi massal (bulk assign).
- Belum ada halaman khusus per divisi untuk melihat semua isinya sekaligus; gunakan filter project dan daftar member.
- Divisi bukan mekanisme hak akses/visibilitas.
