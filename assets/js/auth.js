// ============================================================================
// AUTENTIKASI ADMIN (SUPABASE AUTH + VALIDASI ROLE DATABASE)
// ============================================================================

async function checkAdminRole(userId) {
  if (!window.dbClient || !userId) return false;
  const { data, error } = await window.dbClient
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    console.error('Gagal memeriksa role admin:', error);
    return false;
  }
  return data?.role === 'admin';
}

function updateAdminUI() {
  const isAdmin = window.APP_STATE.isAdmin;
  const btnLogin = document.getElementById('btnAdminLogin');
  const badgeGroup = document.getElementById('adminBadgeGroup');
  const emailLabel = document.getElementById('adminEmailLabel');
  const sidebarAdmin = document.getElementById('adminToolsSidebar');

  if (btnLogin) btnLogin.classList.toggle('hidden', isAdmin);
  if (badgeGroup) badgeGroup.classList.toggle('hidden', !isAdmin);
  if (sidebarAdmin) sidebarAdmin.classList.toggle('hidden', !isAdmin);

  if (emailLabel && window.APP_STATE.user) {
    const adminName = window.APP_STATE.user.email.split('@')[0].toUpperCase();
    emailLabel.textContent = `Admin • ${adminName}`;
    emailLabel.title = window.APP_STATE.user.email;
  }

  document.querySelectorAll('.admin-only').forEach((el) => {
    el.classList.toggle('hidden', !isAdmin);
  });
  document.querySelectorAll('.admin-col').forEach((el) => {
    el.classList.toggle('hidden', !isAdmin);
  });

  if (typeof window.renderAllViews === 'function') {
    window.renderAllViews();
  }
  if (window.lucide) window.lucide.createIcons();
}

async function initAuthSession() {
  if (!window.dbClient) return;

  const { data } = await window.dbClient.auth.getSession();
  const session = data?.session || null;

  if (session?.user) {
    const isAdmin = await checkAdminRole(session.user.id);
    window.APP_STATE.user = session.user;
    window.APP_STATE.isAdmin = isAdmin;
  } else {
    window.APP_STATE.user = null;
    window.APP_STATE.isAdmin = false;
  }
  updateAdminUI();

  window.dbClient.auth.onAuthStateChange(async (_event, nextSession) => {
    if (nextSession?.user) {
      const isAdmin = await checkAdminRole(nextSession.user.id);
      window.APP_STATE.user = nextSession.user;
      window.APP_STATE.isAdmin = isAdmin;
    } else {
      window.APP_STATE.user = null;
      window.APP_STATE.isAdmin = false;
    }
    updateAdminUI();
  });
}

async function handleLoginSubmit(event) {
  event.preventDefault();
  if (!window.dbClient) {
    window.APP_UTILS.showToast(
      'error',
      'Supabase Belum Dikonfigurasi',
      'Isi SUPABASE_URL dan SUPABASE_ANON_KEY di assets/js/config.js.'
    );
    return;
  }

  const ALLOWED_ADMINS = [
    'lubiulilalbab@gmail.com',
    'pqa@gmail.com', // ganti dengan email admin kedua
  ];

  const selectEl = document.getElementById('loginEmail');
  const email = (selectEl ? selectEl.value : ALLOWED_ADMINS[0]).trim();
  const password = document.getElementById('loginPassword').value;

  if (!ALLOWED_ADMINS.includes(email)) {
    window.APP_UTILS.showToast('error', 'Akses Ditolak', 'Email admin tidak terdaftar.');
    return;
  }

  if (!password) {
    window.APP_UTILS.showToast('warning', 'Lengkapi Data', 'Password wajib diisi.');
    return;
  }

  window.APP_UTILS.setLoading(true);
  try {
    const { data, error } = await window.dbClient.auth.signInWithPassword({ email, password });
    if (error) throw error;

    const isAdmin = await checkAdminRole(data.user.id);
    if (!isAdmin) {
      await window.dbClient.auth.signOut();
      throw new Error('Akun ini tidak memiliki hak akses Admin.');
    }

    window.APP_STATE.user = data.user;
    window.APP_STATE.isAdmin = true;
    document.getElementById('formLogin').reset();
    window.APP_UTILS.closeModal('modalLogin');
    updateAdminUI();
    window.APP_UTILS.showToast('success', 'Berhasil Masuk', `Selamat datang, ${data.user.email}.`);
  } catch (err) {
    window.APP_UTILS.showToast('error', 'Login Gagal', err.message || 'Password salah.');
  } finally {
    window.APP_UTILS.setLoading(false);
  }
}

async function handleLogout() {
  if (!window.dbClient) return;
  const confirm = await Swal.fire({
    title: 'Keluar dari Mode Admin?',
    text: 'Anda tetap dapat melihat data sebagai pengunjung.',
    icon: 'question',
    showCancelButton: true,
    confirmButtonColor: '#0f3d7a',
    cancelButtonColor: '#64748b',
    confirmButtonText: 'Keluar',
    cancelButtonText: 'Batal'
  });
  if (!confirm.isConfirmed) return;

  await window.dbClient.auth.signOut();
  window.APP_STATE.user = null;
  window.APP_STATE.isAdmin = false;
  updateAdminUI();
  window.APP_UTILS.showToast('success', 'Berhasil Keluar');
}

window.AUTH_API = {
  initAuthSession,
  updateAdminUI,
  handleLoginSubmit,
  handleLogout
};
