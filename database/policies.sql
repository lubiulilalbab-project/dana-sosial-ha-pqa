-- ============================================================================
-- ROW LEVEL SECURITY (RLS) & STORAGE POLICIES
-- ============================================================================

-- Fungsi aman untuk mengecek apakah user yang login adalah admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'admin'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Aktifkan RLS di semua tabel
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.informations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- POLICIES: PROFILES
DROP POLICY IF EXISTS "User baca profil sendiri" ON public.profiles;
CREATE POLICY "User baca profil sendiri"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id);

-- POLICIES: EMPLOYEES (Publik bisa baca, hanya Admin bisa tulis)
DROP POLICY IF EXISTS "Publik baca employees" ON public.employees;
CREATE POLICY "Publik baca employees"
    ON public.employees FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Admin tambah employees" ON public.employees;
CREATE POLICY "Admin tambah employees"
    ON public.employees FOR INSERT
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin ubah employees" ON public.employees;
CREATE POLICY "Admin ubah employees"
    ON public.employees FOR UPDATE
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin hapus employees" ON public.employees;
CREATE POLICY "Admin hapus employees"
    ON public.employees FOR DELETE
    USING (public.is_admin());

-- POLICIES: PAYMENTS (Publik bisa baca, hanya Admin bisa tulis)
DROP POLICY IF EXISTS "Publik baca payments" ON public.payments;
CREATE POLICY "Publik baca payments"
    ON public.payments FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Admin tambah payments" ON public.payments;
CREATE POLICY "Admin tambah payments"
    ON public.payments FOR INSERT
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin ubah payments" ON public.payments;
CREATE POLICY "Admin ubah payments"
    ON public.payments FOR UPDATE
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin hapus payments" ON public.payments;
CREATE POLICY "Admin hapus payments"
    ON public.payments FOR DELETE
    USING (public.is_admin());

-- POLICIES: EXPENSES (Publik bisa baca, hanya Admin bisa tulis)
DROP POLICY IF EXISTS "Publik baca expenses" ON public.expenses;
CREATE POLICY "Publik baca expenses"
    ON public.expenses FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Admin tambah expenses" ON public.expenses;
CREATE POLICY "Admin tambah expenses"
    ON public.expenses FOR INSERT
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin ubah expenses" ON public.expenses;
CREATE POLICY "Admin ubah expenses"
    ON public.expenses FOR UPDATE
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin hapus expenses" ON public.expenses;
CREATE POLICY "Admin hapus expenses"
    ON public.expenses FOR DELETE
    USING (public.is_admin());

-- POLICIES: INFORMATIONS (Publik bisa baca, hanya Admin bisa tulis)
DROP POLICY IF EXISTS "Publik baca informations" ON public.informations;
CREATE POLICY "Publik baca informations"
    ON public.informations FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Admin tambah informations" ON public.informations;
CREATE POLICY "Admin tambah informations"
    ON public.informations FOR INSERT
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin ubah informations" ON public.informations;
CREATE POLICY "Admin ubah informations"
    ON public.informations FOR UPDATE
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin hapus informations" ON public.informations;
CREATE POLICY "Admin hapus informations"
    ON public.informations FOR DELETE
    USING (public.is_admin());

-- POLICIES: AUDIT LOGS (Hanya Admin bisa baca & tambah)
DROP POLICY IF EXISTS "Admin baca audit_logs" ON public.audit_logs;
CREATE POLICY "Admin baca audit_logs"
    ON public.audit_logs FOR SELECT
    USING (public.is_admin());

DROP POLICY IF EXISTS "Admin tambah audit_logs" ON public.audit_logs;
CREATE POLICY "Admin tambah audit_logs"
    ON public.audit_logs FOR INSERT
    WITH CHECK (public.is_admin());

-- ============================================================================
-- SUPABASE STORAGE: BUCKET BUKTI PENGELUARAN
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('expense-proofs', 'expense-proofs', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Publik lihat bukti pengeluaran" ON storage.objects;
CREATE POLICY "Publik lihat bukti pengeluaran"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'expense-proofs');

DROP POLICY IF EXISTS "Admin upload bukti pengeluaran" ON storage.objects;
CREATE POLICY "Admin upload bukti pengeluaran"
    ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'expense-proofs' AND public.is_admin());

DROP POLICY IF EXISTS "Admin ubah bukti pengeluaran" ON storage.objects;
CREATE POLICY "Admin ubah bukti pengeluaran"
    ON storage.objects FOR UPDATE
    USING (bucket_id = 'expense-proofs' AND public.is_admin());

DROP POLICY IF EXISTS "Admin hapus bukti pengeluaran" ON storage.objects;
CREATE POLICY "Admin hapus bukti pengeluaran"
    ON storage.objects FOR DELETE
    USING (bucket_id = 'expense-proofs' AND public.is_admin());