// ============================================================================
// CLIENT SUPABASE, AUDIT LOG & REALTIME SYNC
// ============================================================================

window.dbClient = null;

function initSupabaseClient() {
  if (!window.APP_UTILS.isConfigured()) {
    updateSyncIndicator('offline', 'Belum Dikonfigurasi');
    return null;
  }

  const { createClient } = window.supabase;
  window.dbClient = createClient(
    window.APP_CONFIG.SUPABASE_URL,
    window.APP_CONFIG.SUPABASE_ANON_KEY,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true
      }
    }
  );
  return window.dbClient;
}

function updateSyncIndicator(status, label) {
  const pill = document.getElementById('syncStatus');
  if (!pill) return;
  pill.classList.remove('sync-connecting', 'sync-online', 'sync-offline');
  pill.classList.add(`sync-${status}`);
  const textEl = pill.querySelector('.sync-label');
  if (textEl) textEl.textContent = label;
}

async function logAudit(tableName, recordId, action, details = {}) {
  if (!window.dbClient || !window.APP_STATE.isAdmin) return;
  try {
    await window.dbClient.from('audit_logs').insert({
      table_name: tableName,
      record_id: recordId || null,
      action,
      actor_email: window.APP_STATE.user?.email || null,
      details
    });
  } catch (err) {
    console.warn('Audit log gagal dicatat:', err.message);
  }
}

async function fetchAllData(showLoader = true) {
  if (!window.dbClient) return;
  if (showLoader) window.APP_UTILS.setLoading(true);

  try {
    const [empRes, payRes, expRes, infoRes] = await Promise.all([
      window.dbClient.from('employees').select('*').order('name', { ascending: true }),
      window.dbClient.from('payments').select('*').order('payment_date', { ascending: false }),
      window.dbClient.from('expenses').select('*').order('expense_date', { ascending: false }),
      window.dbClient.from('informations').select('*').order('created_at', { ascending: false })
    ]);

    if (empRes.error) throw empRes.error;
    if (payRes.error) throw payRes.error;
    if (expRes.error) throw expRes.error;
    if (infoRes.error) throw infoRes.error;

    window.APP_STATE.employees = empRes.data || [];
    window.APP_STATE.payments = payRes.data || [];
    window.APP_STATE.expenses = expRes.data || [];
    window.APP_STATE.informations = infoRes.data || [];

    if (typeof window.renderAllViews === 'function') {
      window.renderAllViews();
    }
  } catch (err) {
    console.error('Gagal mengambil data:', err);
    updateSyncIndicator('offline', 'Gagal Sinkron');
    window.APP_UTILS.showToast('error', 'Gagal Memuat Data', err.message);
  } finally {
    if (showLoader) window.APP_UTILS.setLoading(false);
  }
}

// Manajemen subscription Realtime (mencegah duplikasi listener)
function subscribeRealtime() {
  if (!window.dbClient) return;

  if (window.APP_STATE.realtimeChannel) {
    window.dbClient.removeChannel(window.APP_STATE.realtimeChannel);
    window.APP_STATE.realtimeChannel = null;
  }

  let refreshTimer = null;
  const scheduleRefresh = () => {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => fetchAllData(false), 250);
  };

  const channel = window.dbClient
    .channel('dana-sosial-ha-pqa-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'employees' }, scheduleRefresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'payments' }, scheduleRefresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses' }, scheduleRefresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'informations' }, scheduleRefresh)
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        updateSyncIndicator('online', navigator.onLine ? 'Live Sync' : 'Offline');
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        updateSyncIndicator('offline', 'Terputus');
      } else {
        updateSyncIndicator('connecting', 'Menghubungkan...');
      }
    });

  window.APP_STATE.realtimeChannel = channel;
}

window.addEventListener('online', () => {
  updateSyncIndicator('connecting', 'Menyinkronkan...');
  fetchAllData(false);
  subscribeRealtime();
});

window.addEventListener('offline', () => {
  updateSyncIndicator('offline', 'Offline');
});

window.SUPABASE_API = {
  initSupabaseClient,
  updateSyncIndicator,
  logAudit,
  fetchAllData,
  subscribeRealtime
};