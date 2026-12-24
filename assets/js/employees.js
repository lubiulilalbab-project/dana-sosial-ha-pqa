// ============================================================================
// MODUL DATA KARYAWAN (CRUD + FILTER + PENCEGAHAN HAPUS RIWAYAT)
// ============================================================================

function renderEmployeesTable() {
  const tbody = document.getElementById('employeesTableBody');
  const emptyEl = document.getElementById('employeesEmpty');
  const search = (document.getElementById('searchEmployeeInput')?.value || '').trim().toLowerCase();
  const sectionFilter = document.getElementById('filterEmployeeSection')?.value || '';
  const statusFilter = document.getElementById('filterEmployeeStatus')?.value || '';
  const isAdmin = window.APP_STATE.isAdmin;
  const { escapeHTML } = window.APP_UTILS;

  const list = window.APP_STATE.employees
    .filter((emp) => {
      const matchSearch =
        !search ||
        emp.name.toLowerCase().includes(search) ||
        String(emp.npk || '').toLowerCase().includes(search);
      const matchSection = !sectionFilter || emp.section === sectionFilter;
      const matchStatus = !statusFilter || emp.status === statusFilter;
      return matchSearch && matchSection && matchStatus;
    })
    .sort((a, b) => {
      const orderA = a.sort_order ?? 999999;
      const orderB = b.sort_order ?? 999999;
      if (orderA !== orderB) return orderA - orderB;
      return String(a.name || '').localeCompare(String(b.name || ''), 'id');
    });

  if (!list.length) {
    tbody.innerHTML = '';
    emptyEl.classList.remove('hidden');
    return;
  }
  emptyEl.classList.add('hidden');

  tbody.innerHTML = list
    .map((emp, idx) => {
      const badge =
        emp.status === 'active'
          ? '<span class="badge badge-active">Aktif</span>'
          : '<span class="badge badge-inactive">Nonaktif</span>';

      const actionCell = isAdmin
        ? `
          <td class="admin-col">
            <div style="display:flex;gap:6px;">
              <button class="btn btn-outline btn-sm" onclick="window.EMPLOYEES_API.openEditEmployee('${emp.id}')">Edit</button>
              <button class="btn btn-outline-danger btn-sm" onclick="window.EMPLOYEES_API.deleteEmployee('${emp.id}')">Hapus</button>
            </div>
          </td>
        `
        : '';

      return `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${escapeHTML(emp.name)}</strong></td>
          <td>${escapeHTML(emp.npk || '-')}</td>
          <td>${escapeHTML(emp.section)}</td>
          <td>${badge}</td>
          ${actionCell}
        </tr>
      `;
    })
    .join('');
}

function openEmployeeModal(emp = null) {
  if (!window.APP_STATE.isAdmin) return;
  document.getElementById('formEmployee').reset();
  document.getElementById('employeeId').value = emp ? emp.id : '';
  document.getElementById('employeeName').value = emp ? emp.name : '';
  document.getElementById('employeeNpk').value = emp ? emp.npk || '-' : '-';
  document.getElementById('employeeSection').value = emp ? emp.section : 'Staff';
  document.getElementById('employeeStatus').value = emp ? emp.status : 'active';
  document.getElementById('modalEmployeeTitle').textContent = emp ? 'Edit Karyawan' : 'Tambah Karyawan';
  window.APP_UTILS.openModal('modalEmployee');
}

function openEditEmployee(id) {
  const emp = window.APP_STATE.employees.find((e) => e.id === id);
  if (emp) openEmployeeModal(emp);
}

async function handleEmployeeSubmit(event) {
  event.preventDefault();
  if (!window.APP_STATE.isAdmin || !window.dbClient) return;

  const id = document.getElementById('employeeId').value;
  const payload = {
    name: document.getElementById('employeeName').value.trim(),
    npk: document.getElementById('employeeNpk').value.trim() || '-',
    section: document.getElementById('employeeSection').value,
    status: document.getElementById('employeeStatus').value
  };

  if (!payload.name) {
    window.APP_UTILS.showToast('warning', 'Nama Wajib Diisi');
    return;
  }

  window.APP_UTILS.setLoading(true);
  try {
    if (id) {
      const { error } = await window.dbClient.from('employees').update(payload).eq('id', id);
      if (error) throw error;
      await window.SUPABASE_API.logAudit('employees', id, 'UPDATE', payload);
      window.APP_UTILS.showToast('success', 'Karyawan Diperbarui');
    } else {
      const { data, error } = await window.dbClient.from('employees').insert(payload).select().single();
      if (error) throw error;
      await window.SUPABASE_API.logAudit('employees', data.id, 'INSERT', payload);
      window.APP_UTILS.showToast('success', 'Karyawan Ditambahkan');
    }

    window.APP_UTILS.closeModal('modalEmployee');
    await window.SUPABASE_API.fetchAllData(false);
  } catch (err) {
    window.APP_UTILS.showToast('error', 'Gagal Menyimpan', err.message);
  } finally {
    window.APP_UTILS.setLoading(false);
  }
}

async function deleteEmployee(id) {
  if (!window.APP_STATE.isAdmin || !window.dbClient) return;

  const hasPayments = window.APP_STATE.payments.some((p) => p.employee_id === id);
  if (hasPayments) {
    await Swal.fire({
      icon: 'info',
      title: 'Karyawan Memiliki Riwayat Iuran',
      text: 'Demi menjaga integritas audit, karyawan yang sudah memiliki transaksi tidak dapat dihapus permanen. Ubah statusnya menjadi Nonaktif melalui tombol Edit.',
      confirmButtonColor: '#0f3d7a'
    });
    return;
  }

  const confirmed = await window.APP_UTILS.confirmDelete(
    'Hapus Data Karyawan?',
    'Tindakan ini tidak dapat dibatalkan.'
  );
  if (!confirmed) return;

  window.APP_UTILS.setLoading(true);
  try {
    const { error } = await window.dbClient.from('employees').delete().eq('id', id);
    if (error) throw error;
    await window.SUPABASE_API.logAudit('employees', id, 'DELETE');
    window.APP_UTILS.showToast('success', 'Karyawan Dihapus');
    await window.SUPABASE_API.fetchAllData(false);
  } catch (err) {
    window.APP_UTILS.showToast('error', 'Gagal Menghapus', err.message);
  } finally {
    window.APP_UTILS.setLoading(false);
  }
}

window.EMPLOYEES_API = {
  renderEmployeesTable,
  openEmployeeModal,
  openEditEmployee,
  handleEmployeeSubmit,
  deleteEmployee
};