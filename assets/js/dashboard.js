// ============================================================================
// DASHBOARD & TABEL REKAP DANA SOSIAL (MATRIX JAN-DES)
// ============================================================================

function getAvailableYears() {
  const years = new Set([new Date().getFullYear(), 2026]);
  window.APP_STATE.payments.forEach((p) => years.add(Number(p.period_year)));
  window.APP_STATE.expenses.forEach((e) => {
    if (e.expense_date) years.add(Number(e.expense_date.slice(0, 4)));
  });
  return Array.from(years).filter((y) => !Number.isNaN(y)).sort((a, b) => b - a);
}

function populateYearSelectors() {
  const years = getAvailableYears();
  const currentSel = Number(window.APP_STATE.selectedYear) || new Date().getFullYear();
  if (!years.includes(currentSel)) {
    window.APP_STATE.selectedYear = years[0] || new Date().getFullYear();
  }

  const selects = ['globalYearFilter', 'filterExpenseYear', 'filterTxYear'];
  selects.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    const prev = el.value;
    const isGlobal = id === 'globalYearFilter';
    el.innerHTML = isGlobal ? '' : '<option value="">Semua Tahun</option>';
    years.forEach((y) => {
      const opt = document.createElement('option');
      opt.value = String(y);
      opt.textContent = String(y);
      el.appendChild(opt);
    });
    if (isGlobal) {
      el.value = String(window.APP_STATE.selectedYear);
    } else if (prev && years.includes(Number(prev))) {
      el.value = prev;
    }
  });
}

function renderDashboard() {
  const { formatRupiah, escapeHTML } = window.APP_UTILS;
  const { MONTHS, MONTHS_SHORT, STANDARD_DUES } = window.APP_CONFIG;
  const { employees, payments, expenses, selectedYear } = window.APP_STATE;

  const yearNum = Number(selectedYear);
  const activeEmployees = employees.filter((e) => e.status === 'active');

  // Total keseluruhan & tahun terpilih
  const totalIncomeAll = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const totalExpenseAll = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const balanceAll = totalIncomeAll - totalExpenseAll;

  const yearPayments = payments.filter((p) => Number(p.period_year) === yearNum);
  const yearIncome = yearPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  document.getElementById('kpiBalance').textContent = formatRupiah(balanceAll);
  document.getElementById('kpiIncome').textContent = formatRupiah(totalIncomeAll);
  document.getElementById('kpiExpense').textContent = formatRupiah(totalExpenseAll);
  document.getElementById('kpiEmployees').textContent = String(activeEmployees.length);
  document.getElementById('kpiYearLabel').textContent = `Saldo Kumulatif • Filter ${yearNum}`;
  document.getElementById('chartYearBadge').textContent = String(yearNum);
  document.getElementById('recapSummaryText').textContent =
    `Total pemasukan tahun ${yearNum}: ${formatRupiah(yearIncome)} (Saldo kumulatif: ${formatRupiah(balanceAll)})`;

  // Ringkasan bulan berjalan (mengikuti bulan saat ini pada tahun terpilih jika ada)
  const nowMonth = new Date().getMonth() + 1;
  document.getElementById('currentMonthBadge').textContent = `${MONTHS[nowMonth - 1]} ${yearNum}`;

  const paidEmployeeIds = new Set(
    payments
      .filter((p) => Number(p.period_year) === yearNum && Number(p.period_month) === nowMonth && Number(p.amount) > 0)
      .map((p) => p.employee_id)
  );
  const paidCount = activeEmployees.filter((e) => paidEmployeeIds.has(e.id)).length;
  const unpaidCount = Math.max(activeEmployees.length - paidCount, 0);

  document.getElementById('paidCount').textContent = String(paidCount);
  document.getElementById('unpaidCount').textContent = String(unpaidCount);
  document.getElementById('kpiMonthStatus').textContent = `Bulan ini: ${paidCount} lunas • ${unpaidCount} belum`;

  // Grafik Pemasukan vs Pengeluaran per bulan
  renderFinanceChart(yearNum, payments, expenses, MONTHS_SHORT);

  // Render tabel matriks rekap pembayaran
  renderPaymentsMatrix(yearNum, employees, payments, STANDARD_DUES, escapeHTML);
}

function renderFinanceChart(yearNum, payments, expenses, labels) {
  const canvas = document.getElementById('financeChart');
  if (!canvas || !window.Chart) return;

  const incomeByMonth = Array(12).fill(0);
  const expenseByMonth = Array(12).fill(0);

  payments.forEach((p) => {
    if (Number(p.period_year) === yearNum) {
      const idx = Number(p.period_month) - 1;
      if (idx >= 0 && idx < 12) incomeByMonth[idx] += Number(p.amount) || 0;
    }
  });

  expenses.forEach((e) => {
    if (!e.expense_date) return;
    const [y, m] = e.expense_date.split('-').map(Number);
    if (y === yearNum && m >= 1 && m <= 12) {
      expenseByMonth[m - 1] += Number(e.amount) || 0;
    }
  });

  if (window.APP_STATE.financeChart) {
    window.APP_STATE.financeChart.destroy();
  }

  window.APP_STATE.financeChart = new window.Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Pemasukan (Rp)',
          data: incomeByMonth,
          backgroundColor: '#0f3d7a',
          borderRadius: 6
        },
        {
          label: 'Pengeluaran (Rp)',
          data: expenseByMonth,
          backgroundColor: '#38bdf8',
          borderRadius: 6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'top' }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            callback: (val) => 'Rp' + Number(val).toLocaleString('id-ID')
          }
        }
      }
    }
  });
}

function sortEmployeesByOrder(list) {
  return [...list].sort((a, b) => {
    const orderA = a.sort_order ?? 999999;
    const orderB = b.sort_order ?? 999999;
    if (orderA !== orderB) return orderA - orderB;
    return String(a.name || '').localeCompare(String(b.name || ''), 'id');
  });
}

function renderPaymentsMatrix(yearNum, employees, payments, standardDues, escapeHTML) {
  const tbody = document.getElementById('paymentsMatrixBody');
  const emptyEl = document.getElementById('paymentsEmpty');
  const search = (document.getElementById('searchPaymentInput')?.value || '').trim().toLowerCase();
  const sectionFilter = document.getElementById('filterPaymentSection')?.value || '';

// Map pembayaran tahun terpilih: key = `${employee_id}_${month}`
  const paymentMap = new Map();
  payments.forEach((p) => {
    if (Number(p.period_year) === yearNum) {
      const key = `${p.employee_id}_${Number(p.period_month)}`;
      const prev = paymentMap.get(key);
      // Prioritaskan record dengan nominal > 0 jika kebetulan ada duplikat
      if (!prev || (Number(p.amount) > 0 && Number(prev.amount) <= 0)) {
        paymentMap.set(key, p);
      }
    }
  });

  const filtered = sortEmployeesByOrder(
    employees.filter((emp) => {
      const matchSection = !sectionFilter || emp.section === sectionFilter;
      const matchSearch =
        !search ||
        emp.name.toLowerCase().includes(search) ||
        String(emp.npk || '').toLowerCase().includes(search);
      return matchSection && matchSearch;
    })
  );
  if (!filtered.length) {
    tbody.innerHTML = '';
    emptyEl.classList.remove('hidden');
    return;
  }
  emptyEl.classList.add('hidden');

  tbody.innerHTML = filtered
    .map((emp, idx) => {
      let rowTotal = 0;
      const monthCells = Array.from({ length: 12 }, (_, i) => {
        const month = i + 1;
        const tx = paymentMap.get(`${emp.id}_${month}`);
        const amount = tx ? Number(tx.amount) || 0 : 0;

        if (!tx || amount === 0) {
          return `<td class="cell-empty" data-emp-id="${emp.id}" data-month="${month}" data-year="${yearNum}" title="Klik untuk input/edit">-</td>`;
        }

        rowTotal += amount;
        const cssClass = amount === standardDues ? 'cell-paid' : 'cell-custom';
        const label = amount.toLocaleString('id-ID');
        const note = tx.is_migration ? ' [Migrasi]' : '';
        return `<td class="${cssClass}" data-tx-id="${tx.id}" data-emp-id="${emp.id}" data-month="${month}" data-year="${yearNum}" title="Tanggal: ${tx.payment_date}${note}">${label}</td>`;
      }).join('');

      const statusTag = emp.status === 'inactive' ? ' <span class="badge badge-inactive">Nonaktif</span>' : '';
      return `
        <tr>
          <td>${idx + 1}</td>
          <td class="col-sticky">${escapeHTML(emp.name)}${statusTag}</td>
          
          ${monthCells}
          <td class="col-total">${window.APP_UTILS.formatRupiah(rowTotal)}</td>
        </tr>
      `;
    })
    .join('');

  // Klik sel untuk admin (edit jika sudah ada, input jika kosong)
  tbody.querySelectorAll('td[data-emp-id]').forEach((td) => {
    td.addEventListener('click', () => {
      if (!window.APP_STATE.isAdmin) return;
      const txId = td.dataset.txId;
      const empId = td.dataset.empId;
      const month = Number(td.dataset.month);
      const year = Number(td.dataset.year);
      if (txId && window.PAYMENTS_API?.openEditPaymentModal) {
        window.PAYMENTS_API.openEditPaymentModal(txId);
      } else if (window.PAYMENTS_API?.openPaymentModal) {
        window.PAYMENTS_API.openPaymentModal({ employeeId: empId, month, year });
      }
    });
  });
}

window.DASHBOARD_API = {
  populateYearSelectors,
  renderDashboard
};
