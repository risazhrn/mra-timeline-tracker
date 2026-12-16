# Database (Supabase)

Jalankan file di **Supabase Dashboard → SQL Editor**, berurutan:

| File | Kapan |
|---|---|
| `migrations/001_init.sql` | Hanya untuk database **baru** (database yang sudah berjalan sudah punya isinya). |
| `migrations/002_tidy_and_status_colors.sql` | Semua database. Aman dijalankan ulang. |
| `migrations/003_escalate_to_list.sql` | Semua database. Aman dijalankan ulang. |
| `migrations/004_auth_admin.sql` | Semua database. Login + peran admin. Aman dijalankan ulang. **Jalankan bersamaan dengan deploy versi aplikasi yang punya halaman login** (lihat di bawah). |
| `seed_admin.sql` | Setelah 004: membuat akun admin (juga untuk reset password atau menambah admin). |
| `seed.sql` | Opsional: contoh data dari sketsa awal. |

Perubahan schema berikutnya: buat file baru `migrations/NNN_<nama>.sql` dengan nomor berikutnya, jangan mengubah file yang sudah dijalankan.
Setiap tabel baru perlu RLS dengan policy `"admin all" ... to authenticated using (public.is_admin()) with check (public.is_admin())` dan `GRANT select, insert, update, delete ... to authenticated`, seperti di 004. Jangan beri akses ke `anon`.

## Login dan akun (004)

- Hanya ada satu peran: **admin**, dengan akses baca/tulis penuh.
- Akses butuh dua hal: user sudah login, **dan** punya baris di tabel `public.profiles` dengan `role = 'admin'`. User di `auth.users` tanpa baris `profiles` tidak bisa melihat apa pun.
- Role `anon` (publishable key tanpa login) tidak punya akses ke tabel data sama sekali. Karena itu, setelah 004 dijalankan, aplikasi versi lama (tanpa login) berhenti bisa membaca data. Jalankan 004 tepat saat versi dengan login di-deploy.
- Tidak ada pendaftaran di aplikasi dan tidak ada halaman kelola akun. Semua akun dibuat dari database.

### Langkah manual di dasbor Supabase (wajib)

**Authentication → Sign In / Providers → matikan "Allow new users to sign up".**
Tanpa ini, siapa pun yang punya publishable key (ada di browser) bisa mendaftar lewat API Supabase. Akun seperti itu tetap tidak mendapat data karena tidak punya baris `profiles`, tapi pendaftaran sebaiknya ditutup.

### Membuat admin pertama (`seed_admin.sql`)

1. Buka SQL Editor, tempel isi `seed_admin.sql`.
2. Di bagian atas, isi `v_email` dan `v_password` (minimal 8 karakter). `v_name` sudah terisi `MRA Digital`.
   Isi password **hanya di editor**: jangan simpan ke file dan jangan commit.
3. Run. Muncul notice `Admin <email> siap`.
4. Menjalankan ulang dengan email yang sama akan mengganti password dan nama, jadi skrip yang sama dipakai untuk reset password. Ganti `v_email` untuk menambah admin lain.

Skrip ini menulis langsung ke skema `auth` milik Supabase, yang bisa berubah antar versi. Kalau insert gagal karena kolom berubah: buat user lewat **Authentication → Users → Add user** (centang *Auto Confirm User*), lalu jalankan `seed_admin.sql` lagi dengan email itu; skrip hanya akan memasang password dan baris `profiles`.

### Menguji

```sql
-- 1. Akun dan profilnya ada, email sudah terkonfirmasi
select u.email, u.email_confirmed_at, p.name, p.role
from auth.users u join public.profiles p on p.id = u.id;

-- 2. Tanpa login tidak ada akses (harus error "permission denied")
begin;
set local role anon;
select count(*) from public.projects;
rollback;
```

3. Buka aplikasi: kamu diarahkan ke `/login`. Masuk dengan akun tadi; data harus tampil.
4. Uji negatif: buat user lewat **Add user** tanpa menjalankan seed untuknya. Login dengan akun itu harus ditolak dengan pesan "Akun ini belum terdaftar sebagai admin".

### Menonaktifkan akun

Hapus barisnya dari `public.profiles` (akses langsung hilang), atau hapus user di **Authentication → Users** (profil ikut terhapus).
