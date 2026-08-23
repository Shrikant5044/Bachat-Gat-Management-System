const API = 'http://localhost:3000/api';

// ===== State =====
let currentPage = 'dashboard';
let editingId = null;
let editingType = null;
let isEdit = false;
let membersCache = [];
let meetingsCache = [];
let loansCache = [];

// ===== Navigation =====
document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    const page = btn.dataset.page;
    navigateTo(page);
  });
});

function navigateTo(page) {
  currentPage = page;

  // Update nav active
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const targetNav = document.querySelector(`.nav-item[data-page="${page}"]`);
  if (targetNav) targetNav.classList.add('active');

  // Update pages
  document.querySelectorAll('.section-page').forEach(p => p.classList.remove('active'));
  document.getElementById(`page-${page}`).classList.add('active');

  // Update topbar titles
  const titles = {
    dashboard: 'System Overview', members: 'Member Directory', savings: 'Savings Ledger',
    loans: 'Loan Portfolio', repayments: 'Repayment Log', meetings: 'Meeting History',
    attendance: 'Attendance Tracking', groupfund: 'Group Fund Ledger', reports: 'Financial Analytics'
  };
  document.getElementById('pageTitle').textContent = titles[page];
  
  const breadcrumb = document.getElementById('breadcrumb');
  if(breadcrumb) breadcrumb.textContent = `Home / ${titles[page]}`;

  // Load data
  loadPageData(page);
}

// Mobile toggle — guard against missing sidebar (top-nav layout has none)
const mobileToggleBtn = document.getElementById('mobileToggle');
if (mobileToggleBtn) {
  mobileToggleBtn.addEventListener('click', () => {
    const sidebar = document.getElementById('sidebar');
    if (sidebar) sidebar.classList.toggle('open');
  });
}

// ===== Toast =====
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `${type === 'success' ? '✓' : '✕'} ${message}`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}

// ===== Date Formatting =====
function fmtDate(d) {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('en-IN');
}

// ===== Fetch Helper =====
async function api(url, options = {}) {
  try {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Something went wrong');
    return data;
  } catch (err) {
    showToast(err.message, 'error');
    throw err;
  }
}

// ===== Load Page Data =====
function loadPageData(page) {
  switch (page) {
    case 'dashboard': loadDashboard(); break;
    case 'members': loadMembers(); break;
    case 'savings': loadSavings(); break;
    case 'loans': loadLoans(); break;
    case 'repayments': loadRepayments(); break;
    case 'meetings': loadMeetings(); break;
    case 'attendance': loadAttendance(); break;
    case 'groupfund': loadGroupFund(); break;
    case 'reports': loadReports(); break;
  }
}

// ── Dashboard chart (window scope to survive re-renders)
window.dashboardMainChartObj = null;

// Shared Chart.js defaults for consistent dark theme
function applyChartDefaults() {
  Chart.defaults.color = '#9CA3AF'; // text-secondary
  Chart.defaults.font.family = "'Inter', sans-serif";
  Chart.defaults.font.size = 12;
}
applyChartDefaults();

/** Glow effect plugin for line charts */
const neonGlowPlugin = {
  id: 'neonGlow',
  beforeDatasetDraw(chart, args, options) {
    if (chart.config.type !== 'line') return;
    const ctx = chart.ctx;
    ctx.save();
    ctx.shadowColor = '#00FFC6';
    ctx.shadowBlur = 25;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 6;
  },
  afterDatasetDraw(chart) {
    chart.ctx.restore();
  }
};

/** Build a premium neon line dataset using strictly #00FFC6 */
function buildLineDataset(ctx, label, data, colorHex, height = 300) {
  return {
    label, data,
    borderColor: '#00FFC6',
    backgroundColor: 'rgba(0, 255, 198, 0.15)',
    borderWidth: 2.5,
    tension: 0.45, // smooth 3D curve
    fill: true,
    pointRadius: 0, // hide by default for minimal clean look
    pointHoverRadius: 6,
    pointHoverBackgroundColor: '#00FFC6',
    pointHoverBorderColor: '#0B0F1A',
    pointHoverBorderWidth: 2
  };
}

/** Shared premium chart options */
function premiumLineOptions(yLabel = '₹') {
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: {
      duration: 800,
      easing: 'easeInOutQuart'
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        mode: 'index', intersect: false,
        backgroundColor: '#1F2937',      // bg-surface
        titleColor: '#E5E7EB',           // text-primary
        bodyColor: '#00FFC6',            // accent text
        borderColor: 'rgba(255,255,255,0.05)',
        borderWidth: 1,
        padding: 12,
        cornerRadius: 8,
        displayColors: false,
        callbacks: {
          label: c => ` ${yLabel}${Number(c.parsed.y).toLocaleString('en-IN')}`
        }
      }
    },
    scales: {
      x: {
        grid: { display: false },
        border: { display: false },
        ticks: { color: 'rgba(255, 255, 255, 0.4)', font: { size: 11 }, maxRotation: 0 } // muted text
      },
      y: {
        beginAtZero: true,
        grid: { color: 'rgba(255, 255, 255, 0.05)', drawBorder: false }, // lighter grid line
        border: { display: false },
        ticks: {
          color: 'rgba(255, 255, 255, 0.4)', font: { size: 11 },
          callback: v => yLabel + Number(v).toLocaleString('en-IN')
        }
      }
    },
    interaction: { mode: 'nearest', axis: 'x', intersect: false }
  };
}

async function loadDashboard() {
  try {
    const d = await api(`${API}/dashboard`);
    document.getElementById('stat-members').textContent = d.total_members;
    document.getElementById('stat-savings').textContent = `₹${Number(d.total_savings).toLocaleString('en-IN')}`;
    document.getElementById('stat-loans').textContent = d.active_loans;
    document.getElementById('stat-fund').textContent = `₹${Number(d.fund_balance).toLocaleString('en-IN')}`;

    // Monthly Savings Chart
    const monthlySavings = await api(`${API}/reports/monthly-savings`);
    const chartCanvas = document.getElementById('dashboardMainChart');
    if (chartCanvas) {
      const ctx = chartCanvas.getContext('2d');
      if (window.dashboardMainChartObj) window.dashboardMainChartObj.destroy();

      const labels = monthlySavings.length ? monthlySavings.map(m => m.month || '?')          : ['No Data'];
      const vals   = monthlySavings.length ? monthlySavings.map(m => Number(m.total_savings)) : [0];

      window.dashboardMainChartObj = new Chart(ctx, {
        type: 'line',
        data: { labels, datasets: [ buildLineDataset(ctx, 'Savings (₹)', vals, '#00FFC6', 300) ] },
        options: premiumLineOptions(),
        plugins: [neonGlowPlugin]
      });
    }

    // Populate Insights (Visual List)
    const insightsList = document.getElementById('dashboardInsightsList');
    if (insightsList) {
      insightsList.innerHTML = `
        <div class="insight-item">
          <div class="insight-icon">👥</div>
          <div><span class="insight-num">${d.total_members}</span> Active Members</div>
        </div>
        <div class="insight-item">
          <div class="insight-icon">💰</div>
          <div><span class="insight-num">₹${Number(d.fund_balance).toLocaleString('en-IN')}</span> Fund Balance</div>
        </div>
        <div class="insight-item">
          <div class="insight-icon">🏦</div>
          <div><span class="insight-num">${d.active_loans}</span> Active Loans</div>
        </div>
      `;
    }

    // Fetch System Health
    try {
      const h = await api(`${API}/system/health`);
      const badge = document.getElementById('healthStatusBadge');
      if (badge) {
        let colorClass = 'text-red';
        let icon = '🔴';
        if (h.status === 'Healthy') { colorClass = 'text-green'; icon = '🟢'; }
        else if (h.status === 'Moderate') { colorClass = 'text-yellow'; icon = '🟡'; }
        
        badge.innerHTML = `<span class="${colorClass}">${icon} ${h.status}</span>`;
        document.getElementById('healthFundBalance').textContent = `₹${Number(h.balance).toLocaleString('en-IN')}`;
        document.getElementById('healthActiveLoans').textContent = h.activeLoans;
        document.getElementById('healthPendingSavings').textContent = h.pendingSavings;
      }
    } catch (err) {
      console.warn('Could not load health status', err);
    }

  } catch (e) {
    console.error('Dashboard load error:', e);
    showToast('Failed to load dashboard data. Check API.', 'error');
  }
}

// ===== MEMBERS =====
async function loadMembers() {
  try {
    const rows = await api(`${API}/members`);
    membersCache = rows;
    const tbody = document.querySelector('#memberTable tbody');
    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7"><div class="empty-state"><div class="icon">👥</div><p>No members found</p></div></td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td>${r.member_id}</td>
        <td>${r.name}</td>
        <td>${r.phone || '-'}</td>
        <td>${r.address || '-'}</td>
        <td>${fmtDate(r.join_date)}</td>
        <td>${r.aadhaar_no || '-'}</td>
        <td class="actions">
          <button class="btn btn-sm btn-outline" onclick="viewProfile('${r.member_id}')" title="View Profile">👁️</button>
          <button class="btn btn-sm btn-edit" onclick="editRecord('member', '${r.member_id}')">✏️</button>
          <button class="btn btn-sm btn-danger" onclick="deleteRecord('members', '${r.member_id}')">🗑️</button>
        </td>
      </tr>
    `).join('');
  } catch (e) {}
}

// ===== SAVINGS =====
async function loadSavings() {
  try {
    if (membersCache.length === 0) membersCache = await api(`${API}/members`);
    const q = getDateQuery();
    const rows = await api(`${API}/savings${q}`);
    const tbody = document.querySelector('#savingsTable tbody');
    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7"><div class="empty-state"><div class="icon">💰</div><p>No savings records found</p></div></td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td>${r.savings_id}</td>
        <td>${r.name || r.member_id}</td>
        <td>₹${Number(r.amount).toLocaleString('en-IN')}</td>
        <td>${r.month || '-'}</td>
        <td>${fmtDate(r.date)}</td>
        <td><span class="badge badge-${r.status === 'Paid' ? 'paid' : 'pending'}">${r.status}</span></td>
        <td class="actions">
          <button class="btn btn-sm btn-edit" onclick="editRecord('savings', '${r.savings_id}')">✏️</button>
          <button class="btn btn-sm btn-danger" onclick="deleteRecord('savings', '${r.savings_id}')">🗑️</button>
        </td>
      </tr>
    `).join('');
  } catch (e) {}
}

// ===== LOANS =====
async function loadLoans() {
  try {
    if (membersCache.length === 0) membersCache = await api(`${API}/members`);
    const q = getDateQuery();
    const rows = await api(`${API}/loans${q}`);
    loansCache = rows;
    const tbody = document.querySelector('#loanTable tbody');
    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8"><div class="empty-state"><div class="icon">🏦</div><p>No loan records found</p></div></td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td>${r.loan_id}</td>
        <td>${r.name || r.member_id}</td>
        <td>₹${Number(r.amount).toLocaleString('en-IN')}</td>
        <td>${fmtDate(r.date)}</td>
        <td>${r.purpose || '-'}</td>
        <td>${r.interest}%</td>
        <td><span class="badge badge-${r.status === 'Active' ? 'active' : 'closed'}">${r.status}</span></td>
        <td class="actions">
          <button class="btn btn-sm btn-edit" onclick="editRecord('loan', '${r.loan_id}')">✏️</button>
          <button class="btn btn-sm btn-danger" onclick="deleteRecord('loans', '${r.loan_id}')">🗑️</button>
        </td>
      </tr>
    `).join('');
  } catch (e) {}
}

// ===== REPAYMENTS =====
async function loadRepayments() {
  try {
    if (membersCache.length === 0) membersCache = await api(`${API}/members`);
    if (loansCache.length === 0) { try { loansCache = await api(`${API}/loans`); } catch(e) { loansCache = []; } }
    const q = getDateQuery();
    const rows = await api(`${API}/repayments${q}`);
    const tbody = document.querySelector('#repaymentTable tbody');
    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6"><div class="empty-state"><div class="icon">💸</div><p>No repayment records found</p></div></td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td>${r.repayment_id}</td>
        <td>${r.loan_id}</td>
        <td>${r.name || r.member_id}</td>
        <td>₹${Number(r.amount).toLocaleString('en-IN')}</td>
        <td>${fmtDate(r.date)}</td>
        <td class="actions">
          <button class="btn btn-sm btn-edit" onclick="editRecord('repayment', '${r.repayment_id}')">✏️</button>
          <button class="btn btn-sm btn-danger" onclick="deleteRecord('repayments', '${r.repayment_id}')">🗑️</button>
        </td>
      </tr>
    `).join('');
  } catch (e) {}
}

// ===== MEETINGS =====
async function loadMeetings() {
  try {
    const rows = await api(`${API}/meetings`);
    meetingsCache = rows;
    const tbody = document.querySelector('#meetingTable tbody');
    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6"><div class="empty-state"><div class="icon">📅</div><p>No meeting records found</p></div></td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td>${r.meeting_id}</td>
        <td>${fmtDate(r.meeting_date)}</td>
        <td>${r.location || '-'}</td>
        <td>${r.agenda || '-'}</td>
        <td>₹${Number(r.total_savings || 0).toLocaleString('en-IN')}</td>
        <td class="actions">
          <button class="btn btn-sm btn-edit" onclick="editRecord('meeting', '${r.meeting_id}')">✏️</button>
          <button class="btn btn-sm btn-danger" onclick="deleteRecord('meetings', '${r.meeting_id}')">🗑️</button>
        </td>
      </tr>
    `).join('');
  } catch (e) {}
}

// ===== ATTENDANCE =====
async function loadAttendance() {
  try {
    if (membersCache.length === 0) membersCache = await api(`${API}/members`);
    if (meetingsCache.length === 0) { try { meetingsCache = await api(`${API}/meetings`); } catch(e) { meetingsCache = []; } }
    const rows = await api(`${API}/attendance`);
    const tbody = document.querySelector('#attendanceTable tbody');
    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5"><div class="empty-state"><div class="icon">✅</div><p>No attendance records found</p></div></td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td>${r.attendance_id}</td>
        <td>${r.meeting_date ? fmtDate(r.meeting_date) : r.meeting_id}</td>
        <td>${r.name || r.member_id}</td>
        <td><span class="badge badge-${r.present === 'Yes' ? 'yes' : 'no'}">${r.present}</span></td>
        <td class="actions">
          <button class="btn btn-sm btn-edit" onclick="editRecord('attendance', '${r.attendance_id}')">✏️</button>
          <button class="btn btn-sm btn-danger" onclick="deleteRecord('attendance', '${r.attendance_id}')">🗑️</button>
        </td>
      </tr>
    `).join('');
  } catch (e) {}
}

// ===== GROUP FUND =====
async function loadGroupFund() {
  try {
    const q = getDateQuery();
    const rows = await api(`${API}/group-fund${q}`);
    const tbody = document.querySelector('#groupfundTable tbody');
    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7"><div class="empty-state"><div class="icon">🏧</div><p>No fund transactions found</p></div></td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td>${r.fund_id}</td>
        <td>${fmtDate(r.transaction_date)}</td>
        <td><span class="badge badge-${r.transaction_type === 'Credit' ? 'credit' : 'debit'}">${r.transaction_type}</span></td>
        <td>₹${Number(r.amount).toLocaleString('en-IN')}</td>
        <td>${r.description || '-'}</td>
        <td>₹${Number(r.balance_after).toLocaleString('en-IN')}</td>
        <td class="actions">
          <button class="btn btn-sm btn-edit" onclick="editRecord('groupfund', '${r.fund_id}')">✏️</button>
          <button class="btn btn-sm btn-danger" onclick="deleteRecord('group-fund', '${r.fund_id}')">🗑️</button>
        </td>
      </tr>
    `).join('');
  } catch (e) {}
}

// ===== REPORTS =====
// Attached to window to avoid scope loss across tab switches
window.savingsChart = null;
window.loanPieChart = null;

function switchReportTab(tabName) {
  document.querySelectorAll('.report-tab-content').forEach(el => el.style.display = 'none');
  document.getElementById('rtab-' + tabName).style.display = 'block';
  
  document.querySelectorAll('.reports-tabs .btn').forEach(btn => btn.classList.remove('active'));
  document.getElementById('btn-rtab-' + tabName).classList.add('active');
}

async function loadReports() {
  const tableIds = ['reportMemberSavingsTable', 'reportLoanRemainingTable', 'reportAttendanceTable', 'reportTopBorrowersTable'];
  tableIds.forEach(id => {
    const tbody = document.querySelector(`#${id} tbody`);
    if(tbody) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; padding: 20px;">Fetching...</td></tr>';
    }
  });

  try {
    const [memberSavings, loanRemaining, attendance, monthlySavings, topBorrowers] = await Promise.all([
      api(`${API}/reports/member-savings`),
      api(`${API}/reports/loan-remaining`),
      api(`${API}/reports/attendance`),
      api(`${API}/reports/monthly-savings`),
      api(`${API}/reports/top-borrowers`)
    ]);

    // Summary Cards Logic
    const totalSavings = memberSavings.reduce((acc, curr) => acc + Number(curr.total_savings || 0), 0);
    const totalLoanGiven = loanRemaining.reduce((acc, curr) => acc + Number(curr.total_loan || 0), 0);
    const totalRemaining = loanRemaining.reduce((acc, curr) => acc + Number(curr.remaining_amount || 0), 0);
    const avgAtt = attendance.length ? attendance.reduce((acc, curr) => acc + Number(curr.attendance_percentage || 0), 0) / attendance.length : 0;
    
    document.getElementById('report-total-savings').textContent = `₹${totalSavings.toLocaleString('en-IN')}`;
    document.getElementById('report-total-loan').textContent = `₹${totalLoanGiven.toLocaleString('en-IN')}`;
    document.getElementById('report-remaining-loan').textContent = `₹${totalRemaining.toLocaleString('en-IN')}`;
    document.getElementById('report-avg-attendance').textContent = `${avgAtt.toFixed(1)}%`;

    // Insights Generation (written to panel if element exists)
    const reportsInsightsEl = document.getElementById('reports-insights');
    if (reportsInsightsEl) {
      let insightsHtml = '';
      if (topBorrowers.length > 0) {
         insightsHtml += `<p>Top borrower: <b class="text-blue">${topBorrowers[0].name}</b> — ₹${Number(topBorrowers[0].total_borrowed).toLocaleString('en-IN')} active.</p>`;
      }
      if (monthlySavings.length > 0) {
        const topMonth = [...monthlySavings].sort((a,b) => b.total_savings - a.total_savings)[0];
        insightsHtml += `<p>Peak month: <b class="text-green">${topMonth.month || 'N/A'}</b> — ₹${Number(topMonth.total_savings).toLocaleString('en-IN')}.</p>`;
      }
      insightsHtml += `<p>Avg attendance: <b class="text-yellow">${avgAtt.toFixed(1)}%</b>.</p>`;
      reportsInsightsEl.innerHTML = insightsHtml;
    }

    // Member Savings
    const msTbody = document.querySelector('#reportMemberSavingsTable tbody');
    if (memberSavings.length === 0) msTbody.innerHTML = '<tr><td colspan="3"><div class="empty-state">No data</div></td></tr>';
    else msTbody.innerHTML = memberSavings.map(r => `
        <tr>
          <td>${r.member_id}</td>
          <td>${r.name}</td>
          <td><b>₹${Number(r.total_savings || 0).toLocaleString('en-IN')}</b></td>
        </tr>
      `).join('');

    // Loan Remaining
    const lrTbody = document.querySelector('#reportLoanRemainingTable tbody');
    if (loanRemaining.length === 0) lrTbody.innerHTML = '<tr><td colspan="4"><div class="empty-state">No data</div></td></tr>';
    else lrTbody.innerHTML = loanRemaining.map(r => {
      const remaining = Number(r.remaining_amount || 0);
      const total = Number(r.total_loan || 0);
      let colorClass = 'text-green';
      if (remaining > (total * 0.5)) colorClass = 'text-red';
      else if (remaining > 0) colorClass = 'text-yellow';
      return `
        <tr>
          <td>${r.loan_id}</td>
          <td>${r.name || '-'}</td>
          <td>₹${total.toLocaleString('en-IN')}</td>
          <td class="${colorClass}">₹${remaining.toLocaleString('en-IN')}</td>
        </tr>
      `;
    }).join('');

    // Attendance
    const attTbody = document.querySelector('#reportAttendanceTable tbody');
    if (attendance.length === 0) attTbody.innerHTML = '<tr><td colspan="3"><div class="empty-state">No data</div></td></tr>';
    else attTbody.innerHTML = attendance.map(r => {
      const pct = Number(r.attendance_percentage || 0);
      let colorClass = 'text-green';
      if(pct < 50) colorClass = 'text-red';
      else if(pct <= 80) colorClass = 'text-yellow';
      return `
        <tr>
          <td>${r.member_id}</td>
          <td>${r.name}</td>
          <td class="${colorClass}">${pct.toFixed(2)}%</td>
        </tr>
      `;
    }).join('');

    // Top Borrowers
    const tbTbody = document.querySelector('#reportTopBorrowersTable tbody');
    if (topBorrowers.length === 0) tbTbody.innerHTML = '<tr><td colspan="3"><div class="empty-state">No data</div></td></tr>';
    else tbTbody.innerHTML = topBorrowers.map(r => `
        <tr>
          <td>${r.member_id}</td>
          <td>${r.name}</td>
          <td><b>₹${Number(r.total_borrowed || 0).toLocaleString('en-IN')}</b></td>
        </tr>
      `).join('');

    // ---- Monthly Savings Line Chart (Premium Neon) ----
    const chartCanvas = document.getElementById('monthlySavingsChart');
    if (chartCanvas) {
      const ctx = chartCanvas.getContext('2d');
      if (window.savingsChart) window.savingsChart.destroy();

      const labels = monthlySavings.length ? monthlySavings.map(m => m.month || '?')          : ['No Data'];
      const vals   = monthlySavings.length ? monthlySavings.map(m => Number(m.total_savings)) : [0];

      window.savingsChart = new Chart(ctx, {
        type: 'line',
        data: { labels, datasets: [ buildLineDataset(ctx, 'Total Savings (₹)', vals, '#00FFC6', 310) ] },
        options: premiumLineOptions(),
        plugins: [neonGlowPlugin]
      });
    }

    // ---- Loan Doughnut (Premium Neon Palette) ----
    const pieCanvas = document.getElementById('loanDistributionChart');
    if (pieCanvas) {
      const ctx2 = pieCanvas.getContext('2d');
      if (window.loanPieChart) window.loanPieChart.destroy();

      const pLabels = topBorrowers.length ? topBorrowers.slice(0,6).map(m => m.name)          : ['No Data'];
      const pData   = topBorrowers.length ? topBorrowers.slice(0,6).map(m => m.total_borrowed) : [100];
      const palette = ['#00FFC6', '#7C5CFF', '#3B82F6', '#22C55E', '#F59E0B', '#EF4444'];

      window.loanPieChart = new Chart(ctx2, {
        type: 'doughnut',
        data: {
          labels: pLabels,
          datasets: [{
            data: pData,
            backgroundColor: palette,
            borderColor: '#0B0F1A',
            borderWidth: 3,
            hoverBorderColor: '#1F2937',
            hoverBorderWidth: 2,
            hoverOffset: 8
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          animation: { duration: 600, easing: 'easeInOutQuart' },
          plugins: {
            legend: {
              position: 'right',
              labels: {
                color: '#9CA3AF', font: { size: 12, family: "'Inter', sans-serif" },
                padding: 16, usePointStyle: true, pointStyleWidth: 10
              }
            },
            tooltip: {
              backgroundColor: '#1F2937',
              titleColor: '#E5E7EB', bodyColor: '#9CA3AF',
              borderColor: 'rgba(255,255,255,0.05)', borderWidth: 1,
              padding: 12, cornerRadius: 8, displayColors: true,
              callbacks: { label: c => ` ₹${Number(c.parsed).toLocaleString('en-IN')}` }
            }
          },
          cutout: '75%'
        }
      });
    }

  } catch (err) {
    console.error('Reports load error:', err);
    showToast('Failed to load report data. Check API connection.', 'error');
    tableIds.forEach(id => {
      const tbody = document.querySelector(`#${id} tbody`);
      if(tbody) tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:20px; color:#ff0055;">⚠ Failed to load data</td></tr>';
    });
  }
}

// ===== MODAL / FORM SYSTEM =====
function memberOptions() {
  return membersCache.map(m => `<option value="${m.member_id}">${m.name} (ID: ${m.member_id})</option>`).join('');
}
function meetingOptions() {
  return meetingsCache.map(m => `<option value="${m.meeting_id}">Meeting #${m.meeting_id} - ${fmtDate(m.meeting_date)}</option>`).join('');
}
function loanOptions() {
  return loansCache.map(l => `<option value="${l.loan_id}">Loan #${l.loan_id} - ₹${l.amount}</option>`).join('');
}

const formTemplates = {
  member: () => `
    <div class="form-row">
      <div class="form-group"><label>Name *</label><input id="f_name" required /></div>
      <div class="form-group"><label>Phone</label><input id="f_phone" /></div>
    </div>
    <div class="form-group"><label>Address</label><input id="f_address" /></div>
    <div class="form-row">
      <div class="form-group"><label>Join Date</label><input type="date" id="f_join_date" /></div>
      <div class="form-group"><label>Aadhaar No</label><input id="f_aadhaar_no" /></div>
    </div>`,

  savings: () => `
    <div class="form-row">
      <div class="form-group"><label>Member *</label><select id="f_member_id">${memberOptions()}</select></div>
      <div class="form-group"><label>Amount *</label><input type="number" id="f_amount" required /></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Month</label><input id="f_month" placeholder="e.g. January 2025" /></div>
      <div class="form-group"><label>Date</label><input type="date" id="f_date" /></div>
    </div>
    <div class="form-group"><label>Status</label>
      <select id="f_status"><option value="Paid">Paid</option><option value="Pending">Pending</option></select>
    </div>`,

  loan: () => `
    <div class="form-row">
      <div class="form-group"><label>Member *</label><select id="f_member_id">${memberOptions()}</select></div>
      <div class="form-group"><label>Amount *</label><input type="number" id="f_amount" required /></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Date</label><input type="date" id="f_date" /></div>
      <div class="form-group"><label>Interest (%)</label><input type="number" step="0.1" id="f_interest" /></div>
    </div>
    <div class="form-group"><label>Purpose</label><input id="f_purpose" /></div>
    <div class="form-group"><label>Status</label>
      <select id="f_status"><option value="Active">Active</option><option value="Closed">Closed</option></select>
    </div>`,

  repayment: () => `
    <div class="form-row">
      <div class="form-group"><label>Loan *</label><select id="f_loan_id">${loanOptions()}</select></div>
      <div class="form-group"><label>Member *</label><select id="f_member_id">${memberOptions()}</select></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Amount *</label><input type="number" id="f_amount" required /></div>
      <div class="form-group"><label>Date</label><input type="date" id="f_date" /></div>
    </div>`,

  meeting: () => `
    <div class="form-row">
      <div class="form-group"><label>Meeting Date *</label><input type="date" id="f_meeting_date" required /></div>
      <div class="form-group"><label>Total Savings</label><input type="number" id="f_total_savings" /></div>
    </div>
    <div class="form-group"><label>Location</label><input id="f_location" /></div>
    <div class="form-group"><label>Agenda</label><textarea id="f_agenda" rows="3" style="resize:vertical"></textarea></div>`,

  attendance: () => `
    <div class="form-group"><label>Meeting *</label><select id="f_meeting_id">${meetingOptions()}</select></div>
    <div class="form-group"><label>Member *</label><select id="f_member_id">${memberOptions()}</select></div>
    <div class="form-group"><label>Present *</label>
      <select id="f_present"><option value="Yes">Yes</option><option value="No">No</option></select>
    </div>`,

  groupfund: () => `
    <div class="form-row">
      <div class="form-group"><label>Date *</label><input type="date" id="f_transaction_date" required /></div>
      <div class="form-group"><label>Type *</label>
        <select id="f_transaction_type"><option value="Credit">Credit</option><option value="Debit">Debit</option></select>
      </div>
    </div>
    <div class="form-group"><label>Amount *</label><input type="number" id="f_amount" required /></div>
    <div class="form-group"><label>Description</label><input id="f_description" /></div>`
};

async function openModal(type, id = null) {
  editingType = type;
  editingId = id;
  isEdit = id !== null;

  // Pre-load dropdown data
  if (['savings', 'loan', 'repayment', 'attendance'].includes(type) && membersCache.length === 0) {
    try { membersCache = await api(`${API}/members`); } catch(e) {}
  }
  if (['attendance'].includes(type) && meetingsCache.length === 0) {
    try { meetingsCache = await api(`${API}/meetings`); } catch(e) {}
  }
  if (['repayment'].includes(type) && loansCache.length === 0) {
    try { loansCache = await api(`${API}/loans`); } catch(e) {}
  }

  const titles = {
    member: 'Member', savings: 'Savings', loan: 'Loan', repayment: 'Repayment',
    meeting: 'Meeting', attendance: 'Attendance', groupfund: 'Fund Transaction'
  };

  document.getElementById('modalTitle').textContent = (id ? 'Edit ' : 'Add ') + titles[type];
  document.getElementById('modalForm').innerHTML = formTemplates[type]();
  document.getElementById('modalOverlay').classList.add('show');

  // If editing, fill form
  if (id) {
    await fillEditForm(type, id);
  }
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('show');
  editingId = null;
  editingType = null;
  isEdit = false;
}

// Close modal on overlay click
document.getElementById('modalOverlay').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeModal();
});

function val(id) {
  const el = document.getElementById(id);
  return el ? el.value : '';
}

function dateVal(id) {
  const v = val(id);
  return v || null;
}

// ===== Get form data by type =====
function getFormData(type) {
  switch (type) {
    case 'member':
      return { name: val('f_name'), phone: val('f_phone'), address: val('f_address'), join_date: dateVal('f_join_date'), aadhaar_no: val('f_aadhaar_no') };
    case 'savings':
      return { member_id: val('f_member_id'), amount: val('f_amount'), month: val('f_month'), date: dateVal('f_date'), status: val('f_status') };
    case 'loan':
      return { member_id: val('f_member_id'), amount: val('f_amount'), date: dateVal('f_date'), purpose: val('f_purpose'), interest: val('f_interest'), status: val('f_status') };
    case 'repayment':
      return { loan_id: val('f_loan_id'), member_id: val('f_member_id'), amount: val('f_amount'), date: dateVal('f_date') };
    case 'meeting':
      return { meeting_date: dateVal('f_meeting_date'), location: val('f_location'), agenda: val('f_agenda'), total_savings: val('f_total_savings') };
    case 'attendance':
      return { meeting_id: val('f_meeting_id'), member_id: val('f_member_id'), present: val('f_present') };
    case 'groupfund':
      return { transaction_date: dateVal('f_transaction_date'), transaction_type: val('f_transaction_type'), amount: val('f_amount'), description: val('f_description') };
  }
}

// API endpoint mapping
function apiPath(type) {
  const map = {
    member: 'members', savings: 'savings', loan: 'loans',
    repayment: 'repayments', meeting: 'meetings',
    attendance: 'attendance', groupfund: 'group-fund'
  };
  return map[type];
}

// Primary key mapping
function pkField(type) {
  const map = {
    member: 'member_id', savings: 'savings_id', loan: 'loan_id',
    repayment: 'repayment_id', meeting: 'meeting_id',
    attendance: 'attendance_id', groupfund: 'fund_id'
  };
  return map[type];
}

// ===== Submit Form =====
async function submitForm() {
  const data = getFormData(editingType);
  const path = apiPath(editingType);

  let url = `${API}/${path}`;
  if (isEdit) {
    url += `/${editingId}`;
  }

  try {
    const response = await fetch(url, {
      method: isEdit ? "PUT" : "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(data)
    });

    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Operation failed');

    showToast(isEdit ? 'Record updated successfully' : 'Record added successfully');
    closeModal();
    loadPageData(currentPage);
  } catch (e) {
    showToast(e.message, 'error');
  }
}

// ===== Edit Record =====
async function editRecord(type, id) {
  await openModal(type, id);
}

async function fillEditForm(type, id) {
  const path = apiPath(type);
  try {
    const r = await api(`${API}/${path}/${id}`);
    switch (type) {
      case 'member':
        document.getElementById('f_name').value = r.name || '';
        document.getElementById('f_phone').value = r.phone || '';
        document.getElementById('f_address').value = r.address || '';
        document.getElementById('f_join_date').value = r.join_date ? r.join_date.split('T')[0] : '';
        document.getElementById('f_aadhaar_no').value = r.aadhaar_no || '';
        break;
      case 'savings':
        document.getElementById('f_member_id').value = r.member_id;
        document.getElementById('f_amount').value = r.amount;
        document.getElementById('f_month').value = r.month || '';
        document.getElementById('f_date').value = r.date ? r.date.split('T')[0] : '';
        document.getElementById('f_status').value = r.status || 'Paid';
        break;
      case 'loan':
        document.getElementById('f_member_id').value = r.member_id;
        document.getElementById('f_amount').value = r.amount;
        document.getElementById('f_date').value = r.date ? r.date.split('T')[0] : '';
        document.getElementById('f_purpose').value = r.purpose || '';
        document.getElementById('f_interest').value = r.interest || '';
        document.getElementById('f_status').value = r.status || 'Active';
        break;
      case 'repayment':
        document.getElementById('f_loan_id').value = r.loan_id;
        document.getElementById('f_member_id').value = r.member_id;
        document.getElementById('f_amount').value = r.amount;
        document.getElementById('f_date').value = r.date ? r.date.split('T')[0] : '';
        break;
      case 'meeting':
        document.getElementById('f_meeting_date').value = r.meeting_date ? r.meeting_date.split('T')[0] : '';
        document.getElementById('f_location').value = r.location || '';
        document.getElementById('f_agenda').value = r.agenda || '';
        document.getElementById('f_total_savings').value = r.total_savings || '';
        break;
      case 'attendance':
        document.getElementById('f_meeting_id').value = r.meeting_id;
        document.getElementById('f_member_id').value = r.member_id;
        document.getElementById('f_present').value = r.present;
        break;
      case 'groupfund':
        document.getElementById('f_transaction_date').value = r.transaction_date ? r.transaction_date.split('T')[0] : '';
        document.getElementById('f_transaction_type').value = r.transaction_type;
        document.getElementById('f_amount').value = r.amount;
        document.getElementById('f_description').value = r.description || '';
        break;
    }
  } catch (e) {}
}

// ===== Delete Record =====
async function deleteRecord(path, id) {
  if (!confirm('Are you sure you want to delete this record?\nThis action cannot be undone.')) return;
  try {
    const res = await fetch(`${API}/${path}/${id}`, { method: 'DELETE' });
    const result = await res.json();
    if (!res.ok) {
      // Show the exact backend error (e.g. "Cannot delete — active loans exist")
      showToast(result.error || 'Delete failed.', 'error');
      return;
    }
    showToast(result.message || 'Record deleted successfully');
    loadPageData(currentPage);
  } catch (e) {
    console.error('[deleteRecord]', e);
    showToast('Network error — could not complete delete.', 'error');
  }
}

// ===== DATE FILTER =====
function toggleFilterPanel() {
  const panel = document.getElementById('filterPanel');
  if (panel.style.display === 'none' || panel.style.display === '') {
    panel.style.display = 'flex';
  } else {
    panel.style.display = 'none';
  }
}

// Close panel if clicked outside
document.addEventListener('click', function(event) {
  const container = document.querySelector('.date-filter-container');
  if (container && !container.contains(event.target)) {
    const panel = document.getElementById('filterPanel');
    if(panel) panel.style.display = 'none';
  }
});

function getDateQuery() {
  const start = val('globalStartDate');
  const end = val('globalEndDate');
  let q = [];
  if (start) q.push(`start=${start}`);
  if (end) q.push(`end=${end}`);
  if (q.length > 0) return `?${q.join('&')}`;
  return '';
}

function applyDateFilter() {
  document.getElementById('filterPanel').style.display = 'none';
  loadPageData(currentPage);
}

function clearDateFilter() {
  document.getElementById('globalStartDate').value = '';
  document.getElementById('globalEndDate').value = '';
  document.getElementById('filterPanel').style.display = 'none';
  loadPageData(currentPage);
}

// ===== EXPORT TO CSV =====
function exportTableToCSV(tableId, filename) {
  const table = document.getElementById(tableId);
  if (!table) return;

  // BOM for UTF-8 Excel support
  let csvContent = "\uFEFF";
  const rows = table.querySelectorAll('tr');

  for (let i = 0; i < rows.length; i++) {
    // Skip empty states natively since we target structured rendering
    if(rows[i].querySelector('.empty-state')) continue;

    const cols = rows[i].querySelectorAll('td, th');
    const rowData = [];

    // Filter hidden columns natively via DOM
    for (let j = 0; j < cols.length; j++) {
      if(cols[j].style.display !== 'none' && !cols[j].classList.contains('actions')) {
         // Clean inner text properly avoiding commas
         let text = cols[j].innerText.replace(/(\r\n|\n|\r)/gm, " ").replace(/"/g, '""');
         text = text.replace(/₹/g, 'Rs. ');
         rowData.push(`"${text}"`);
      }
    }
    if(rowData.length > 0) {
      csvContent += rowData.join(",") + "\r\n";
    }
  }

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  link.setAttribute("download", `${filename}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// ===== VIEW PROFILE =====
async function viewProfile(memberId) {
  try {
    const p = await api(`${API}/members/${memberId}/profile`);
    
    // Switch Views Programmatically
    document.querySelectorAll('.section-page').forEach(page => page.classList.remove('active'));
    document.getElementById('page-profile').classList.add('active');
    
    document.getElementById('pageTitle').textContent = `${p.name} - Profile`;
    document.getElementById('breadcrumb').textContent = `Home / Members / ${p.member_id}`;
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    // Populate Top Cards
    document.getElementById('prof-savings').textContent = `₹${Number(p.total_savings).toLocaleString('en-IN')}`;
    document.getElementById('prof-total-loan').textContent = `₹${Number(p.total_loans).toLocaleString('en-IN')}`;
    document.getElementById('prof-rem-loan').textContent = `₹${Number(p.remaining_loan).toLocaleString('en-IN')}`;
    
    const attPct = Number(p.attendance_percentage || 0);
    const aEl = document.getElementById('prof-attendance');
    aEl.textContent = `${attPct.toFixed(1)}%`;
    aEl.className = 'stat-value text-green';
    if(attPct < 50) aEl.className = 'stat-value text-red';
    else if(attPct <= 80) aEl.className = 'stat-value text-yellow';

    // Populate Savings Array
    const sBody = document.querySelector('#profSavingsTable tbody');
    if(!p.savings || p.savings.length === 0) sBody.innerHTML = `<tr><td colspan="3"><div class="empty-state">No savings history</div></td></tr>`;
    else sBody.innerHTML = p.savings.map(s => `<tr><td>${s.savings_id}</td><td>₹${Number(s.amount).toLocaleString('en-IN')}</td><td><span class="badge badge-${s.status === 'Paid' ? 'paid' : 'pending'}">${s.status}</span></td></tr>`).join('');

    // Populate Repayments Array
    const rBody = document.querySelector('#profRepayTable tbody');
    if(!p.repayments || p.repayments.length === 0) rBody.innerHTML = `<tr><td colspan="3"><div class="empty-state">No repayment history</div></td></tr>`;
    else rBody.innerHTML = p.repayments.map(r => `<tr><td>${r.repayment_id}</td><td>₹${Number(r.amount).toLocaleString('en-IN')}</td><td>${fmtDate(r.date)}</td></tr>`).join('');
    
  } catch(e) {
     showToast("Failed to fetch profile", "error");
  }
}

// ===== Initial Load =====
loadDashboard();

// ===== FINANCIAL SIMULATOR =====
async function runSimulator() {
  const originalBtnText = "Calculate";
  const btn = document.querySelector('button[onclick="runSimulator()"]');
  if (btn) btn.textContent = "Loading...";

  const amount = parseFloat(document.getElementById('simAmount').value);
  const rate = parseFloat(document.getElementById('simRate').value);
  const months = parseInt(document.getElementById('simMonths').value);

  if (!amount || !rate || !months) {
    showToast('Please fill all simulator fields', 'error');
    if (btn) btn.textContent = originalBtnText;
    return;
  }

  try {
    const res = await api(`${API}/simulator`, {
      method: 'POST',
      body: JSON.stringify({ amount, rate, months })
    });

    const resDiv = document.getElementById('simResults');
    let fundColor = res.impact === 'Safe' ? 'text-green' : 'text-red';
    
    resDiv.innerHTML = `
      <div class="insight-item">
        <div class="insight-icon">💳</div>
        <div><span class="insight-num">₹${Number(res.emi).toLocaleString('en-IN')}</span> / month EMI</div>
      </div>
      <div class="insight-item">
        <div class="insight-icon">📈</div>
        <div><span class="insight-num">₹${Number(res.total).toLocaleString('en-IN')}</span> Total Amount</div>
      </div>
      <div class="insight-item">
        <div class="insight-icon">🏦</div>
        <div><span class="insight-num ${fundColor}">${res.impact}</span> Fund Impact</div>
      </div>
    `;
    resDiv.style.display = 'block';
  } catch (err) {
    console.error("Simulator API Error:", err);
    showToast('Failed to load data', 'error');
    const resDiv = document.getElementById('simResults');
    resDiv.innerHTML = '<div style="color:var(--red);">Failed to load data</div>';
    resDiv.style.display = 'block';
  } finally {
    if (btn) btn.textContent = originalBtnText;
  }
}
