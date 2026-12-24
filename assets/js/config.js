// ============================================================================
// KONFIGURASI APLIKASI: DANA SOSIAL HA - PQA PT SHARP
// PENTING: Hanya masukkan SUPABASE_ANON_KEY (public key).
// JANGAN PERNAH menaruh SUPABASE_SERVICE_ROLE_KEY di frontend!
// ============================================================================

window.APP_CONFIG = {
  SUPABASE_URL: 'https://vhpmexjlqkeouhqzwuty.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_yQZkWZ29vhgI0ebeRwFWZw_zhWEWs2V',
  STORAGE_BUCKET: 'expense-proofs',
  STANDARD_DUES: 10000,
  SECTIONS: ['Staff', 'Incoming', 'Patrol', 'Outgoing', 'Line A', 'Line B'],
  MONTHS: [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ],
  MONTHS_SHORT: [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
  ]
};

// State global aplikasi (sumber kebenaran tetap dari Supabase)
window.APP_STATE = {
  selectedYear: new Date().getFullYear(),
  activeTab: 'dashboard',
  isAdmin: false,
  user: null,
  employees: [],
  payments: [],
  expenses: [],
  informations: [],
  realtimeChannel: null,
  financeChart: null
};

// Helper Utility
window.APP_UTILS = {
  formatRupiah(value) {
    const num = Number(value) || 0;
    return 'Rp' + num.toLocaleString('id-ID');
  },

  formatNumberInput(value) {
    const digits = String(value || '').replace(/\D/g, '');
    if (!digits) return '';
    return Number(digits).toLocaleString('id-ID');
  },

  parseRupiah(value) {
    const digits = String(value || '').replace(/\D/g, '');
    return digits ? parseInt(digits, 10) : 0;
  },

  formatDateID(dateStr) {
    if (!dateStr) return '-';
    const parts = dateStr.split('T')[0].split('-');
    if (parts.length !== 3) return dateStr;
    const [y, m, d] = parts;
    const monthName = window.APP_CONFIG.MONTHS[parseInt(m, 10) - 1] || m;
    return `${parseInt(d, 10)} ${monthName} ${y}`;
  },

  todayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  },

  escapeHTML(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  shortId(uuid) {
    return uuid ? String(uuid).slice(0, 8).toUpperCase() : '-';
  },

  openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
  },

  closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  },

  setLoading(isLoading) {
    const bar = document.getElementById('globalLoading');
    if (bar) bar.classList.toggle('hidden', !isLoading);
  },

  showToast(icon, title, text = '') {
    Swal.fire({
      icon,
      title,
      text,
      timer: icon === 'success' ? 1800 : undefined,
      showConfirmButton: icon !== 'success',
      confirmButtonColor: '#0f3d7a'
    });
  },

  async confirmDelete(title, text) {
    const result = await Swal.fire({
      title,
      text,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Ya, Hapus',
      cancelButtonText: 'Batal'
    });
    return result.isConfirmed;
  },

  isConfigured() {
    const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.APP_CONFIG;
    return (
      SUPABASE_URL &&
      SUPABASE_ANON_KEY &&
      !SUPABASE_URL.includes('YOUR_PROJECT_ID') &&
      !SUPABASE_ANON_KEY.includes('YOUR_SUPABASE_ANON_KEY')
    );
  }
};