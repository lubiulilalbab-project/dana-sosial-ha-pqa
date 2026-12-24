// ============================================================================
// EKSPOR EXCEL (SHEETJS), CETAK PDF (JSPDF), & BACKUP/RESTORE JSON
// ============================================================================

function buildRecapRows(yearNum) {
  const { employees, payments } = window.APP_STATE;
  const map = new Map();
  payments.forEach((p) => {
    if (Number(p.period_year) === yearNum) {
      map.set(`${p.employee_id}_${Number(p.period_month)}`, Number(p.amount) || 0);
    }
  });

  return employees.map((emp, idx) => {
    let total = 0;
    const months = Array.from({ length: 12 }, (_, i) => {
      const val = map.get(`${emp.id}_${i + 1}`) || 0;
      total += val;
      return val;
    });
    return {
      No: idx + 1,
      'Nama Karyawan': emp.name,
      Bagian: emp.section,
      NPK: emp.npk || '-',
      Jan: months[0], Feb: months[1], Mar: months[2], Apr: months[3],
      Mei: months[4], Jun: months[5], Jul: months[6], Agu: months[7],
      Sep: months[8], Okt: months[9], Nov: months[10], Des: months[11],
      Total: total
    };
  });
}

function downloadWorkbook(rows, sheetName, fileName) {
  if (!window.XLSX) {
    window.APP_UTILS.showToast('error', 'Library Tidak Tersedia', 'SheetJS gagal dimuat.');
    return;
  }
  const ws = window.XLSX.utils.json_to_sheet(rows);
  const wb = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  window.XLSX.writeFile(wb, fileName);
}

function exportRecapExcel() {
  const year = Number(window.APP_STATE.selectedYear);
  const rows = buildRecapRows(year);
  const totalIncome = rows.reduce((s, r) => s + r.Total, 0);
  const totalExpense = window.APP_STATE.expenses
    .filter((e) => e.expense_date?.startsWith(String(year)))
    .reduce((s, e) => s + (Number(e.amount) || 0), 0);

  rows.push({
    No: '',
    'Nama Karyawan': 'RINGKASAN TAHUNAN',
    Bagian: '',
    NPK: '',
    Jan: '', Feb: '', Mar: '', Apr: '', Mei: '', Jun: '',
    Jul: '', Agu: '', Sep: '', Okt: '', Nov: '',
    Des: `Saldo: Rp${(totalIncome - totalExpense).toLocaleString('id-ID')}`,
    Total: totalIncome
  });

  downloadWorkbook(rows, `Rekap_${year}`, `Rekap_Dana_Sosial_${year}.xlsx`);
}

function exportEmployeesExcel() {
  const rows = window.APP_STATE.employees.map((e, i) => ({
    No: i + 1,
    'Nama Karyawan': e.name,
    NPK: e.npk || '-',
    Bagian: e.section,
    Status: e.status === 'active' ? 'Aktif' : 'Nonaktif'
  }));
  downloadWorkbook(rows, 'Karyawan', 'Data_Karyawan_HA_PQA.xlsx');
}

function exportExpensesExcel() {
  const rows = window.APP_STATE.expenses.map((e, i) => ({
    No: i + 1,
    Tanggal: e.expense_date,
    Nominal: Number(e.amount) || 0,
    Keterangan: e.description,
    'URL Bukti': e.image_url || '-'
  }));
  downloadWorkbook(rows, 'Pengeluaran', 'Data_Pengeluaran_HA_PQA.xlsx');
}

function exportTransactionsExcel() {
  const empMap = new Map(window.APP_STATE.employees.map((e) => [e.id, e]));
  const rows = [];
  window.APP_STATE.payments.forEach((p) => {
    const emp = empMap.get(p.employee_id);
    rows.push({
      ID: p.id,
      Jenis: 'Pemasukan',
      Nama_Keterangan: emp ? emp.name : '-',
      Bagian: emp ? emp.section : '-',
      Tanggal: p.payment_date,
      Periode: `${p.period_month}/${p.period_year}`,
      Nominal: Number(p.amount) || 0,
      Keterangan: p.description || ''
    });
  });
  window.APP_STATE.expenses.forEach((e) => {
    rows.push({
      ID: e.id,
      Jenis: 'Pengeluaran',
      Nama_Keterangan: e.description,
      Bagian: '-',
      Tanggal: e.expense_date,
      Periode: '-',
      Nominal: -(Number(e.amount) || 0),
      Keterangan: e.image_url ? 'Ada bukti foto' : ''
    });
  });
  downloadWorkbook(rows, 'Riwayat_Transaksi', 'Riwayat_Transaksi_HA_PQA.xlsx');
}

async function openExportMenu() {
  const { value: choice } = await Swal.fire({
    title: 'Ekspor Laporan Excel (.xlsx)',
    input: 'select',
    inputOptions: {
      recap: `Rekap Pembayaran (${window.APP_STATE.selectedYear})`,
      employees: 'Data Karyawan',
      expenses: 'Data Pengeluaran',
      transactions: 'Riwayat Transaksi'
    },
    showCancelButton: true,
    confirmButtonColor: '#0f3d7a',
    confirmButtonText: 'Unduh'
  });
  if (choice === 'recap') exportRecapExcel();
  if (choice === 'employees') exportEmployeesExcel();
  if (choice === 'expenses') exportExpensesExcel();
  if (choice === 'transactions') exportTransactionsExcel();
}

function generatePdfReport(type = 'recap') {
  if (!window.jspdf?.jsPDF) {
    window.APP_UTILS.showToast('error', 'Library PDF Gagal', 'jsPDF tidak tersedia.');
    return;
  }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const year = Number(window.APP_STATE.selectedYear);
  const { formatRupiah, formatDateID } = window.APP_UTILS;

  const totalIncome = window.APP_STATE.payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const totalExpense = window.APP_STATE.expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const balance = totalIncome - totalExpense;

  doc.setFontSize(15);
  doc.setTextColor(15, 61, 122);
  doc.text('LAPORAN DANA SOSIAL HA - PQA PT SHARP', 40, 42);

  doc.setFontSize(10);
  doc.setTextColor(80, 90, 105);
  doc.text(`Periode Tahun: ${year}  |  Dicetak: ${formatDateID(window.APP_UTILS.todayISO())}`, 40, 60);
  doc.text(
    `Total Pemasukan: ${formatRupiah(totalIncome)}   |   Total Pengeluaran: ${formatRupiah(totalExpense)}   |   Saldo Akhir: ${formatRupiah(balance)}`,
    40,
    76
  );

  if (type === 'expenses') {
    const body = window.APP_STATE.expenses.map((e, i) => [
      i + 1,
      formatDateID(e.expense_date),
      e.description,
      formatRupiah(e.amount)
    ]);
    doc.autoTable({
      startY: 92,
      head: [['No', 'Tanggal', 'Keterangan', 'Nominal']],
      body
    });
    doc.save(`Laporan_Pengeluaran_HA_PQA_${year}.pdf`);
    return;
  }

  const rows = buildRecapRows(year);
  const body = rows.map((r) => [
    r.No,
    r['Nama Karyawan'],
    r.Bagian,
    r.NPK,
    r.Jan || '-', r.Feb || '-', r.Mar || '-', r.Apr || '-', r.Mei || '-', r.Jun || '-',
    r.Jul || '-', r.Agu || '-', r.Sep || '-', r.Okt || '-', r.Nov || '-', r.Des || '-',
    formatRupiah(r.Total)
  ]);

  doc.autoTable({
    startY: 92,
    styles: { fontSize: 8 },
    head: [['No', 'Nama', 'Bagian', 'NPK', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des', 'Total']],
    body
  });
  doc.save(`Rekap_Dana_Sosial_HA_PQA_${year}.pdf`);
}

async function openPdfMenu() {
  const { value: choice } = await Swal.fire({
    title: 'Cetak Laporan PDF',
    input: 'select',
    inputOptions: {
      recap: `Rekap Dana Sosial Tahunan (${window.APP_STATE.selectedYear})`,
      expenses: 'Laporan Pengeluaran & Saldo'
    },
    showCancelButton: true,
    confirmButtonColor: '#0f3d7a',
    confirmButtonText: 'Cetak PDF'
  });
  if (choice) generatePdfReport(choice);
}

// ============================================================================
// BACKUP & RESTORE JSON (KHUSUS ADMIN)
// ============================================================================

function exportBackupJson() {
  if (!window.APP_STATE.isAdmin) return;
  const payload = {
    app: 'Dana Sosial HA - PQA PT SHARP',
    version: 1,
    exported_at: new Date().toISOString(),
    data: {
      employees: window.APP_STATE.employees,
      payments: window.APP_STATE.payments,
      expenses: window.APP_STATE.expenses,
      informations: window.APP_STATE.informations
    },
    media_manifest: window.APP_STATE.expenses
      .filter((e) => e.image_url || e.image_path)
      .map((e) => ({ expense_id: e.id, image_path: e.image_path, image_url: e.image_url }))
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `backup-dana-sosial-ha-pqa-${window.APP_UTILS.todayISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  window.APP_UTILS.showToast('success', 'Backup Diunduh', 'File JSON berhasil dibuat.');
}

async function handleRestoreJson(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file || !window.APP_STATE.isAdmin || !window.dbClient) return;

  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const data = parsed?.data;

    if (
      !data ||
      !Array.isArray(data.employees) ||
      !Array.isArray(data.payments) ||
      !Array.isArray(data.expenses) ||
      !Array.isArray(data.informations)
    ) {
      throw new Error('Struktur file backup JSON tidak valid.');
    }

    const confirm = await Swal.fire({
      icon: 'warning',
      title: 'Konfirmasi Restore Data',
      html: `Restore akan melakukan <strong>upsert</strong> (memperbarui data dengan ID yang sama tanpa menggandakan) untuk:<br>
        • ${data.employees.length} Karyawan<br>
        • ${data.payments.length} Pembayaran<br>
        • ${data.expenses.length} Pengeluaran<br>
        • ${data.informations.length} Informasi`,
      showCancelButton: true,
      confirmButtonColor: '#0f3d7a',
      confirmButtonText: 'Lanjutkan Restore',
      cancelButtonText: 'Batal'
    });
    if (!confirm.isConfirmed) return;

    window.APP_UTILS.setLoading(true);

    if (data.employees.length) {
      const { error } = await window.dbClient.from('employees').upsert(data.employees, { onConflict: 'id' });
      if (error) throw error;
    }
    if (data.payments.length) {
      const { error } = await window.dbClient.from('payments').upsert(data.payments, { onConflict: 'id' });
      if (error) throw error;
    }
    if (data.expenses.length) {
      const { error } = await window.dbClient.from('expenses').upsert(data.expenses, { onConflict: 'id' });
      if (error) throw error;
    }
    if (data.informations.length) {
      const { error } = await window.dbClient.from('informations').upsert(data.informations, { onConflict: 'id' });
      if (error) throw error;
    }

    await window.SUPABASE_API.logAudit('system', null, 'RESTORE', {
      employees: data.employees.length,
      payments: data.payments.length,
      expenses: data.expenses.length,
      informations: data.informations.length
    });

    await window.SUPABASE_API.fetchAllData(false);
    window.APP_UTILS.showToast('success', 'Restore Selesai', 'Seluruh data berhasil disinkronkan.');
  } catch (err) {
    window.APP_UTILS.showToast('error', 'Restore Gagal', err.message);
  } finally {
    window.APP_UTILS.setLoading(false);
  }
}

function buildWhatsAppSummaryText() {
  const { formatRupiah } = window.APP_UTILS;
  const { MONTHS } = window.APP_CONFIG;
  const { employees, payments, expenses, selectedYear } = window.APP_STATE;

  const yearNum = Number(selectedYear) || new Date().getFullYear();
  const activeEmployees = employees.filter((e) => e.status === 'active');

  const totalIncome = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const totalExpense = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const balance = totalIncome - totalExpense;

  const yearIncome = payments
    .filter((p) => Number(p.period_year) === yearNum)
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  const nowMonth = new Date().getMonth() + 1;
  const paidIds = new Set(
    payments
      .filter(
        (p) =>
          Number(p.period_year) === yearNum &&
          Number(p.period_month) === nowMonth &&
          Number(p.amount) > 0
      )
      .map((p) => p.employee_id)
  );
  const paidCount = activeEmployees.filter((e) => paidIds.has(e.id)).length;
  const unpaidCount = Math.max(activeEmployees.length - paidCount, 0);

  // GANTI LINK DI BAWAH INI SESUAI URL APLIKASI ANDA
  const appLink = 'https://lubiulilalbab-project.github.io/dana-sosial-ha-pqa/';

  return [
    `Dear Team,`,
    `*RINGKASAN DANA SOSIAL HA - PQA | PT SHARP*`,
    `Periode Filter: *${yearNum}* (${MONTHS[nowMonth - 1]} ${yearNum})`,
    ``,
    `• Saldo Kumulatif: *${formatRupiah(balance)}*`,
    `• Total Pemasukan: ${formatRupiah(totalIncome)}`,
    `• Pemasukan ${yearNum}: ${formatRupiah(yearIncome)}`,
    `• Total Pengeluaran: ${formatRupiah(totalExpense)}`,
    `• Status Bulan Ini: *${paidCount} Lunas* • ${unpaidCount} Belum`,
    ``,
    `Lihat rekap lengkap di sini:`,
    appLink
  ].join('\n');
}

function shareSummaryToWhatsApp() {
  const text = buildWhatsAppSummaryText();
  const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(waUrl, '_blank', 'noopener,noreferrer');
}

window.SHARE_API = { shareSummaryToWhatsApp };

window.REPORTS_API = {
  openExportMenu,
  exportEmployeesExcel,
  exportExpensesExcel,
  exportTransactionsExcel,
  openPdfMenu,
  exportBackupJson,
  handleRestoreJson
};
