# Dana Sosial HA - PQA PT SHARP

Aplikasi web progresif (PWA) berbasis **HTML5, CSS3, Vanilla JavaScript, dan Supabase** untuk mengelola iuran bulanan (Rp10.000/bulan), pengeluaran, transparansi saldo, serta sinkronisasi real-time antarperangkat.

## 1. Setup Proyek Supabase
1. Buat proyek baru di [Supabase](https://supabase.com).
2. Buka **SQL Editor** dan jalankan secara berurutan:
   - `database/schema.sql`
   - `database/policies.sql`
   - `database/seed.sql`
3. Pastikan bucket **Storage** bernama `expense-proofs` sudah aktif (otomatis dibuat oleh `policies.sql`, atau cek di menu Storage).
4. Pastikan **Realtime** aktif untuk tabel `employees`, `payments`, `expenses`, dan `informations`.

## 2. Mengatur Autentikasi Admin
1. Di Supabase Dashboard, buka **Authentication > Users > Add user**.
2. Buat akun email & password admin.
3. Salin `id` (UUID) user tersebut, lalu jalankan di SQL Editor:
   ```sql
   UPDATE public.profiles SET role = 'admin' WHERE id = 'UUID_USER_ADMIN';