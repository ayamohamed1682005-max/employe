const state = {
  employees: [],
  todayRecords: [],
  historyRecords: [],
};

// DOM Elements
const tabButtons = document.querySelectorAll('.tab-btn');
const tabPanels = document.querySelectorAll('.tab-panel');
const dbStatusBadge = document.getElementById('dbStatusBadge');
const dbStatusText = document.getElementById('dbStatusText');

const liveClockEl = document.getElementById('liveClock');
const liveDateEl = document.getElementById('liveDate');
const workStartLabel = document.getElementById('workStartLabel');
const graceLabel = document.getElementById('graceLabel');

const employeeSelect = document.getElementById('employeeSelect');
const employeeCodeInput = document.getElementById('employeeCodeInput');
const attendanceNotes = document.getElementById('attendanceNotes');
const btnCheckIn = document.getElementById('btnCheckIn');
const btnCheckOut = document.getElementById('btnCheckOut');
const kioskFeedback = document.getElementById('kioskFeedback');

const statTotal = document.getElementById('statTotal');
const statPresent = document.getElementById('statPresent');
const statLate = document.getElementById('statLate');
const statCheckedOut = document.getElementById('statCheckedOut');
const statAbsent = document.getElementById('statAbsent');

const todayDateLabel = document.getElementById('todayDateLabel');
const todaySearchInput = document.getElementById('todaySearchInput');
const btnRefreshToday = document.getElementById('btnRefreshToday');
const todayTableBody = document.getElementById('todayTableBody');

const historyFilterForm = document.getElementById('historyFilterForm');
const filterFrom = document.getElementById('filterFrom');
const filterTo = document.getElementById('filterTo');
const filterEmployee = document.getElementById('filterEmployee');
const filterStatus = document.getElementById('filterStatus');
const btnResetFilters = document.getElementById('btnResetFilters');
const btnExportCsv = document.getElementById('btnExportCsv');
const historyTableBody = document.getElementById('historyTableBody');

const addEmployeeForm = document.getElementById('addEmployeeForm');
const empName = document.getElementById('empName');
const empCode = document.getElementById('empCode');
const empDepartment = document.getElementById('empDepartment');
const empPosition = document.getElementById('empPosition');
const empPhone = document.getElementById('empPhone');
const employeeFeedback = document.getElementById('employeeFeedback');
const empSearchInput = document.getElementById('empSearchInput');
const employeesTableBody = document.getElementById('employeesTableBody');

// Helpers
async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'حدث خطأ غير متوقع');
  }
  return data;
}

function showFeedback(el, message, type = 'success') {
  el.textContent = message;
  el.className = `feedback ${type}`;
  clearTimeout(el._timer);
  el._timer = setTimeout(() => {
    el.className = 'feedback hidden';
  }, 5000);
}

function formatTime(isoDate) {
  if (!isoDate) return '—';
  return new Date(isoDate).toLocaleTimeString('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatDuration(minutes) {
  if (!minutes || minutes <= 0) return '—';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins} د`;
  return `${hrs} س ${mins} د`;
}

function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Live Clock
function updateClock() {
  const now = new Date();
  liveClockEl.textContent = now.toLocaleTimeString('en-GB', { hour12: false });
  liveDateEl.textContent = now.toLocaleDateString('ar-EG', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

// Tabs Navigation
tabButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    tabButtons.forEach((b) => b.classList.toggle('active', b === btn));
    tabPanels.forEach((p) => p.classList.toggle('active', p.id === `tab-${target}`));

    if (target === 'history' && state.historyRecords.length === 0) {
      loadHistory();
    }
    if (target === 'employees') {
      loadEmployees();
    }
  });
});

// Health Check
async function checkHealth() {
  try {
    const data = await apiFetch('/api/health');
    workStartLabel.textContent = data.workStartTime || '09:00';
    graceLabel.textContent = `${data.lateGraceMinutes ?? 15} دقيقة`;

    if (data.dbConnected) {
      dbStatusBadge.className = 'status-pill connected';
      dbStatusText.textContent = 'متصل بـ MongoDB';
    } else {
      dbStatusBadge.className = 'status-pill disconnected';
      dbStatusText.textContent = 'MongoDB غير متصل';
    }
    return data.dbConnected;
  } catch {
    dbStatusBadge.className = 'status-pill disconnected';
    dbStatusText.textContent = 'تعذر الاتصال بالخادم';
    return false;
  }
}

// Employees
async function loadEmployees() {
  try {
    const data = await apiFetch('/api/employees');
    state.employees = data.employees || [];
    populateEmployeeSelects();
    renderEmployeesTable();
  } catch (err) {
    employeesTableBody.innerHTML = `<tr><td colspan="7" class="empty-cell">${escapeHtml(err.message)}</td></tr>`;
  }
}

function populateEmployeeSelects() {
  const activeEmployees = state.employees.filter((e) => e.isActive);

  employeeSelect.innerHTML = '<option value="">-- اختر موظفاً أو أدخل الكود --</option>';
  activeEmployees.forEach((emp) => {
    const opt = document.createElement('option');
    opt.value = emp.employeeCode;
    opt.textContent = `${emp.name} (${emp.employeeCode})`;
    employeeSelect.appendChild(opt);
  });

  const currentFilterVal = filterEmployee.value;
  filterEmployee.innerHTML = '<option value="">الكل</option>';
  state.employees.forEach((emp) => {
    const opt = document.createElement('option');
    opt.value = emp._id;
    opt.textContent = `${emp.name} (${emp.employeeCode})`;
    filterEmployee.appendChild(opt);
  });
  filterEmployee.value = currentFilterVal;
}

function renderEmployeesTable() {
  const q = empSearchInput.value.trim().toLowerCase();
  const filtered = state.employees.filter((emp) => {
    if (!q) return true;
    return (
      emp.name.toLowerCase().includes(q) ||
      emp.employeeCode.toLowerCase().includes(q) ||
      (emp.department || '').toLowerCase().includes(q)
    );
  });

  if (filtered.length === 0) {
    employeesTableBody.innerHTML =
      '<tr><td colspan="7" class="empty-cell">لا يوجد موظفون مطابقون للبحث</td></tr>';
    return;
  }

  employeesTableBody.innerHTML = filtered
    .map(
      (emp) => `
      <tr>
        <td><strong>${escapeHtml(emp.employeeCode)}</strong></td>
        <td>${escapeHtml(emp.name)}</td>
        <td>${escapeHtml(emp.department || '—')}</td>
        <td>${escapeHtml(emp.position || '—')}</td>
        <td>${escapeHtml(emp.phone || '—')}</td>
        <td>
          <span class="pill ${emp.isActive ? 'pill-present' : 'pill-inactive'}">
            ${emp.isActive ? 'نشط' : 'غير نشط'}
          </span>
        </td>
        <td>
          <div class="row-actions">
            <button
              type="button"
              class="btn btn-ghost btn-sm"
              onclick="toggleEmployeeStatus('${emp._id}', ${!emp.isActive})"
            >
              ${emp.isActive ? 'تعطيل' : 'تفعيل'}
            </button>
            <button
              type="button"
              class="btn btn-danger btn-sm"
              onclick="deleteEmployee('${emp._id}', '${escapeHtml(emp.name)}')"
            >
              حذف
            </button>
          </div>
        </td>
      </tr>
    `
    )
    .join('');
}

window.toggleEmployeeStatus = async (id, isActive) => {
  try {
    await apiFetch(`/api/employees/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    });
    await Promise.all([loadEmployees(), loadTodayAttendance()]);
  } catch (err) {
    alert(err.message);
  }
};

window.deleteEmployee = async (id, name) => {
  if (!confirm(`هل أنت متأكد من حذف الموظف (${name}) وسجل حضوره بالكامل؟`)) return;
  try {
    await apiFetch(`/api/employees/${id}`, { method: 'DELETE' });
    await Promise.all([loadEmployees(), loadTodayAttendance()]);
  } catch (err) {
    alert(err.message);
  }
};

employeeSelect.addEventListener('change', () => {
  if (employeeSelect.value) {
    employeeCodeInput.value = employeeSelect.value;
  }
});

empSearchInput.addEventListener('input', renderEmployeesTable);

addEmployeeForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const data = await apiFetch('/api/employees', {
      method: 'POST',
      body: JSON.stringify({
        name: empName.value,
        employeeCode: empCode.value,
        department: empDepartment.value,
        position: empPosition.value,
        phone: empPhone.value,
      }),
    });
    showFeedback(
      employeeFeedback,
      `${data.message} (${data.employee.employeeCode})`,
      'success'
    );
    addEmployeeForm.reset();
    empDepartment.value = 'عام';
    await Promise.all([loadEmployees(), loadTodayAttendance()]);
  } catch (err) {
    showFeedback(employeeFeedback, err.message, 'error');
  }
});

// Attendance Kiosk & Today
async function loadTodayAttendance() {
  try {
    const data = await apiFetch('/api/attendance/today');
    state.todayRecords = data.records || [];
    todayDateLabel.textContent = `تاريخ اليوم: ${data.date}`;

    const s = data.stats || {};
    statTotal.textContent = s.totalEmployees ?? 0;
    statPresent.textContent = s.presentCount ?? 0;
    statLate.textContent = s.lateCount ?? 0;
    statCheckedOut.textContent = s.checkedOutCount ?? 0;
    statAbsent.textContent = s.absentCount ?? 0;

    renderTodayTable();
  } catch (err) {
    todayTableBody.innerHTML = `<tr><td colspan="8" class="empty-cell">${escapeHtml(err.message)}</td></tr>`;
  }
}

function renderTodayTable() {
  const q = todaySearchInput.value.trim().toLowerCase();
  const filtered = state.todayRecords.filter((rec) => {
    if (!q) return true;
    const emp = rec.employee || {};
    return (
      (emp.name || '').toLowerCase().includes(q) ||
      (emp.employeeCode || '').toLowerCase().includes(q) ||
      (emp.department || '').toLowerCase().includes(q)
    );
  });

  if (filtered.length === 0) {
    todayTableBody.innerHTML =
      '<tr><td colspan="8" class="empty-cell">لا توجد سجلات حضور اليوم حتى الآن</td></tr>';
    return;
  }

  todayTableBody.innerHTML = filtered
    .map((rec) => {
      const emp = rec.employee || {};
      const statusLabel = rec.status === 'late' ? 'متأخر' : 'في الموعد';
      const statusClass = rec.status === 'late' ? 'pill-late' : 'pill-present';
      return `
        <tr>
          <td><strong>${escapeHtml(emp.employeeCode || '—')}</strong></td>
          <td>${escapeHtml(emp.name || 'موظف محذوف')}</td>
          <td>${escapeHtml(emp.department || '—')}</td>
          <td>${formatTime(rec.checkIn)}</td>
          <td>${formatTime(rec.checkOut)}</td>
          <td>${formatDuration(rec.workMinutes)}</td>
          <td><span class="pill ${statusClass}">${statusLabel}</span></td>
          <td>${escapeHtml(rec.notes || '—')}</td>
        </tr>
      `;
    })
    .join('');
}

async function submitAttendance(type) {
  const code = employeeCodeInput.value.trim();
  if (!code) {
    showFeedback(kioskFeedback, 'يرجى إدخال كود الموظف أو اختياره من القائمة', 'error');
    employeeCodeInput.focus();
    return;
  }

  btnCheckIn.disabled = true;
  btnCheckOut.disabled = true;

  try {
    const endpoint =
      type === 'in' ? '/api/attendance/check-in' : '/api/attendance/check-out';
    const data = await apiFetch(endpoint, {
      method: 'POST',
      body: JSON.stringify({
        employeeCode: code,
        notes: attendanceNotes.value.trim(),
      }),
    });

    const feedbackType =
      type === 'in' && data.record?.status === 'late' ? 'warning' : 'success';
    showFeedback(kioskFeedback, data.message, feedbackType);
    attendanceNotes.value = '';
    await loadTodayAttendance();
  } catch (err) {
    showFeedback(kioskFeedback, err.message, 'error');
  } finally {
    btnCheckIn.disabled = false;
    btnCheckOut.disabled = false;
  }
}

btnCheckIn.addEventListener('click', () => submitAttendance('in'));
btnCheckOut.addEventListener('click', () => submitAttendance('out'));
todaySearchInput.addEventListener('input', renderTodayTable);
btnRefreshToday.addEventListener('click', loadTodayAttendance);

// History & CSV Export
async function loadHistory() {
  const params = new URLSearchParams();
  if (filterFrom.value) params.set('from', filterFrom.value);
  if (filterTo.value) params.set('to', filterTo.value);
  if (filterEmployee.value) params.set('employeeId', filterEmployee.value);
  if (filterStatus.value) params.set('status', filterStatus.value);

  try {
    const data = await apiFetch(`/api/attendance?${params.toString()}`);
    state.historyRecords = data.records || [];
    renderHistoryTable();
  } catch (err) {
    historyTableBody.innerHTML = `<tr><td colspan="9" class="empty-cell">${escapeHtml(err.message)}</td></tr>`;
  }
}

function renderHistoryTable() {
  if (state.historyRecords.length === 0) {
    historyTableBody.innerHTML =
      '<tr><td colspan="9" class="empty-cell">لا توجد سجلات مطابقة للفلاتر المحددة</td></tr>';
    return;
  }

  historyTableBody.innerHTML = state.historyRecords
    .map((rec) => {
      const emp = rec.employee || {};
      const statusLabel = rec.status === 'late' ? 'متأخر' : 'في الموعد';
      const statusClass = rec.status === 'late' ? 'pill-late' : 'pill-present';
      return `
        <tr>
          <td>${escapeHtml(rec.date)}</td>
          <td><strong>${escapeHtml(emp.employeeCode || '—')}</strong></td>
          <td>${escapeHtml(emp.name || 'موظف محذوف')}</td>
          <td>${escapeHtml(emp.department || '—')}</td>
          <td>${formatTime(rec.checkIn)}</td>
          <td>${formatTime(rec.checkOut)}</td>
          <td>${formatDuration(rec.workMinutes)}</td>
          <td><span class="pill ${statusClass}">${statusLabel}</span></td>
          <td>${escapeHtml(rec.notes || '—')}</td>
        </tr>
      `;
    })
    .join('');
}

historyFilterForm.addEventListener('submit', (e) => {
  e.preventDefault();
  loadHistory();
});

btnResetFilters.addEventListener('click', () => {
  historyFilterForm.reset();
  loadHistory();
});

btnExportCsv.addEventListener('click', () => {
  if (state.historyRecords.length === 0) {
    alert('لا توجد بيانات لتصديرها');
    return;
  }

  const headers = [
    'التاريخ',
    'كود الموظف',
    'الاسم',
    'القسم',
    'وقت الحضور',
    'وقت الانصراف',
    'مدة العمل (دقيقة)',
    'الحالة',
    'ملاحظات',
  ];

  const rows = state.historyRecords.map((rec) => {
    const emp = rec.employee || {};
    return [
      rec.date,
      emp.employeeCode || '',
      emp.name || '',
      emp.department || '',
      rec.checkIn ? new Date(rec.checkIn).toLocaleTimeString('en-GB') : '',
      rec.checkOut ? new Date(rec.checkOut).toLocaleTimeString('en-GB') : '',
      rec.workMinutes ?? 0,
      rec.status === 'late' ? 'متأخر' : 'في الموعد',
      (rec.notes || '').replaceAll('"', '""'),
    ]
      .map((cell) => `"${cell}"`)
      .join(',');
  });

  // UTF-8 BOM for proper Arabic rendering in Excel
  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `attendance-report-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
});

// Initialize
async function init() {
  updateClock();
  setInterval(updateClock, 1000);

  const dbOk = await checkHealth();
  if (dbOk) {
    await Promise.all([loadEmployees(), loadTodayAttendance()]);
  }
}

init();
