// ============================================================================
// MODUL PEMBAYARAN IURAN & RIWAYAT TRANSAKSI
// ============================================================================

function populateEmployeeDropdownBySection(section, selectedEmployeeId = null) {
  const select = document.getElementById('paymentEmployee');
  if (!select) return;

  const candidates = window.APP_STATE.employees.filter(
    (e) => e.section === section && (e.status === 'active' || e.id === selectedEmployeeId)
  );

  if (!candidates.length) {
    select.innerHTML = '<option value="">Tidak ada karyawan di bagian ini</option>';
    return;
  }

  select.innerHTML = candidates
    .map(
      (e) =>
        `<option value="${e.id}">${window.APP_UTILS.escapeHTML(e.name)} (${window.APP_UTILS.escapeHTML(e.npk || '-')})</option>`
    )
    .join('');

  if (selectedEmployeeId) {
    select.value = selectedEmployeeId;
  }
}

function findExistingPayment(employeeId, month, year) {
  return window.APP_STATE.payments.find(
    (p) =>
      p.employee_id === employeeId &&
      Number(p.period_month) === Number(month) &&
      Number(p.period_year) === Number(year)
  );
}

function openPaymentModal(prefill = {}) {
  if (!window.APP_STATE.isAdmin) return;

  const targetMonth = Number(prefill.month || new Date().getMonth() + 1);
  const targetYear = Number(prefill.year || window.APP_STATE.selectedYear);

  // Jika sudah ada catatan untuk periode ini (termasuk amount 0), alihkan ke mode Edit
  if (prefill.employeeId) {
    const existing = findExistingPayment(prefill.employeeId, targetMonth, targetYear);
    if (existing) {
      openEditPaymentModal(existing.id);
      return;
    }
  }

  document.getElementById('formPayment').reset();
  document.getElementById('paymentId').value = '';

  let section = 'Staff';
  if (prefill.employeeId) {
    const emp = window.APP_STATE.employees.find((e) => e.id === prefill.employeeId);
    if (emp) section = emp.section;
  }

  document.getElementById('paymentSection').value = section;
  populateEmployeeDropdownBySection(section, prefill.employeeId || null);

  document.getElementById('paymentAmount').value = window.APP_UTILS.formatNumberInput(
    prefill.amount ?? window.APP_CONFIG.STANDARD_DUES
  );
  document.getElementById('paymentDate').value = prefill.paymentDate || window.APP_UTILS.todayISO();
  document.getElementById('paymentMonth').value = String(targetMonth);
  document.getElementById('paymentYear').value = String(targetYear);
  document.getElementById('paymentDesc').value = prefill.description || '';
  document.getElementById('modalPaymentTitle').textContent = 'Input Pembayaran Iuran';

  window.APP_UTILS.openModal('modalPayment');
}

function openEditPaymentModal(paymentId) {
  if (!window.APP_STATE.isAdmin) return;
  const tx = window.APP_STATE.payments.find((p) => p.id === paymentId);
  if (!tx) return;

  const emp = window.APP_STATE.employees.find((e) => e.id === tx.employee_id);
  const section = emp ? emp.section : 'Staff';

  document.getElementById('formPayment').reset();
  document.getElementById('paymentId').value = tx.id;
  document.getElementById('paymentSection').value = section;
  populateEmployeeDropdownBySection(section, tx.employee_id);
  document.getElementById('paymentAmount').value = window.APP_UTILS.formatNumberInput(tx.amount);
  document.getElementById('paymentDate').value = tx.payment_date;
  document.getElementById('paymentMonth').value = String(tx.period_month);
  document.getElementById('paymentYear').value = String(tx.period_year);
  document.getElementById('paymentDesc').value = tx.description || '';
  document.getElementById('modalPaymentTitle').textContent = 'Edit Pembayaran Iuran';

  window.APP_UTILS.openModal('modalPayment');
}

async function handlePaymentSubmit(event) {
  event.preventDefault();
  if (!window.APP_STATE.isAdmin || !window.dbClient) return;

  const id = document.getElementById('paymentId').value;
  const employeeId = document.getElementById('paymentEmployee').value;
  const amount = window.APP_UTILS.parseRupiah(document.getElementById('paymentAmount').value);
  const paymentDate = document.getElementById('paymentDate').value;
  const periodMonth = Number(document.getElementById('paymentMonth').value);
  const periodYear = Number(document.getElementById('paymentYear').value);
  const description = document.getElementById('paymentDesc').value.trim();

  if (!employeeId || !paymentDate || amount < 0) {
    window.APP_UTILS.showToast('warning', 'Data Belum Lengkap', 'Periksa karyawan, tanggal, dan nominal.');
    return;
  }

  // Validasi duplikasi periode di frontend (diperkuat UNIQUE constraint di PostgreSQL)
  const duplicate = window.APP_STATE.payments.find(
    (p) =>
      p.employee_id === employeeId &&
      Number(p.period_month) === periodMonth &&
      Number(p.period_year) === periodYear &&
      p.id !== id
  );
  if (duplicate) {
    window.APP_UTILS.showToast(
      'warning',
      'Periode Sudah Terbayar',
      'Karyawan ini sudah memiliki catatan pembayaran untuk bulan dan tahun tersebut. Gunakan fitur Edit untuk mengubahnya.'
    );
    return;
  }

  window.APP_UTILS.setLoading(true);
  try {
    // Jika diedit menjadi 0 pada data yang sudah ada, hapus record agar kembali kosong (-)
    if (id && amount === 0) {
      const { error } = await window.dbClient.from('payments').delete().eq('id', id);
      if (error) throw error;
      await window.SUPABASE_API.logAudit('payments', id, 'DELETE');
      window.APP_UTILS.showToast('success', 'Catatan Pembayaran Dihapus');
    } else {
      const payload = {
        employee_id: employeeId,
        amount,
        payment_date: paymentDate,
        period_month: periodMonth,
        period_year: periodYear,
        description,
        is_migration: false
      };

      if (id) {
        const { error } = await window.dbClient.from('payments').update(payload).eq('id', id);
        if (error) throw error;
        await window.SUPABASE_API.logAudit('payments', id, 'UPDATE', payload);
        window.APP_UTILS.showToast('success', 'Pembayaran Diperbarui');
      } else {
        const { data, error } = await window.dbClient.from('payments').insert(payload).select().single();
        if (error) throw error;
        await window.SUPABASE_API.logAudit('payments', data.id, 'INSERT', payload);
        window.APP_UTILS.showToast('success', 'Pembayaran Tersimpan');
      }
    }

    window.APP_UTILS.closeModal('modalPayment');
    await window.SUPABASE_API.fetchAllData(false);
  } catch (err) {
    const isUniqueErr = err.code === '23505' || String(err.message || '').includes('uq_employee_period');
    window.APP_UTILS.showToast(
      'error',
      isUniqueErr ? 'Duplikasi Periode' : 'Gagal Menyimpan',
      isUniqueErr ? 'Pembayaran untuk periode ini sudah tercatat di database.' : err.message
    );
  } finally {
    window.APP_UTILS.setLoading(false);
  }
}

async function deletePayment(id) {
  if (!window.APP_STATE.isAdmin || !window.dbClient) return;
  const confirmed = await window.APP_UTILS.confirmDelete(
    'Hapus Transaksi Pembayaran?',
    'Saldo dan rekap iuran akan diperbarui otomatis.'
  );
  if (!confirmed) return;

  window.APP_UTILS.setLoading(true);
  try {
    const { error } = await window.dbClient.from('payments').delete().eq('id', id);
    if (error) throw error;
    await window.SUPABASE_API.logAudit('payments', id, 'DELETE');
    window.APP_UTILS.showToast('success', 'Pembayaran Dihapus');
    await window.SUPABASE_API.fetchAllData(false);
  } catch (err) {
    window.APP_UTILS.showToast('error', 'Gagal Menghapus', err.message);
  } finally {
    window.APP_UTILS.setLoading(false);
  }
}

function renderTransactionsTable() {
  const tbody = document.getElementById('transactionsTableBody');
  const emptyEl = document.getElementById('transactionsEmpty');
  const isAdmin = window.APP_STATE.isAdmin;
  const { formatRupiah, formatDateID, escapeHTML, shortId } = window.APP_UTILS;
  const { MONTHS } = window.APP_CONFIG;

  const search = (document.getElementById('searchTxInput')?.value || '').trim().toLowerCase();
  const typeFilter = document.getElementById('filterTxType')?.value || 'all';
  const monthFilter = document.getElementById('filterTxMonth')?.value || '';
  const yearFilter = document.getElementById('filterTxYear')?.value || '';
  const sortOrder = document.getElementById('sortTxOrder')?.value || 'desc';

  const empMap = new Map(window.APP_STATE.employees.map((e) => [e.id, e]));

  const incomeRows = window.APP_STATE.payments.map((p) => {
    const emp = empMap.get(p.employee_id);
    return {
      id: p.id,
      type: 'income',
      sortDate: p.payment_date,
      title: emp ? `${emp.name} (${emp.section})` : 'Karyawan',
      periodLabel: `Periode ${MONTHS[p.period_month - 1]} ${p.period_year} • Bayar ${formatDateID(p.payment_date)}`,
      month: Number(p.period_month),
      year: Number(p.period_year),
      amount: Number(p.amount) || 0,
      note: p.description || (p.is_migration ? 'Data migrasi awal' : '-'),
      imageUrl: null
    };
  });

  const expenseRows = window.APP_STATE.expenses.map((e) => {
    const [y, m] = (e.expense_date || '').split('-').map(Number);
    return {
      id: e.id,
      type: 'expense',
      sortDate: e.expense_date,
      title: e.description,
      periodLabel: `Tanggal ${formatDateID(e.expense_date)}`,
      month: m || 0,
      year: y || 0,
      amount: Number(e.amount) || 0,
      note: e.image_url ? 'Ada bukti foto' : 'Tanpa bukti foto',
      imageUrl: e.image_url
    };
  });

  let rows = [...incomeRows, ...expenseRows].filter((r) => {
    if (typeFilter !== 'all' && r.type !== typeFilter) return false;
    if (monthFilter && r.month !== Number(monthFilter)) return false;
    if (yearFilter && r.year !== Number(yearFilter)) return false;
    if (search && !`${r.title} ${r.note} ${r.id}`.toLowerCase().includes(search)) return false;
    return true;
  });

  rows.sort((a, b) =>
    sortOrder === 'asc'
      ? String(a.sortDate).localeCompare(String(b.sortDate))
      : String(b.sortDate).localeCompare(String(a.sortDate))
  );

  if (!rows.length) {
    tbody.innerHTML = '';
    emptyEl.classList.remove('hidden');
    return;
  }
  emptyEl.classList.add('hidden');

  tbody.innerHTML = rows
    .map((r) => {
      const badge =
        r.type === 'income'
          ? '<span class="badge badge-active">Pemasukan</span>'
          : '<span class="badge" style="background:#fee2e2;color:#dc2626;">Pengeluaran</span>';

      const noteHtml = r.imageUrl
        ? `<button class="btn btn-outline btn-sm" onclick="window.EXPENSES_API.openLightbox('${escapeHTML(r.imageUrl)}')">Lihat Foto</button>`
        : escapeHTML(r.note);

      const actionHtml = isAdmin
        ? `
          <td class="admin-col">
            <div style="display:flex;gap:6px;">
              <button class="btn btn-outline btn-sm" onclick="${
                r.type === 'income'
                  ? `window.PAYMENTS_API.openEditPaymentModal('${r.id}')`
                  : `window.EXPENSES_API.openEditExpense('${r.id}')`
              }">Edit</button>
              <button class="btn btn-outline-danger btn-sm" onclick="${
                r.type === 'income'
                  ? `window.PAYMENTS_API.deletePayment('${r.id}')`
                  : `window.EXPENSES_API.deleteExpense('${r.id}')`
              }">Hapus</button>
            </div>
          </td>
        `
        : '';

      return `
        <tr>
          <td><code>${shortId(r.id)}</code></td>
          <td>${badge}</td>
          <td>${escapeHTML(r.title)}</td>
          <td>${escapeHTML(r.periodLabel)}</td>
          <td><strong>${r.type === 'income' ? '+' : '-'}${formatRupiah(r.amount)}</strong></td>
          <td>${noteHtml}</td>
          ${actionHtml}
        </tr>
      `;
    })
    .join('');
}

window.PAYMENTS_API = {
  populateEmployeeDropdownBySection,
  openPaymentModal,
  openEditPaymentModal,
  handlePaymentSubmit,
  deletePayment,
  renderTransactionsTable
};
