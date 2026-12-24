// ============================================================================
// ENTRY POINT & ORKESTRASI APLIKASI: DANA SOSIAL HA - PQA PT SHARP
// ============================================================================

window.renderAllViews = function renderAllViews() {
  window.DASHBOARD_API.populateYearSelectors();
  window.DASHBOARD_API.renderDashboard();
  window.EMPLOYEES_API.renderEmployeesTable();
  window.EXPENSES_API.renderExpensesGrid();
  window.EXPENSES_API.renderInformations();
  window.PAYMENTS_API.renderTransactionsTable();
  if (window.lucide) window.lucide.createIcons();
};

function switchTab(tabName) {
  window.APP_STATE.activeTab = tabName;

  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `tab-${tabName}`);
  });
  document.querySelectorAll('.nav-item, .bottom-item, .nav-subitem[data-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });

  if (tabName === 'kalender-kerja') {
    const frame = document.getElementById('kalenderKerjaFrame');
    if (frame && !frame.src && frame.dataset.src) {
      frame.src = frame.dataset.src;
    }
  }

  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebarBackdrop')?.classList.add('hidden');
}

function bindEvents() {
  // Navigasi tab (Sidebar & Bottom Nav)
  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Sidebar toggle (Desktop & Mobile)
  document.getElementById('btnToggleSidebar')?.addEventListener('click', () => {
    document.getElementById('sidebar')?.classList.toggle('collapsed');
  });
  document.getElementById('btnCloseSidebar')?.addEventListener('click', () => {
    document.getElementById('sidebar')?.classList.remove('open');
    document.getElementById('sidebarBackdrop')?.classList.add('hidden');
  });
  document.getElementById('sidebarBackdrop')?.addEventListener('click', () => {
    document.getElementById('sidebar')?.classList.remove('open');
    document.getElementById('sidebarBackdrop')?.classList.add('hidden');
  });

  // Modal close buttons
  document.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', () => window.APP_UTILS.closeModal(el.dataset.close));
  });

  // Auth
  document.getElementById('btnAdminLogin')?.addEventListener('click', () => window.APP_UTILS.openModal('modalLogin'));
  document.getElementById('btnAdminLogout')?.addEventListener('click', window.AUTH_API.handleLogout);
  document.getElementById('formLogin')?.addEventListener('submit', window.AUTH_API.handleLoginSubmit);

  // FAB (+) sesuai tab aktif
  document.getElementById('fabMain')?.addEventListener('click', () => {
    const tab = window.APP_STATE.activeTab;
    if (tab === 'employees') return window.EMPLOYEES_API.openEmployeeModal();
    if (tab === 'expenses') return window.EXPENSES_API.openExpenseModal();
    if (tab === 'info') return window.EXPENSES_API.openInfoModal();
    return window.PAYMENTS_API.openPaymentModal({ year: window.APP_STATE.selectedYear });
  });

  // Global Year Filter
  document.getElementById('globalYearFilter')?.addEventListener('change', (e) => {
    window.APP_STATE.selectedYear = Number(e.target.value);
    window.DASHBOARD_API.renderDashboard();
  });

  // Filter & Search Dashboard Matrix
  document.getElementById('searchPaymentInput')?.addEventListener('input', () => window.DASHBOARD_API.renderDashboard());
  document.getElementById('filterPaymentSection')?.addEventListener('change', () => window.DASHBOARD_API.renderDashboard());

  // Payment Form & Section Cascade
  document.getElementById('paymentSection')?.addEventListener('change', (e) => {
    window.PAYMENTS_API.populateEmployeeDropdownBySection(e.target.value);
  });
  document.getElementById('formPayment')?.addEventListener('submit', window.PAYMENTS_API.handlePaymentSubmit);

  // Employee Filters & Form
  ['searchEmployeeInput', 'filterEmployeeSection', 'filterEmployeeStatus'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', () => window.EMPLOYEES_API.renderEmployeesTable());
    document.getElementById(id)?.addEventListener('change', () => window.EMPLOYEES_API.renderEmployeesTable());
  });
  document.getElementById('formEmployee')?.addEventListener('submit', window.EMPLOYEES_API.handleEmployeeSubmit);

  // Expense Filters, Preview & Form
  ['searchExpenseInput', 'filterExpenseMonth', 'filterExpenseYear'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', () => window.EXPENSES_API.renderExpensesGrid());
    document.getElementById(id)?.addEventListener('change', () => window.EXPENSES_API.renderExpensesGrid());
  });
  document.getElementById('expenseImage')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    const wrap = document.getElementById('expensePreviewWrap');
    const img = document.getElementById('expensePreviewImg');
    if (file) {
      img.src = URL.createObjectURL(file);
      wrap.classList.remove('hidden');
    }
  });
  document.getElementById('formExpense')?.addEventListener('submit', window.EXPENSES_API.handleExpenseSubmit);

  // Info Form & Button
  document.getElementById('btnAddInfo')?.addEventListener('click', () => window.EXPENSES_API.openInfoModal());
  document.getElementById('formInfo')?.addEventListener('submit', window.EXPENSES_API.handleInfoSubmit);

  // Transactions Filters
  ['searchTxInput', 'filterTxType', 'filterTxMonth', 'filterTxYear', 'sortTxOrder'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', () => window.PAYMENTS_API.renderTransactionsTable());
    document.getElementById(id)?.addEventListener('change', () => window.PAYMENTS_API.renderTransactionsTable());
  });

  // Format Rupiah otomatis pada input nominal
  ['paymentAmount', 'expenseAmount'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', (e) => {
      e.target.value = window.APP_UTILS.formatNumberInput(e.target.value);
    });
  });

  // Ekspor, PDF, Backup & Restore
  document.getElementById('btnExportMenu')?.addEventListener('click', window.REPORTS_API.openExportMenu);
  document.getElementById('btnExportEmployees')?.addEventListener('click', window.REPORTS_API.exportEmployeesExcel);
  document.getElementById('btnExportExpenses')?.addEventListener('click', window.REPORTS_API.exportExpensesExcel);
  document.getElementById('btnExportTransactions')?.addEventListener('click', window.REPORTS_API.exportTransactionsExcel);
  document.getElementById('btnPdfMenu')?.addEventListener('click', window.REPORTS_API.openPdfMenu);
  document.getElementById('btnBackupJson')?.addEventListener('click', window.REPORTS_API.exportBackupJson);
  document.getElementById('btnShareWa')?.addEventListener('click', () => {
  window.SHARE_API?.shareSummaryToWhatsApp();});
  document.getElementById('inputRestoreJson')?.addEventListener('change', window.REPORTS_API.handleRestoreJson);
}

document.addEventListener('DOMContentLoaded', async () => {
  if (window.lucide) window.lucide.createIcons();
  bindEvents();

  const client = window.SUPABASE_API.initSupabaseClient();
  if (!client) {
    window.renderAllViews();
    return;
  }

  await window.AUTH_API.initAuthSession();
  await window.SUPABASE_API.fetchAllData(true);
  window.SUPABASE_API.subscribeRealtime();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('SW gagal:', err));
  }
});