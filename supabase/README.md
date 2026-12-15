# Database (Supabase)

Jalankan file di **Supabase Dashboard → SQL Editor**, berurutan:

| File | Kapan |
|---|---|
| `migrations/001_init.sql` | Hanya untuk database **baru** (database yang sudah berjalan sudah punya isinya). |
| `migrations/002_tidy_and_status_colors.sql` | Semua database. Aman dijalankan ulang. |
| `migrations/003_escalate_to_list.sql` | Semua database. Aman dijalankan ulang. |
| `seed.sql` | Opsional: contoh data dari sketsa awal. |

Perubahan schema berikutnya: buat file baru `migrations/NNN_<nama>.sql` dengan nomor berikutnya, jangan mengubah file yang sudah dijalankan.
Setiap tabel baru perlu RLS policy dan GRANT untuk `anon, authenticated`, seperti di 001/002.
