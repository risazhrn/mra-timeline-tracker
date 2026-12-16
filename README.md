# MRA Group · Timeline Tracker

Aplikasi tim untuk memantau project MRA Group. Setiap project punya beberapa agenda, dan setiap agenda punya task list. Setiap project juga ditandai dengan unit bisnis yang dibantunya (F&B, Retail, Media, …).

## Setup

1. Buat project di [Supabase](https://supabase.com).
2. Buka **SQL Editor** dan jalankan file di `supabase/migrations/` berurutan, lalu `supabase/seed_admin.sql` untuk membuat akun admin. Jika ingin contoh data, lanjutkan dengan `supabase/seed.sql`. Panduannya ada di [supabase/README.md](supabase/README.md).
   Di dasbor Supabase, matikan **Authentication → Sign In / Providers → "Allow new users to sign up"**.
3. Salin `.env.example` ke `.env`. Isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` dari **Project Settings → API Keys**.
4. Jalankan aplikasi:
   ```bash
   npm install
   npm run dev
   ```
   Lalu buka http://localhost:3000 dan masuk dengan akun admin.

## Login

- Semua halaman butuh login (email + password). Pengunjung yang belum login diarahkan ke `/login`; sesi bertahan antar kunjungan sampai menekan **Keluar** (di sidebar, atau ikon di bar atas versi mobile).
- Hanya ada peran **admin** dengan akses penuh. Tidak ada pendaftaran atau halaman kelola akun: akun dibuat dan dinonaktifkan dari database (lihat [supabase/README.md](supabase/README.md)).

## Halaman

- **Dashboard**: ringkasan angka, agenda minggu ini (termasuk yang terlambat), daftar eskalasi, dan progress per project.
- **Roadmap**: pusat kerja tim. Setiap project tampil sebagai blok bernomor, setiap agenda satu baris dengan bar di sumbu bulan + Week 1–4 (Week 1 = tgl 1–7, 2 = 8–14, 3 = 15–21, 4 = 22 sampai akhir bulan; lebar tiap minggu sesuai jumlah harinya). Rentang 1, 3, 6, atau 12 bulan, bergulir ke samping bila tidak muat.
  - Klik bar untuk membuka card agenda.
  - Drag bar untuk menggeser tanggal, tarik ujung bar untuk mengubah durasi.
  - Klik dua kali area kosong di blok project untuk menambah agenda di tanggal itu.
  - "+ Project", ubah, dan hapus project ada di Roadmap; "+N agenda di luar rentang" membuka daftar agenda lain project itu.
  - Tab **Project**: kartu setiap project. Klik nama project (di kartu atau di timeline) untuk membuka halaman detail project (timeline, daftar agenda, progres).
  - Mode **Presentasi**: layar penuh, menyesuaikan ukuran layar, hanya baca.
  - Alamat lama `/calendar`, `/projects`, dan `/projects/<id>` dialihkan ke Roadmap (tab dan halaman detail yang sesuai).
- **Unit Bisnis**: tambah, ganti nama, dan hapus unit bisnis.
- **Pengaturan**: bahasa, tampilan, warna status agenda (seluruh tim), deadline, default, dashboard, sinkron & animasi.

**Card agenda** terbuka saat sebuah agenda diklik di halaman mana pun. Setiap perubahan di card tersimpan otomatis. Isinya:
- Judul, tanggal, dan project agenda.
- Checklist task. Klik kotak untuk mengganti status: ☐ belum → ✓ selesai → – pending.
- Progress "Done x / y".
- "Need to escalate to": satu atau beberapa nama (Bapak/Ibu …) sebagai tag yang bisa ditambah dan dihapus, serta catatan.

**Status block agenda:**

| Status | Kapan | Warna bawaan |
|---|---|---|
| Belum selesai | kondisi selain dua di bawah | putih |
| Ada pending | minimal satu task berstatus pending | oranye |
| Semua selesai | semua task sudah dicentang | hijau |

Warna dan label ketiga status ini bisa diubah di halaman Pengaturan.

Tema terang/gelap bisa diganti lewat tombol di kanan atas.

> Login belum ada. Siapa pun yang punya URL aplikasi bisa membaca dan mengubah data.
