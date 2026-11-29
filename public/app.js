/**
 * AutoSure Vehicle Insurance Management Platform - Client Application
 */

// Application State
const state = {
  user: null,
  token: null,
  policies: [],
  filteredPolicies: [],
  activeBucket: 'ALL',
  companyFilter: 'ALL',
  searchTerm: '',
  dateRange: { start: '', end: '' },
  parsedUploads: []
};

// -----------------------------------------------------------------------------
// INITIALIZATION
// -----------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initAuth();
  initEventListeners();
});

function initTheme() {
  const savedTheme = localStorage.getItem('theme') || 'dark';
  applyTheme(savedTheme);
}

function applyTheme(theme) {
  const html = document.documentElement;
  const sunIcon = document.getElementById('sunIcon');
  const moonIcon = document.getElementById('moonIcon');

  if (theme === 'dark') {
    html.classList.add('dark');
    sunIcon.classList.remove('hidden');
    moonIcon.classList.add('hidden');
  } else {
    html.classList.remove('dark');
    sunIcon.classList.add('hidden');
    moonIcon.classList.remove('hidden');
  }
  localStorage.setItem('theme', theme);
  if (window.lucide) lucide.createIcons();
}

function initAuth() {
  const token = localStorage.getItem('autosure_token');
  const savedUser = localStorage.getItem('autosure_user');

  if (token && savedUser) {
    state.token = token;
    state.user = JSON.parse(savedUser);
    showApp();
  } else {
    showLogin();
  }
}

function showLogin() {
  document.getElementById('loginSection').classList.remove('hidden');
  document.getElementById('appSection').classList.add('hidden');
  if (window.lucide) lucide.createIcons();
}

function showApp() {
  document.getElementById('loginSection').classList.add('hidden');
  document.getElementById('appSection').classList.remove('hidden');

  if (state.user) {
    document.getElementById('userFullName').textContent = state.user.name || 'User';
    document.getElementById('userRoleBadge').textContent = state.user.role || 'Agent';
  }

  loadPolicies();
  if (window.lucide) lucide.createIcons();
}

// -----------------------------------------------------------------------------
// EVENT LISTENERS
// -----------------------------------------------------------------------------
function initEventListeners() {
  // Theme Toggle
  document.getElementById('themeToggleBtn').addEventListener('click', () => {
    const isDark = document.documentElement.classList.contains('dark');
    applyTheme(isDark ? 'light' : 'dark');
  });

  // Login Form
  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value.trim();
    const alertDiv = document.getElementById('loginAlert');
    alertDiv.classList.add('hidden');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();

      if (data.success) {
        state.token = data.token;
        state.user = data.user;
        localStorage.setItem('autosure_token', data.token);
        localStorage.setItem('autosure_user', JSON.stringify(data.user));
        showApp();
      } else {
        alertDiv.textContent = data.message || 'Invalid credentials';
        alertDiv.classList.remove('hidden');
      }
    } catch (err) {
      alertDiv.textContent = 'Network error connecting to backend.';
      alertDiv.classList.remove('hidden');
    }
  });

  // Logout
  document.getElementById('logoutBtn').addEventListener('click', () => {
    localStorage.removeItem('autosure_token');
    localStorage.removeItem('autosure_user');
    state.token = null;
    state.user = null;
    showLogin();
  });

  // Sync Sheet Button
  document.getElementById('syncSheetBtn').addEventListener('click', () => {
    loadPolicies(true);
  });

  // Global Search
  document.getElementById('globalSearchInput').addEventListener('input', (e) => {
    state.searchTerm = e.target.value.toLowerCase().trim();
    applyFilters();
  });

  // Actionable Buckets
  document.querySelectorAll('.bucket-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.bucket-btn').forEach(b => {
        b.classList.remove('bg-brand-600', 'text-white');
        b.classList.add('bg-slate-50', 'dark:bg-slate-800', 'text-slate-700', 'dark:text-slate-300');
      });
      btn.classList.add('bg-brand-600', 'text-white');
      btn.classList.remove('bg-slate-50', 'dark:bg-slate-800', 'text-slate-700', 'dark:text-slate-300');

      state.activeBucket = btn.dataset.bucket;
      applyFilters();
    });
  });

  // Date Range Filter
  document.getElementById('applyDateRangeBtn').addEventListener('click', () => {
    const start = document.getElementById('filterStartDate').value;
    const end = document.getElementById('filterEndDate').value;
    state.dateRange = { start, end };
    applyFilters();
  });

  document.getElementById('clearDateRangeBtn').addEventListener('click', () => {
    document.getElementById('filterStartDate').value = '';
    document.getElementById('filterEndDate').value = '';
    state.dateRange = { start: '', end: '' };
    applyFilters();
  });

  // Company Filter
  document.getElementById('companyFilterSelect').addEventListener('change', (e) => {
    state.companyFilter = e.target.value;
    applyFilters();
  });

  // Export CSV
  document.getElementById('exportCsvBtn').addEventListener('click', exportFilteredCSV);

  // Edit Modal Cancel & Close
  document.getElementById('closeEditModalBtn').addEventListener('click', closeEditModal);
  document.getElementById('cancelEditBtn').addEventListener('click', closeEditModal);

  // Edit Modal Submit
  document.getElementById('editPolicyForm').addEventListener('submit', handleSaveEdit);

  // Upload Modal Open / Close
  const uploadModal = document.getElementById('uploadModal');
  document.getElementById('openUploadBtn').addEventListener('click', () => {
    uploadModal.classList.remove('hidden');
    state.parsedUploads = [];
    document.getElementById('parsedResultsContainer').classList.add('hidden');
    document.getElementById('uploadModalFooter').classList.add('hidden');
    if (window.lucide) lucide.createIcons();
  });

  document.getElementById('closeUploadModalBtn').addEventListener('click', () => {
    uploadModal.classList.add('hidden');
  });

  // Drag and drop PDF upload
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('pdfFileInput');

  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('border-brand-500', 'bg-brand-50/20');
  });
  dropzone.addEventListener('dragleave', () => {
    dropzone.classList.remove('border-brand-500', 'bg-brand-50/20');
  });
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('border-brand-500', 'bg-brand-50/20');
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesUpload(e.dataTransfer.files);
    }
  });

  fileInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFilesUpload(e.target.files);
    }
  });

  // Commit All Uploaded
  document.getElementById('commitAllBtn').addEventListener('click', commitAllParsedPolicies);

  // Pill Tabs
  document.getElementById('tabDashboard').addEventListener('click', () => {
    switchTab('dashboard');
  });
  document.getElementById('tabPolicies').addEventListener('click', () => {
    switchTab('policies');
  });
  document.getElementById('tabRenewals').addEventListener('click', () => {
    switchTab('renewals');
  });
}

function switchTab(tab) {
  const tabs = ['tabDashboard', 'tabPolicies', 'tabRenewals'];
  tabs.forEach(t => {
    const el = document.getElementById(t);
    el.classList.remove('bg-white', 'dark:bg-slate-700', 'text-slate-900', 'dark:text-white', 'shadow-sm');
    el.classList.add('text-slate-600', 'dark:text-slate-400');
  });

  if (tab === 'dashboard') {
    document.getElementById('tabDashboard').classList.add('bg-white', 'dark:bg-slate-700', 'text-slate-900', 'dark:text-white', 'shadow-sm');
    state.activeBucket = 'ALL';
  } else if (tab === 'policies') {
    document.getElementById('tabPolicies').classList.add('bg-white', 'dark:bg-slate-700', 'text-slate-900', 'dark:text-white', 'shadow-sm');
    state.activeBucket = 'ALL';
  } else if (tab === 'renewals') {
    document.getElementById('tabRenewals').classList.add('bg-white', 'dark:bg-slate-700', 'text-slate-900', 'dark:text-white', 'shadow-sm');
    // Pre-select 30D for renewal tab
    state.activeBucket = '30D';
    document.querySelectorAll('.bucket-btn').forEach(b => {
      if (b.dataset.bucket === '30D') {
        b.classList.add('bg-brand-600', 'text-white');
        b.classList.remove('bg-slate-50', 'dark:bg-slate-800');
      } else {
        b.classList.remove('bg-brand-600', 'text-white');
        b.classList.add('bg-slate-50', 'dark:bg-slate-800');
      }
    });
  }
  applyFilters();
}

// -----------------------------------------------------------------------------
// LOAD POLICIES & COMPUTE METRICS
// -----------------------------------------------------------------------------
async function loadPolicies(forceSync = false) {
  const syncIcon = document.getElementById('syncIcon');
  if (syncIcon) syncIcon.classList.add('animate-spin');

  try {
    const res = await fetch('/api/policies');
    const data = await res.json();

    if (data.success && data.policies) {
      state.policies = data.policies;
      computeMetrics();
      applyFilters();
      if (forceSync) showToast('Synchronized with Google Sheet');
    }
  } catch (err) {
    showToast('Failed to load policies: ' + err.message, true);
  } finally {
    if (syncIcon) syncIcon.classList.remove('animate-spin');
  }
}

function computeMetrics() {
  const today = new Date();
  let total = state.policies.length;
  let expired = 0;
  let due7 = 0;
  let due15 = 0;
  let due30 = 0;
  let due60 = 0;
  let totalGross = 0;

  state.policies.forEach(p => {
    const prem = parseFloat(p.Premium) || 0;
    totalGross += prem;

    if (p.Policy_End_Date) {
      const end = new Date(p.Policy_End_Date);
      if (!isNaN(end.getTime())) {
        const diffDays = Math.ceil((end - today) / (1000 * 60 * 60 * 24));
        if (diffDays < 0) expired++;
        else {
          if (diffDays <= 7) due7++;
          if (diffDays <= 15) due15++;
          if (diffDays <= 30) due30++;
          if (diffDays <= 60) due60++;
        }
      }
    }
  });

  document.getElementById('statTotal').textContent = total;
  document.getElementById('statDue7').textContent = due7;
  document.getElementById('statDue30').textContent = due30;
  document.getElementById('statExpired').textContent = expired;
  document.getElementById('statGrossPrem').textContent = '₹ ' + totalGross.toLocaleString('en-IN');

  const urgentBadge = document.getElementById('urgentBadge');
  if (due7 > 0) {
    urgentBadge.textContent = due7;
    urgentBadge.classList.remove('hidden');
  } else {
    urgentBadge.classList.add('hidden');
  }
}

// -----------------------------------------------------------------------------
// FILTERING LOGIC (BUCKETS + DATE RANGE + COMPANY + SEARCH)
// -----------------------------------------------------------------------------
function applyFilters() {
  const today = new Date();

  state.filteredPolicies = state.policies.filter(p => {
    // 1. Text Search Filter
    if (state.searchTerm) {
      const q = state.searchTerm;
      const match =
        (p.Vehicle_Number && p.Vehicle_Number.toLowerCase().includes(q)) ||
        (p.Policy_Number && p.Policy_Number.toLowerCase().includes(q)) ||
        (p.Customer_Name && p.Customer_Name.toLowerCase().includes(q)) ||
        (p.Mobile_Number && p.Mobile_Number.toLowerCase().includes(q)) ||
        (p.Vehicle && p.Vehicle.toLowerCase().includes(q)) ||
        (p.Chassis_Number && p.Chassis_Number.toLowerCase().includes(q)) ||
        (p.HP_Bank && p.HP_Bank.toLowerCase().includes(q)) ||
        (p.Insurance_Company && p.Insurance_Company.toLowerCase().includes(q));
      if (!match) return false;
    }

    // 2. Company Filter
    if (state.companyFilter !== 'ALL') {
      const comp = (p.Insurance_Company || '').toLowerCase();
      if (!comp.includes(state.companyFilter.toLowerCase())) return false;
    }

    // 3. Custom Date Range Filter
    if (state.dateRange.start || state.dateRange.end) {
      if (!p.Policy_End_Date) return false;
      const end = new Date(p.Policy_End_Date);
      if (isNaN(end.getTime())) return false;

      if (state.dateRange.start) {
        const startFilter = new Date(state.dateRange.start);
        if (end < startFilter) return false;
      }
      if (state.dateRange.end) {
        const endFilter = new Date(state.dateRange.end);
        endFilter.setHours(23, 59, 59, 999);
        if (end > endFilter) return false;
      }
    }

    // 4. Actionable Buckets Filter
    if (state.activeBucket !== 'ALL') {
      if (!p.Policy_End_Date) return false;
      const end = new Date(p.Policy_End_Date);
      if (isNaN(end.getTime())) return false;

      const diffDays = Math.ceil((end - today) / (1000 * 60 * 60 * 24));

      if (state.activeBucket === 'EXPIRED') return diffDays < 0;
      if (state.activeBucket === '7D') return diffDays >= 0 && diffDays <= 7;
      if (state.activeBucket === '15D') return diffDays >= 0 && diffDays <= 15;
      if (state.activeBucket === '30D') return diffDays >= 0 && diffDays <= 30;
      if (state.activeBucket === '60D') return diffDays >= 0 && diffDays <= 60;
    }

    return true;
  });

  renderTable();
}

// -----------------------------------------------------------------------------
// RENDER TABLE
// -----------------------------------------------------------------------------
function renderTable() {
  const tbody = document.getElementById('policiesTableBody');
  const noRecords = document.getElementById('noRecordsState');
  const countBadge = document.getElementById('filteredCountBadge');

  countBadge.textContent = state.filteredPolicies.length;

  if (state.filteredPolicies.length === 0) {
    tbody.innerHTML = '';
    noRecords.classList.remove('hidden');
    return;
  }

  noRecords.classList.add('hidden');
  const today = new Date();

  tbody.innerHTML = state.filteredPolicies.map(p => {
    const id = p.Policy_ID || 'POL-N/A';
    const vehNo = p.Vehicle_Number || 'N/A';
    const cust = p.Customer_Name || 'Unknown';
    const mob = p.Mobile_Number || 'N/A';
    const polNo = p.Policy_Number || 'N/A';
    const veh = p.Vehicle || 'N/A';
    const comp = p.Insurance_Company || 'Unknown';
    const hp = p.HP_Bank && p.HP_Bank !== 'None' ? p.HP_Bank : 'None';
    const gross = parseFloat(p.Premium) || 0;
    const endDateStr = p.Policy_End_Date ? p.Policy_End_Date.substring(0, 10) : 'N/A';

    // Status Badge & Relative Expiry
    let statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">Active</span>';
    let urgencyClass = 'text-slate-700 dark:text-slate-300';

    if (p.Policy_End_Date) {
      const end = new Date(p.Policy_End_Date);
      if (!isNaN(end.getTime())) {
        const diffDays = Math.ceil((end - today) / (1000 * 60 * 60 * 24));
        if (diffDays < 0) {
          statusBadge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">Expired</span>';
          urgencyClass = 'text-rose-600 dark:text-rose-400 font-semibold';
        } else if (diffDays <= 7) {
          statusBadge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">Due ${diffDays}d</span>`;
          urgencyClass = 'text-amber-600 dark:text-amber-400 font-semibold';
        } else if (diffDays <= 30) {
          statusBadge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">Due ${diffDays}d</span>`;
        }
      }
    }

    // Hypothecation badge
    const hpBadge = hp !== 'None'
      ? `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-medium text-[10px]"><i data-lucide="landmark" class="w-3 h-3"></i> ${escapeHtml(hp)}</span>`
      : '<span class="text-slate-400">None</span>';

    // Pre-filled WhatsApp message
    const cleanMob = mob.replace(/[^0-9]/g, '');
    const validPhone = cleanMob.length >= 10 ? (cleanMob.startsWith('91') ? cleanMob : '91' + cleanMob) : '';
    const waText = encodeURIComponent(
      `Dear ${cust},\nGreetings from AutoSure! Your vehicle insurance for ${vehNo} (${veh}) with ${comp} is due for renewal on ${endDateStr}.\n\nPlease connect with us to renew your policy and safeguard your NCB. Reply to this message for instant renewal quotation.`
    );
    const waLink = validPhone ? `https://wa.me/${validPhone}?text=${waText}` : null;

    return `
      <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition">
        <td class="py-3 px-3.5 whitespace-nowrap">
          <div class="font-bold text-slate-900 dark:text-white uppercase tracking-wider">${escapeHtml(vehNo)}</div>
          <div class="text-[10px] text-slate-400 font-mono">${escapeHtml(id)}</div>
        </td>
        <td class="py-3 px-3">
          <div class="font-semibold text-slate-800 dark:text-slate-200">${escapeHtml(cust)}</div>
          <div class="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <i data-lucide="phone" class="w-3 h-3"></i> ${escapeHtml(mob)}
          </div>
        </td>
        <td class="py-3 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">
          ${escapeHtml(polNo)}
        </td>
        <td class="py-3 px-3 text-slate-700 dark:text-slate-300 max-w-[180px] truncate" title="${escapeHtml(veh)}">
          ${escapeHtml(veh)}
        </td>
        <td class="py-3 px-3 max-w-[150px] truncate">
          ${hpBadge}
        </td>
        <td class="py-3 px-3 text-slate-700 dark:text-slate-300">
          ${escapeHtml(comp)}
        </td>
        <td class="py-3 px-3 whitespace-nowrap ${urgencyClass}">
          ${endDateStr}
        </td>
        <td class="py-3 px-3 font-semibold text-slate-800 dark:text-slate-200">
          ₹ ${gross.toLocaleString('en-IN')}
        </td>
        <td class="py-3 px-3 whitespace-nowrap">
          ${statusBadge}
        </td>
        <td class="py-3 px-3 text-right whitespace-nowrap">
          <div class="inline-flex items-center gap-1">
            ${waLink ? `
              <a href="${waLink}" target="_blank" rel="noopener noreferrer" title="Send WhatsApp Reminder"
                class="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition">
                <i data-lucide="message-circle" class="w-4 h-4"></i>
              </a>
            ` : ''}
            <button onclick="openEditModal('${escapeHtml(id)}')" title="Edit Policy & Mobile"
              class="p-1.5 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition">
              <i data-lucide="edit-3" class="w-4 h-4"></i>
            </button>
            <button onclick="deletePolicy('${escapeHtml(id)}')" title="Delete Record"
              class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  if (window.lucide) lucide.createIcons();
}

// -----------------------------------------------------------------------------
// EDIT MODAL & SAVE TO GOOGLE SHEET
// -----------------------------------------------------------------------------
window.openEditModal = function(policyId) {
  const policy = state.policies.find(p => String(p.Policy_ID).trim() === String(policyId).trim());
  if (!policy) return;

  document.getElementById('editPolicyId').value = policy.Policy_ID || '';
  document.getElementById('editCustomerName').value = policy.Customer_Name || '';
  document.getElementById('editMobileNumber').value = policy.Mobile_Number || '';
  document.getElementById('editVehicleNumber').value = policy.Vehicle_Number || '';
  document.getElementById('editVehicle').value = policy.Vehicle || '';
  document.getElementById('editPolicyNumber').value = policy.Policy_Number || '';
  document.getElementById('editInsuranceCompany').value = policy.Insurance_Company || '';
  document.getElementById('editChassisNumber').value = policy.Chassis_Number || '';
  document.getElementById('editEngineNumber').value = policy.Engine_Number || '';
  document.getElementById('editHpBank').value = policy.HP_Bank || 'None';
  document.getElementById('editInsuranceType').value = policy.Insurance_Type || '';
  document.getElementById('editStartDate').value = policy.Policy_Start_Date ? policy.Policy_Start_Date.substring(0, 10) : '';
  document.getElementById('editEndDate').value = policy.Policy_End_Date ? policy.Policy_End_Date.substring(0, 10) : '';
  document.getElementById('editOdNetPremium').value = policy.OD_Net_Premium || 0;
  document.getElementById('editGrossPremium').value = policy.Premium || 0;

  document.getElementById('editModal').classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
};

function closeEditModal() {
  document.getElementById('editModal').classList.add('hidden');
}

async function handleSaveEdit(e) {
  e.preventDefault();
  const policyId = document.getElementById('editPolicyId').value;
  const saveBtn = document.getElementById('saveEditBtn');
  const originalHtml = saveBtn.innerHTML;

  saveBtn.disabled = true;
  saveBtn.innerHTML = '<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> Saving to Google Sheet...';
  if (window.lucide) lucide.createIcons();

  const updatedData = {
    Policy_ID: policyId,
    Customer_Name: document.getElementById('editCustomerName').value.trim(),
    Mobile_Number: document.getElementById('editMobileNumber').value.trim(),
    Vehicle_Number: document.getElementById('editVehicleNumber').value.trim(),
    Vehicle: document.getElementById('editVehicle').value.trim(),
    Policy_Number: document.getElementById('editPolicyNumber').value.trim(),
    Insurance_Company: document.getElementById('editInsuranceCompany').value.trim(),
    Chassis_Number: document.getElementById('editChassisNumber').value.trim(),
    Engine_Number: document.getElementById('editEngineNumber').value.trim(),
    HP_Bank: document.getElementById('editHpBank').value.trim() || 'None',
    Insurance_Type: document.getElementById('editInsuranceType').value.trim(),
    Policy_Start_Date: document.getElementById('editStartDate').value,
    Policy_End_Date: document.getElementById('editEndDate').value,
    OD_Net_Premium: parseFloat(document.getElementById('editOdNetPremium').value) || 0,
    Premium: parseFloat(document.getElementById('editGrossPremium').value) || 0
  };

  try {
    const res = await fetch(`/api/policies/${encodeURIComponent(policyId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedData)
    });
    const result = await res.json();

    if (result.success) {
      showToast('Policy updated in Google Sheet successfully!');
      closeEditModal();

      // Update local state directly
      const idx = state.policies.findIndex(p => String(p.Policy_ID).trim() === String(policyId).trim());
      if (idx !== -1) {
        state.policies[idx] = { ...state.policies[idx], ...updatedData };
      }
      computeMetrics();
      applyFilters();
    } else {
      showToast('Error saving: ' + (result.error || 'Unknown error'), true);
    }
  } catch (err) {
    showToast('Failed to update: ' + err.message, true);
  } finally {
    saveBtn.disabled = false;
    saveBtn.innerHTML = originalHtml;
    if (window.lucide) lucide.createIcons();
  }
}

// -----------------------------------------------------------------------------
// DELETE POLICY
// -----------------------------------------------------------------------------
window.deletePolicy = async function(policyId) {
  if (!confirm('Are you sure you want to delete this policy from Google Sheet?')) return;

  try {
    const res = await fetch(`/api/policies/${encodeURIComponent(policyId)}`, {
      method: 'DELETE'
    });
    const result = await res.json();

    if (result.success) {
      showToast('Policy deleted from Google Sheet.');
      state.policies = state.policies.filter(p => String(p.Policy_ID).trim() !== String(policyId).trim());
      computeMetrics();
      applyFilters();
    } else {
      showToast('Failed to delete: ' + (result.error || 'Unknown error'), true);
    }
  } catch (err) {
    showToast('Error: ' + err.message, true);
  }
};

// -----------------------------------------------------------------------------
// EXPORT FILTERED CSV (CURRENT VIEW)
// -----------------------------------------------------------------------------
function exportFilteredCSV() {
  if (state.filteredPolicies.length === 0) {
    showToast('No records to export!', true);
    return;
  }

  const headers = [
    'Policy_ID',
    'Customer_Name',
    'Mobile_Number',
    'Vehicle_Number',
    'Vehicle',
    'Policy_Number',
    'HP_Bank',
    'Insurance_Company',
    'Insurance_Type',
    'Policy_Start_Date',
    'Policy_End_Date',
    'OD_Net_Premium',
    'Premium',
    'Renewal_Status',
    'Chassis_Number',
    'Engine_Number'
  ];

  function escapeCsv(val) {
    if (val === null || val === undefined) return '""';
    const s = String(val).replace(/"/g, '""');
    return `"${s}"`;
  }

  const rows = [headers.join(',')];

  state.filteredPolicies.forEach(p => {
    rows.push([
      escapeCsv(p.Policy_ID),
      escapeCsv(p.Customer_Name),
      escapeCsv(p.Mobile_Number),
      escapeCsv(p.Vehicle_Number),
      escapeCsv(p.Vehicle),
      escapeCsv(p.Policy_Number),
      escapeCsv(p.HP_Bank),
      escapeCsv(p.Insurance_Company),
      escapeCsv(p.Insurance_Type),
      escapeCsv(p.Policy_Start_Date ? p.Policy_Start_Date.substring(0, 10) : ''),
      escapeCsv(p.Policy_End_Date ? p.Policy_End_Date.substring(0, 10) : ''),
      escapeCsv(p.OD_Net_Premium || 0),
      escapeCsv(p.Premium || 0),
      escapeCsv(p.Renewal_Status || 'Active'),
      escapeCsv(p.Chassis_Number),
      escapeCsv(p.Engine_Number)
    ].join(','));
  });

  const blob = new Blob([rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `AutoSure_Policies_Export_${new Date().toISOString().substring(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  showToast(`Exported ${state.filteredPolicies.length} records matching current view.`);
}

// -----------------------------------------------------------------------------
// PDF UPLOAD & PARSING
// -----------------------------------------------------------------------------
async function handleFilesUpload(fileList) {
  const formData = new FormData();
  for (let i = 0; i < fileList.length; i++) {
    formData.append('files', fileList[i]);
  }

  const dropzone = document.getElementById('dropzone');
  const progress = document.getElementById('uploadProgress');
  const resultsContainer = document.getElementById('parsedResultsContainer');
  const footer = document.getElementById('uploadModalFooter');

  dropzone.classList.add('hidden');
  progress.classList.remove('hidden');
  if (window.lucide) lucide.createIcons();

  try {
    const res = await fetch('/api/upload', {
      method: 'POST',
      body: formData
    });
    const data = await res.json();

    if (data.success && data.results) {
      state.parsedUploads = data.results;
      renderParsedCards();
      resultsContainer.classList.remove('hidden');
      footer.classList.remove('hidden');
      document.getElementById('readyToCommitCount').textContent = `${data.results.length} policies parsed`;
    } else {
      showToast('Failed to parse: ' + (data.message || 'Error'), true);
      dropzone.classList.remove('hidden');
    }
  } catch (err) {
    showToast('Upload error: ' + err.message, true);
    dropzone.classList.remove('hidden');
  } finally {
    progress.classList.add('hidden');
  }
}

function renderParsedCards() {
  const list = document.getElementById('parsedCardsList');
  list.innerHTML = state.parsedUploads.map((item, idx) => {
    return `
      <div class="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-3">
        <div class="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-700">
          <div class="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <i data-lucide="file-check" class="w-4 h-4 text-brand-600"></i>
            <span>${escapeHtml(item.file || 'Document')}</span>
          </div>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-brand-100 text-brand-800 dark:bg-brand-950 dark:text-brand-300">
            ${escapeHtml(item.insurance_company || 'Detected')}
          </span>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div>
            <span class="text-[10px] text-slate-400 block">Vehicle Reg</span>
            <input type="text" value="${escapeHtml(item.vehicle_number || '')}" onchange="state.parsedUploads[${idx}].vehicle_number = this.value"
              class="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded uppercase font-semibold" />
          </div>
          <div>
            <span class="text-[10px] text-slate-400 block">Customer Name</span>
            <input type="text" value="${escapeHtml(item.customer_name || '')}" onchange="state.parsedUploads[${idx}].customer_name = this.value"
              class="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded" />
          </div>
          <div>
            <span class="text-[10px] text-slate-400 block">Mobile No</span>
            <input type="text" value="${escapeHtml(item.mobile_number || '')}" onchange="state.parsedUploads[${idx}].mobile_number = this.value"
              class="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded" />
          </div>
          <div>
            <span class="text-[10px] text-slate-400 block">Policy Number</span>
            <input type="text" value="${escapeHtml(item.policy_number || '')}" onchange="state.parsedUploads[${idx}].policy_number = this.value"
              class="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded font-mono" />
          </div>
          <div>
            <span class="text-[10px] text-slate-400 block">Expiry Date</span>
            <input type="date" value="${item.policy_end_date ? item.policy_end_date.substring(0, 10) : ''}" onchange="state.parsedUploads[${idx}].policy_end_date = this.value"
              class="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded" />
          </div>
          <div>
            <span class="text-[10px] text-slate-400 block">HP Bank</span>
            <input type="text" value="${escapeHtml(item.hp_bank || 'None')}" onchange="state.parsedUploads[${idx}].hp_bank = this.value"
              class="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded" />
          </div>
          <div>
            <span class="text-[10px] text-slate-400 block">Gross Prem (₹)</span>
            <input type="number" step="0.01" value="${item.premium || 0}" onchange="state.parsedUploads[${idx}].premium = parseFloat(this.value)"
              class="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded font-semibold" />
          </div>
          <div>
            <span class="text-[10px] text-slate-400 block">OD / Net Prem (₹)</span>
            <input type="number" step="0.01" value="${item.od_net_premium || 0}" onchange="state.parsedUploads[${idx}].od_net_premium = parseFloat(this.value)"
              class="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded" />
          </div>
        </div>
      </div>
    `;
  }).join('');
  if (window.lucide) lucide.createIcons();
}

async function commitAllParsedPolicies() {
  if (state.parsedUploads.length === 0) return;
  const btn = document.getElementById('commitAllBtn');
  btn.disabled = true;
  btn.textContent = 'Saving to Google Sheet...';

  try {
    const res = await fetch('/api/policies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state.parsedUploads)
    });
    const result = await res.json();

    if (result.success) {
      showToast(`Successfully saved ${state.parsedUploads.length} policies to Google Sheet!`);
      document.getElementById('uploadModal').classList.add('hidden');
      loadPolicies(true);
    } else {
      showToast('Error: ' + (result.error || 'Failed to save'), true);
    }
  } catch (err) {
    showToast('Failed to commit: ' + err.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Save All to Google Sheet';
  }
}

// -----------------------------------------------------------------------------
// UTILITIES
// -----------------------------------------------------------------------------
function showToast(msg, isError = false) {
  const toast = document.getElementById('toast');
  const toastMsg = document.getElementById('toastMsg');
  const toastIcon = document.getElementById('toastIcon');

  toastMsg.textContent = msg;
  if (isError) {
    toast.className = 'fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border-rose-200 dark:border-rose-900/60';
  } else {
    toast.className = 'fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900/60';
  }

  toast.classList.remove('hidden');
  setTimeout(() => {
    toast.classList.add('hidden');
  }, 3500);
  if (window.lucide) lucide.createIcons();
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
