-- ============================================================================
-- SEED DATA AWAL: DANA SOSIAL HA - PQA PT SHARP
-- ============================================================================

-- 1. Insert Karyawan Awal
INSERT INTO public.employees (id, name, npk, section, status) VALUES
    ('11111111-1111-4111-8111-111111111101', 'ONI HARYONO', '-', 'Staff', 'active'),
    ('11111111-1111-4111-8111-111111111102', 'HERY FAJAR KURNIAWAN', '9900057', 'Staff', 'active'),
    ('11111111-1111-4111-8111-111111111103', 'TRIYANTO', '-', 'Staff', 'active')
ON CONFLICT (id) DO NOTHING;

-- 2. Insert Pembayaran Awal (Jul-2026 s.d. Dec-2026)
-- Catatan: HERY FAJAR KURNIAWAN bulan Dec-26 adalah 0 (tidak diinput sebagai pembayaran)
INSERT INTO public.payments (employee_id, amount, payment_date, period_month, period_year, description, is_migration) VALUES
    -- ONI HARYONO (Jul-Dec 2026)
    ('11111111-1111-4111-8111-111111111101', 10000, '2026-12-22', 7,  2026, 'Data migrasi awal (tanggal transaksi asli tidak tersedia)', true),
    ('11111111-1111-4111-8111-111111111101', 10000, '2026-12-22', 8,  2026, 'Data migrasi awal (tanggal transaksi asli tidak tersedia)', true),
    ('11111111-1111-4111-8111-111111111101', 10000, '2026-12-22', 9,  2026, 'Data migrasi awal (tanggal transaksi asli tidak tersedia)', true),
    ('11111111-1111-4111-8111-111111111101', 10000, '2026-12-22', 10, 2026, 'Data migrasi awal (tanggal transaksi asli tidak tersedia)', true),
    ('11111111-1111-4111-8111-111111111101', 10000, '2026-12-22', 11, 2026, 'Data migrasi awal (tanggal transaksi asli tidak tersedia)', true),
    ('11111111-1111-4111-8111-111111111101', 10000, '2026-12-22', 12, 2026, 'Data migrasi awal (tanggal transaksi asli tidak tersedia)', true),

    -- HERY FAJAR KURNIAWAN (Jul-Nov 2026)
    ('11111111-1111-4111-8111-111111111102', 10000, '2026-12-22', 7,  2026, 'Data migrasi awal (tanggal transaksi asli tidak tersedia)', true),
    ('11111111-1111-4111-8111-111111111102', 10000, '2026-12-22', 8,  2026, 'Data migrasi awal (tanggal transaksi asli tidak tersedia)', true),
    ('11111111-1111-4111-8111-111111111102', 10000, '2026-12-22', 9,  2026, 'Data migrasi awal (tanggal transaksi asli tidak tersedia)', true),
    ('11111111-1111-4111-8111-111111111102', 10000, '2026-12-22', 10, 2026, 'Data migrasi awal (tanggal transaksi asli tidak tersedia)', true),
    ('11111111-1111-4111-8111-111111111102', 10000, '2026-12-22', 11, 2026, 'Data migrasi awal (tanggal transaksi asli tidak tersedia)', true),

    -- TRIYANTO (Jul-Dec 2026)
    ('11111111-1111-4111-8111-111111111103', 10000, '2026-12-22', 7,  2026, 'Data migrasi awal (tanggal transaksi asli tidak tersedia)', true),
    ('11111111-1111-4111-8111-111111111103', 10000, '2026-12-22', 8,  2026, 'Data migrasi awal (tanggal transaksi asli tidak tersedia)', true),
    ('11111111-1111-4111-8111-111111111103', 10000, '2026-12-22', 9,  2026, 'Data migrasi awal (tanggal transaksi asli tidak tersedia)', true),
    ('11111111-1111-4111-8111-111111111103', 10000, '2026-12-22', 10, 2026, 'Data migrasi awal (tanggal transaksi asli tidak tersedia)', true),
    ('11111111-1111-4111-8111-111111111103', 10000, '2026-12-22', 11, 2026, 'Data migrasi awal (tanggal transaksi asli tidak tersedia)', true),
    ('11111111-1111-4111-8111-111111111103', 10000, '2026-12-22', 12, 2026, 'Data migrasi awal (tanggal transaksi asli tidak tersedia)', true)
ON CONFLICT (employee_id, period_month, period_year) DO NOTHING;

-- 3. Informasi Awal
INSERT INTO public.informations (title, content) VALUES
    (
        'Selamat Datang di Dana Sosial HA - PQA PT SHARP',
        'Aplikasi ini dikelola secara transparan untuk mencatat iuran bulanan karyawan (Rp10.000/bulan) serta penggunaan dana sosial di lingkungan HA - PQA PT SHARP. Seluruh karyawan dapat memantau saldo dan riwayat transaksi secara real-time tanpa login.'
    )
ON CONFLICT DO NOTHING;