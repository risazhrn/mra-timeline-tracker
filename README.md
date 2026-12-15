# MRA Group · Timeline Tracker

Aplikasi tim untuk memantau project MRA Group. Setiap project punya beberapa agenda, dan setiap agenda punya task list. Setiap project juga ditandai dengan unit bisnis yang dibantunya (F&B, Retail, Media, …).

## Setup

1. Buat project di [Supabase](https://supabase.com).
2. Buka **SQL Editor** dan jalankan file di `supabase/migrations/` berurutan. Panduannya ada di [supabase/README.md](supabase/README.md). Jika ingin contoh data, lanjutkan dengan `supabase/seed.sql`.
3. Salin `.env.example` ke `.env`. Isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` dari **Project Settings → API Keys**.
4. Jalankan aplikasi:
   ```bash
   npm install
   npm run dev
   ```
   Lalu buka http://localhost:3000

## Halaman

- **Dashboard**: ringkasan angka, agenda minggu ini (termasuk yang terlambat), daftar eskalasi, dan progress per project.
- **Calendar**: tampilan per bulan dengan kolom Week 1–Week 4 (Week 4 = tanggal 22 sampai akhir bulan), satu baris per project. Agenda tampil sebagai bar sesuai tanggalnya.
  - Klik bar untuk membuka card agenda.
  - Drag bar untuk menggeser tanggal, tarik ujung bar untuk mengubah durasi.
  - Double-click area kosong di baris project untuk menambah agenda.
- **Roadmap**: milestone setiap project dalam jendela 3 bulan.
- **Projects**: tambah, edit, dan hapus project, termasuk memilih unit bisnis yang dibantu. Halaman detail tiap project berisi timeline dan daftar agendanya.
- **Unit Bisnis**: tambah, ganti nama, dan hapus unit bisnis.
- **Pengaturan**: warna dan label block agenda per status. Berlaku untuk seluruh tim.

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
