// ============================================================================
// MODUL PENGELUARAN (SUPABASE STORAGE) & INFORMASI
// ============================================================================

function renderExpensesGrid() {
  const grid = document.getElementById('expensesGrid');
  const emptyEl = document.getElementById('expensesEmpty');
  const isAdmin = window.APP_STATE.isAdmin;
  const { formatRupiah, formatDateID, escapeHTML } = window.APP_UTILS;

  const search = (document.getElementById('searchExpenseInput')?.value || '').trim().toLowerCase();
  const monthFilter = document.getElementById('filterExpenseMonth')?.value || '';
  const yearFilter = document.getElementById('filterExpenseYear')?.value || '';

  const list = window.APP_STATE.expenses.filter((exp) => {
    const [y, m] = (exp.expense_date || '').split('-').map(Number);
    if (monthFilter && m !== Number(monthFilter)) return false;
    if (yearFilter && y !== Number(yearFilter)) return false;
    if (search && !String(exp.description || '').toLowerCase().includes(search)) return false;
    return true;
  });

  if (!list.length) {
    grid.innerHTML = '';
    emptyEl.classList.remove('hidden');
    return;
  }
  emptyEl.classList.add('hidden');

  grid.innerHTML = list
    .map((exp) => {
      const imgHtml = exp.image_url
        ? `<img src="${escapeHTML(exp.image_url)}" alt="Bukti pengeluaran" class="expense-img" onclick="window.EXPENSES_API.openLightbox('${escapeHTML(exp.image_url)}')" />`
        : '';

      const adminActions = isAdmin
        ? `
          <div style="display:flex;gap:8px;margin-top:8px;">
            <button class="btn btn-outline btn-sm" onclick="window.EXPENSES_API.openEditExpense('${exp.id}')">Edit</button>
            <button class="btn btn-outline-danger btn-sm" onclick="window.EXPENSES_API.deleteExpense('${exp.id}')">Hapus</button>
          </div>
        `
        : '';

      return `
        <article class="card expense-card">
          ${imgHtml}
          <div class="expense-amount">${formatRupiah(exp.amount)}</div>
          <div style="font-size:12px;color:var(--muted);">${formatDateID(exp.expense_date)}</div>
          <p style="margin:0;font-size:14px;">${escapeHTML(exp.description)}</p>
          ${adminActions}
        </article>
      `;
    })
    .join('');
}

function openExpenseModal(exp = null) {
  if (!window.APP_STATE.isAdmin) return;
  document.getElementById('formExpense').reset();
  document.getElementById('expenseId').value = exp ? exp.id : '';
  document.getElementById('expenseExistingUrl').value = exp ? exp.image_url || '' : '';
  document.getElementById('expenseExistingPath').value = exp ? exp.image_path || '' : '';
  document.getElementById('expenseDate').value = exp ? exp.expense_date : window.APP_UTILS.todayISO();
  document.getElementById('expenseAmount').value = exp
    ? window.APP_UTILS.formatNumberInput(exp.amount)
    : '';
  document.getElementById('expenseDesc').value = exp ? exp.description : '';
  document.getElementById('modalExpenseTitle').textContent = exp ? 'Edit Pengeluaran' : 'Tambah Pengeluaran';

  const wrap = document.getElementById('expensePreviewWrap');
  const img = document.getElementById('expensePreviewImg');
  if (exp?.image_url) {
    img.src = exp.image_url;
    wrap.classList.remove('hidden');
  } else {
    img.removeAttribute('src');
    wrap.classList.add('hidden');
  }

  window.APP_UTILS.openModal('modalExpense');
}

function openEditExpense(id) {
  const exp = window.APP_STATE.expenses.find((e) => e.id === id);
  if (exp) openExpenseModal(exp);
}

async function handleExpenseSubmit(event) {
  event.preventDefault();
  if (!window.APP_STATE.isAdmin || !window.dbClient) return;

  const id = document.getElementById('expenseId').value;
  const expenseDate = document.getElementById('expenseDate').value;
  const amount = window.APP_UTILS.parseRupiah(document.getElementById('expenseAmount').value);
  const description = document.getElementById('expenseDesc').value.trim();
  const fileInput = document.getElementById('expenseImage');
  const file = fileInput.files?.[0] || null;

  if (!expenseDate || amount <= 0 || !description) {
    window.APP_UTILS.showToast('warning', 'Lengkapi Data', 'Tanggal, nominal (> 0), dan keterangan wajib diisi.');
    return;
  }

  window.APP_UTILS.setLoading(true);
  try {
    let imageUrl = document.getElementById('expenseExistingUrl').value || null;
    let imagePath = document.getElementById('expenseExistingPath').value || null;

    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        throw new Error('Ukuran foto bukti maksimal 5 MB.');
      }
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
      const safePath = `proofs/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

      const { error: uploadErr } = await window.dbClient.storage
        .from(window.APP_CONFIG.STORAGE_BUCKET)
        .upload(safePath, file, { cacheControl: '3600', upsert: false });
      if (uploadErr) throw uploadErr;

      const { data: urlData } = window.dbClient.storage
        .from(window.APP_CONFIG.STORAGE_BUCKET)
        .getPublicUrl(safePath);

      imageUrl = urlData?.publicUrl || null;
      imagePath = safePath;
    }

    const payload = {
      expense_date: expenseDate,
      amount,
      description,
      image_url: imageUrl,
      image_path: imagePath
    };

    if (id) {
      const { error } = await window.dbClient.from('expenses').update(payload).eq('id', id);
      if (error) throw error;
      await window.SUPABASE_API.logAudit('expenses', id, 'UPDATE', payload);
      window.APP_UTILS.showToast('success', 'Pengeluaran Diperbarui');
    } else {
      const { data, error } = await window.dbClient.from('expenses').insert(payload).select().single();
      if (error) throw error;
      await window.SUPABASE_API.logAudit('expenses', data.id, 'INSERT', payload);
      window.APP_UTILS.showToast('success', 'Pengeluaran Tersimpan');
    }

    window.APP_UTILS.closeModal('modalExpense');
    await window.SUPABASE_API.fetchAllData(false);
  } catch (err) {
    window.APP_UTILS.showToast('error', 'Gagal Menyimpan', err.message);
  } finally {
    window.APP_UTILS.setLoading(false);
  }
}

async function deleteExpense(id) {
  if (!window.APP_STATE.isAdmin || !window.dbClient) return;
  const confirmed = await window.APP_UTILS.confirmDelete(
    'Hapus Data Pengeluaran?',
    'Saldo akan diperbarui otomatis.'
  );
  if (!confirmed) return;

  const exp = window.APP_STATE.expenses.find((e) => e.id === id);
  window.APP_UTILS.setLoading(true);
  try {
    if (exp?.image_path) {
      await window.dbClient.storage.from(window.APP_CONFIG.STORAGE_BUCKET).remove([exp.image_path]);
    }
    const { error } = await window.dbClient.from('expenses').delete().eq('id', id);
    if (error) throw error;
    await window.SUPABASE_API.logAudit('expenses', id, 'DELETE');
    window.APP_UTILS.showToast('success', 'Pengeluaran Dihapus');
    await window.SUPABASE_API.fetchAllData(false);
  } catch (err) {
    window.APP_UTILS.showToast('error', 'Gagal Menghapus', err.message);
  } finally {
    window.APP_UTILS.setLoading(false);
  }
}

function openLightbox(url) {
  const img = document.getElementById('previewLightboxImg');
  if (!img || !url) return;
  img.src = url;
  window.APP_UTILS.openModal('modalImagePreview');
}

// ============================================================================
// MODUL INFORMASI
// ============================================================================

function renderInformations() {
  const container = document.getElementById('infoList');
  const emptyEl = document.getElementById('infoEmpty');
  const isAdmin = window.APP_STATE.isAdmin;
  const { escapeHTML, formatDateID } = window.APP_UTILS;

  const items = window.APP_STATE.informations || [];
  if (!items.length) {
    container.innerHTML = '';
    emptyEl.classList.remove('hidden');
    return;
  }
  emptyEl.classList.add('hidden');

  container.innerHTML = items
    .map((info) => {
      const actions = isAdmin
        ? `
          <div style="display:flex;gap:8px;margin-top:10px;">
            <button class="btn btn-outline btn-sm" onclick="window.EXPENSES_API.openEditInfo('${info.id}')">Edit</button>
            <button class="btn btn-outline-danger btn-sm" onclick="window.EXPENSES_API.deleteInfo('${info.id}')">Hapus</button>
          </div>
        `
        : '';

      return `
        <article class="card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
            <h3 style="margin:0;color:var(--navy-dark);">${escapeHTML(info.title)}</h3>
            <span class="badge badge-soft">${formatDateID(info.created_at)}</span>
          </div>
          <p style="margin:8px 0 0;line-height:1.6;white-space:pre-line;">${escapeHTML(info.content)}</p>
          ${actions}
        </article>
      `;
    })
    .join('');
}

function openInfoModal(info = null) {
  if (!window.APP_STATE.isAdmin) return;
  document.getElementById('formInfo').reset();
  document.getElementById('infoId').value = info ? info.id : '';
  document.getElementById('infoTitle').value = info ? info.title : '';
  document.getElementById('infoContent').value = info ? info.content : '';
  document.getElementById('modalInfoTitle').textContent = info ? 'Edit Informasi' : 'Tambah Informasi';
  window.APP_UTILS.openModal('modalInfo');
}

function openEditInfo(id) {
  const info = window.APP_STATE.informations.find((i) => i.id === id);
  if (info) openInfoModal(info);
}

async function handleInfoSubmit(event) {
  event.preventDefault();
  if (!window.APP_STATE.isAdmin || !window.dbClient) return;

  const id = document.getElementById('infoId').value;
  const payload = {
    title: document.getElementById('infoTitle').value.trim(),
    content: document.getElementById('infoContent').value.trim()
  };

  window.APP_UTILS.setLoading(true);
  try {
    if (id) {
      const { error } = await window.dbClient.from('informations').update(payload).eq('id', id);
      if (error) throw error;
      await window.SUPABASE_API.logAudit('informations', id, 'UPDATE', payload);
      window.APP_UTILS.showToast('success', 'Informasi Diperbarui');
    } else {
      const { data, error } = await window.dbClient.from('informations').insert(payload).select().single();
      if (error) throw error;
      await window.SUPABASE_API.logAudit('informations', data.id, 'INSERT', payload);
      window.APP_UTILS.showToast('success', 'Informasi Dipublikasikan');
    }
    window.APP_UTILS.closeModal('modalInfo');
    await window.SUPABASE_API.fetchAllData(false);
  } catch (err) {
    window.APP_UTILS.showToast('error', 'Gagal Menyimpan', err.message);
  } finally {
    window.APP_UTILS.setLoading(false);
  }
}

async function deleteInfo(id) {
  if (!window.APP_STATE.isAdmin || !window.dbClient) return;
  const confirmed = await window.APP_UTILS.confirmDelete('Hapus Informasi?', 'Pengumuman akan dihapus permanen.');
  if (!confirmed) return;

  window.APP_UTILS.setLoading(true);
  try {
    const { error } = await window.dbClient.from('informations').delete().eq('id', id);
    if (error) throw error;
    await window.SUPABASE_API.logAudit('informations', id, 'DELETE');
    window.APP_UTILS.showToast('success', 'Informasi Dihapus');
    await window.SUPABASE_API.fetchAllData(false);
  } catch (err) {
    window.APP_UTILS.showToast('error', 'Gagal Menghapus', err.message);
  } finally {
    window.APP_UTILS.setLoading(false);
  }
}

window.EXPENSES_API = {
  renderExpensesGrid,
  openExpenseModal,
  openEditExpense,
  handleExpenseSubmit,
  deleteExpense,
  openLightbox,
  renderInformations,
  openInfoModal,
  openEditInfo,
  handleInfoSubmit,
  deleteInfo
};