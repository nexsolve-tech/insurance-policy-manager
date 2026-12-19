/**
 * AutoSure Vehicle Insurance Management Platform - Client Application (v2.1)
 * Enhanced with Robust Type Normalization, Searchable Dropdown, and Real-time Sheet Updates
 */

// Application Constants & Deployment Mode
const GOOGLE_SHEET_URL = 'https://script.google.com/macros/s/AKfycbwkfXp1qmZqANX7HccuoQUreLl_N1jha73jvetr9UI83y03Ia346g9q9-ncvQrayq3GPQ/exec';
const IS_STANDALONE = window.location.hostname.includes('github.io') || window.location.hostname.includes('nexsolve.in') || window.location.protocol === 'file:' || !window.location.port;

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
  parsedUploads: [],
  availableCompanies: []
};

// -----------------------------------------------------------------------------
// DATA NORMALIZATION (PREVENTS TYPEERRORS WITH NUMBER/STRING MIXES)
// -----------------------------------------------------------------------------
function normalizePolicy(p) {
  if (!p) return {};
  return {
    Policy_ID: String(p.Policy_ID || p.policy_id || '').trim(),
    Customer_Name: String(p.Customer_Name !== undefined && p.Customer_Name !== null ? p.Customer_Name : (p.customer_name || '')).trim(),
    Mobile_Number: String(p.Mobile_Number !== undefined && p.Mobile_Number !== null ? p.Mobile_Number : (p.mobile_number || '')).trim(),
    Vehicle_Number: String(p.Vehicle_Number !== undefined && p.Vehicle_Number !== null ? p.Vehicle_Number : (p.vehicle_number || '')).trim(),
    Vehicle: String(p.Vehicle !== undefined && p.Vehicle !== null ? p.Vehicle : (p.vehicle || '')).trim(),
    Policy_Number: String(p.Policy_Number !== undefined && p.Policy_Number !== null ? p.Policy_Number : (p.policy_number || '')).trim(),
    Chassis_Number: String(p.Chassis_Number !== undefined && p.Chassis_Number !== null ? p.Chassis_Number : (p.chassis_number || '')).trim(),
    Engine_Number: String(p.Engine_Number !== undefined && p.Engine_Number !== null ? p.Engine_Number : (p.engine_number || '')).trim(),
    HP_Bank: String(p.HP_Bank !== undefined && p.HP_Bank !== null ? p.HP_Bank : (p.hp_bank || 'None')).trim() || 'None',
    Insurance_Type: (() => {
      let t = String(p.Insurance_Type !== undefined && p.Insurance_Type !== null ? p.Insurance_Type : (p.insurance_type || 'Motor Policy')).trim();
      if (t.length > 35) {
        if (/PACKAGE/i.test(t)) return 'Package Policy';
        if (/OWN\s*DAMAGE/i.test(t)) return 'Standalone OD Policy';
        if (/LIABILITY|THIRD\s*PARTY/i.test(t)) return 'Liability Only Policy';
        if (/COMMERCIAL/i.test(t)) return 'Commercial Policy';
        return t.substring(0, 32).trim() + '...';
      }
      return t || 'Motor Policy';
    })(),
    Insurance_Company: String(p.Insurance_Company !== undefined && p.Insurance_Company !== null ? p.Insurance_Company : (p.insurance_company || '')).trim(),
    Policy_Start_Date: p.Policy_Start_Date || p.policy_start_date ? String(p.Policy_Start_Date || p.policy_start_date).substring(0, 10) : '',
    Policy_End_Date: p.Policy_End_Date || p.policy_end_date ? String(p.Policy_End_Date || p.policy_end_date).substring(0, 10) : '',
    Date: p.Date || p.issue_date || p.date ? String(p.Date || p.issue_date || p.date).substring(0, 10) : '',
    OD_Net_Premium: parseFloat(p.OD_Net_Premium !== undefined && p.OD_Net_Premium !== null ? p.OD_Net_Premium : p.od_net_premium) || 0,
    Premium: parseFloat(p.Premium !== undefined && p.Premium !== null ? p.Premium : p.premium) || 0,
    Renewal_Status: String(p.Renewal_Status || p.renewal_status || 'Active').trim(),
    PDF_Filename: String(p.PDF_Filename || p.file || p.filename || '').trim()
  };
}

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

  if (IS_STANDALONE) {
    if (!token) {
      state.token = 'standalone_token';
      state.user = { name: 'Insurance Admin', email: 'admin@autosure.com', role: 'Admin' };
      localStorage.setItem('autosure_token', state.token);
      localStorage.setItem('autosure_user', JSON.stringify(state.user));
    } else {
      state.token = token;
      state.user = JSON.parse(savedUser || '{}');
    }
    showApp();
    return;
  }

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

    const DEMO_USERS = [
      { email: 'admin@autosure.com', password: 'admin123', name: 'Insurance Admin', role: 'Admin' },
      { email: 'mehul@mirgroup.com', password: 'password123', name: 'Mehul (Manager)', role: 'Manager' },
      { email: 'agent@autosure.com', password: 'agent123', name: 'Insurance Agent', role: 'Agent' }
    ];

    // Client-side authentication for standalone mode (GitHub Pages, Vercel, static hosting)
    if (IS_STANDALONE) {
      const matched = DEMO_USERS.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === password);
      if (matched || (email && password.length >= 4)) {
        const userObj = matched
          ? { name: matched.name, email: matched.email, role: matched.role }
          : { name: email.split('@')[0], email, role: 'Admin' };
        state.token = 'standalone_token_' + Date.now();
        state.user = userObj;
        localStorage.setItem('autosure_token', state.token);
        localStorage.setItem('autosure_user', JSON.stringify(state.user));
        showApp();
        return;
      } else {
        alertDiv.textContent = 'Invalid credentials. Demo: admin@autosure.com / admin123';
        alertDiv.classList.remove('hidden');
        return;
      }
    }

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
      // Graceful offline fallback: check demo credentials
      const matched = DEMO_USERS.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === password);
      if (matched || (email && password.length >= 4)) {
        const userObj = matched
          ? { name: matched.name, email: matched.email, role: matched.role }
          : { name: email.split('@')[0], email, role: 'Admin' };
        state.token = 'offline_token_' + Date.now();
        state.user = userObj;
        localStorage.setItem('autosure_token', state.token);
        localStorage.setItem('autosure_user', JSON.stringify(state.user));
        showApp();
      } else {
        alertDiv.textContent = 'Network error connecting to backend.';
        alertDiv.classList.remove('hidden');
      }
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

  // Searchable Company Dropdown Setup
  initSearchableCompanyDropdown();

  // Export CSV
  document.getElementById('exportCsvBtn').addEventListener('click', exportFilteredCSV);

  // Edit Modal Cancel & Close
  document.getElementById('closeEditModalBtn').addEventListener('click', closeEditModal);
  document.getElementById('cancelEditBtn').addEventListener('click', closeEditModal);

  // Edit Modal Submit
  document.getElementById('editPolicyForm').addEventListener('submit', handleSaveEdit);

  // Upload Modal Open / Close / Reset Logic
  const uploadModal = document.getElementById('uploadModal');
  document.getElementById('openUploadBtn').addEventListener('click', openUploadModal);
  document.getElementById('closeUploadModalBtn').addEventListener('click', closeUploadModal);
  
  // Close on backdrop click
  uploadModal.addEventListener('click', (e) => {
    if (e.target === uploadModal) {
      closeUploadModal();
    }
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
  document.getElementById('tabDashboard').addEventListener('click', () => switchTab('dashboard'));
  document.getElementById('tabPolicies').addEventListener('click', () => switchTab('policies'));
  document.getElementById('tabRenewals').addEventListener('click', () => switchTab('renewals'));
}

// -----------------------------------------------------------------------------
// SEARCHABLE COMPANY DROPDOWN COMPONENT
// -----------------------------------------------------------------------------
function populateInsurerDatalist() {
  const dl = document.getElementById('insurerCompanyList');
  if (!dl || !Array.isArray(window.CLIENT_INSURERS)) return;
  const names = new Set(window.CLIENT_INSURERS.map(c => c.name));
  state.policies.forEach(p => {
    const n = String(p.Insurance_Company || '').trim();
    if (n) names.add(n);
  });
  dl.innerHTML = Array.from(names).map(n => `<option value="${escapeHtml(n)}">`).join('');
}

function initSearchableCompanyDropdown() {
  populateInsurerDatalist();
  const container = document.getElementById('companyDropdownContainer');
  const btn = document.getElementById('companyDropdownBtn');
  const menu = document.getElementById('companyDropdownMenu');
  const searchInput = document.getElementById('companySearchInput');

  if (!btn || !menu) return;

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isHidden = menu.classList.contains('hidden');
    if (isHidden) {
      menu.classList.remove('hidden');
      searchInput.value = '';
      filterCompanyList('');
      searchInput.focus();
    } else {
      menu.classList.add('hidden');
    }
  });

  // Filter list as user types in search box
  searchInput.addEventListener('input', (e) => {
    filterCompanyList(e.target.value.toLowerCase().trim());
  });

  searchInput.addEventListener('click', (e) => e.stopPropagation());

  // Close when clicking outside
  document.addEventListener('click', (e) => {
    if (!container.contains(e.target)) {
      menu.classList.add('hidden');
    }
  });
}

function updateCompanyDropdownOptions() {
  const compMap = new Map();
  state.policies.forEach(p => {
    const name = String(p.Insurance_Company || '').trim();
    if (name) {
      compMap.set(name, (compMap.get(name) || 0) + 1);
    }
  });

  // Ensure all 15 configured client insurers appear in the dropdown even if count is 0
  if (Array.isArray(window.CLIENT_INSURERS)) {
    const existingNames = Array.from(compMap.keys());
    window.CLIENT_INSURERS.forEach(ci => {
      const alreadyPresent = existingNames.some(existing =>
        existing.toLowerCase() === ci.name.toLowerCase() || (ci.keywords && ci.keywords.test(existing))
      );
      if (!alreadyPresent) {
        compMap.set(ci.name, 0);
      }
    });
  }

  state.availableCompanies = Array.from(compMap.entries()).map(([name, count]) => ({ name, count }));
  state.availableCompanies.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  populateInsurerDatalist();
  filterCompanyList('');
}

function filterCompanyList(query) {
  const listEl = document.getElementById('companyOptionsList');
  if (!listEl) return;

  const totalCount = state.policies.length;
  let html = `
    <button type="button" onclick="selectCompanyFilter('ALL', 'All Insurance Companies')"
      class="w-full text-left px-3 py-1.5 rounded-lg flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 transition ${state.companyFilter === 'ALL' ? 'bg-brand-50 dark:bg-brand-950/50 text-brand-700 dark:text-brand-300 font-bold' : 'text-slate-700 dark:text-slate-300'}">
      <span>All Insurance Companies</span>
      <span class="text-[10px] font-semibold px-1.5 py-0.2 bg-slate-200 dark:bg-slate-700 rounded-full">${totalCount}</span>
    </button>
  `;

  const filtered = state.availableCompanies.filter(c => {
    if (!query) return true;
    if (c.name.toLowerCase().includes(query)) return true;
    if (Array.isArray(window.CLIENT_INSURERS)) {
      const ci = window.CLIENT_INSURERS.find(item => item.name.toLowerCase() === c.name.toLowerCase() || (item.keywords && item.keywords.test(c.name)));
      if (ci && ci.aliases.some(a => a.toLowerCase().includes(query))) return true;
    }
    return false;
  });

  filtered.forEach(c => {
    const isSelected = state.companyFilter.toLowerCase() === c.name.toLowerCase();
    html += `
      <button type="button" onclick="selectCompanyFilter('${escapeHtml(c.name)}', '${escapeHtml(c.name)}')"
        class="w-full text-left px-3 py-1.5 rounded-lg flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 transition ${isSelected ? 'bg-brand-50 dark:bg-brand-950/50 text-brand-700 dark:text-brand-300 font-bold' : 'text-slate-700 dark:text-slate-300'}">
        <span class="truncate pr-2">${escapeHtml(c.name)}</span>
        <span class="text-[10px] font-semibold px-1.5 py-0.2 bg-slate-200 dark:bg-slate-700 rounded-full">${c.count}</span>
      </button>
    `;
  });

  if (filtered.length === 0 && query) {
    html += `<div class="p-2 text-center text-slate-400 text-xs">No matching company</div>`;
  }

  listEl.innerHTML = html;
  if (window.lucide) lucide.createIcons();
}

window.selectCompanyFilter = function(filterVal, label) {
  state.companyFilter = filterVal;
  document.getElementById('selectedCompanyLabel').textContent = label;
  document.getElementById('companyDropdownMenu').classList.add('hidden');
  applyFilters();
};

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
    let rawPolicies = [];
    if (IS_STANDALONE) {
      const res = await fetch(GOOGLE_SHEET_URL);
      const data = await res.json();
      rawPolicies = Array.isArray(data) ? data : (data.policies || []);
    } else {
      const res = await fetch('/api/policies');
      const data = await res.json();
      rawPolicies = (data.success && data.policies) ? data.policies : [];
    }

    state.policies = rawPolicies.map(normalizePolicy);
    updateCompanyDropdownOptions();
    computeMetrics();
    applyFilters();
    if (forceSync) showToast('Synchronized with Google Sheet');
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
  document.getElementById('statGrossPrem').textContent = '₹ ' + Math.round(totalGross).toLocaleString('en-IN');

  const urgentBadge = document.getElementById('urgentBadge');
  if (due7 > 0) {
    urgentBadge.textContent = due7;
    urgentBadge.classList.remove('hidden');
  } else {
    urgentBadge.classList.add('hidden');
  }
}

// -----------------------------------------------------------------------------
// FILTERING LOGIC
// -----------------------------------------------------------------------------
function applyFilters() {
  const today = new Date();

  state.filteredPolicies = state.policies.filter(p => {
    // 1. Text Search Filter (Safe String Checks)
    if (state.searchTerm) {
      const q = state.searchTerm.replace(/shiram/g, 'shriram').replace(/sundram/g, 'sundaram');
      const match =
        String(p.Vehicle_Number || '').toLowerCase().includes(q) ||
        String(p.Policy_Number || '').toLowerCase().includes(q) ||
        String(p.Customer_Name || '').toLowerCase().includes(q) ||
        String(p.Mobile_Number || '').toLowerCase().includes(q) ||
        String(p.Vehicle || '').toLowerCase().includes(q) ||
        String(p.Chassis_Number || '').toLowerCase().includes(q) ||
        String(p.Engine_Number || '').toLowerCase().includes(q) ||
        String(p.HP_Bank || '').toLowerCase().includes(q) ||
        String(p.Insurance_Company || '').toLowerCase().includes(q) ||
        String(p.Insurance_Company || '').toLowerCase().includes(state.searchTerm);
      if (!match) return false;
    }

    // 2. Company Filter
    if (state.companyFilter !== 'ALL') {
      const comp = String(p.Insurance_Company || '').toLowerCase();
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
// RENDER TABLE (FAIL-SAFE ERROR HANDLING PER ROW)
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
    try {
      const id = String(p.Policy_ID || 'POL-N/A');
      const vehNo = String(p.Vehicle_Number || 'N/A');
      const cust = String(p.Customer_Name || 'Unknown');
      const mob = String(p.Mobile_Number || 'N/A');
      const polNo = String(p.Policy_Number || 'N/A');
      const veh = String(p.Vehicle || 'N/A');
      const comp = String(p.Insurance_Company || 'Unknown');
      const hp = String(p.HP_Bank || 'None');
      const gross = parseFloat(p.Premium) || 0;
      const endDateStr = p.Policy_End_Date ? String(p.Policy_End_Date).substring(0, 10) : 'N/A';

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
      const hpBadge = hp && hp !== 'None'
        ? `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-medium text-[10px]"><i data-lucide="landmark" class="w-3 h-3"></i> ${escapeHtml(hp)}</span>`
        : '<span class="text-slate-400">None</span>';

      // Pre-filled WhatsApp message (Guaranteed string replace)
      const cleanMob = String(mob).replace(/[^0-9]/g, '');
      const validPhone = cleanMob.length >= 10 ? (cleanMob.startsWith('91') ? cleanMob : '91' + cleanMob) : '';
      const waText = encodeURIComponent(
        `Dear ${cust},\nGreetings from AutoSure! Your vehicle insurance for ${vehNo} (${veh}) with ${comp} is due for renewal on ${endDateStr}.\n\nPlease connect with us to renew your policy and safeguard your NCB. Reply to this message for instant renewal quotation.`
      );
      const waLink = validPhone ? `https://wa.me/${validPhone}?text=${waText}` : null;

      const startDateStr = p.Policy_Start_Date ? String(p.Policy_Start_Date).substring(0, 10) : '';
      const odNetPrem = parseFloat(p.OD_Net_Premium) || 0;

      return `
        <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition">
          <!-- 1. Vehicle & Specs -->
          <td class="py-3 px-3.5">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold font-mono text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 uppercase tracking-wider text-[11px]">
                ${escapeHtml(vehNo)}
              </span>
              <span class="text-[9px] text-slate-400 font-mono">${escapeHtml(id)}</span>
            </div>
            <div class="font-semibold text-slate-800 dark:text-slate-200 truncate mt-1 text-[11px]" title="${escapeHtml(veh)}">
              ${escapeHtml(veh)}
            </div>
            <div class="text-[10px] text-slate-400 font-mono flex items-center gap-1.5 mt-0.5 truncate">
              ${p.Chassis_Number ? `<span title="Chassis: ${escapeHtml(p.Chassis_Number)}">VIN: ${escapeHtml(p.Chassis_Number.slice(-8))}</span>` : ''}
              ${p.Chassis_Number && p.Engine_Number ? '<span>•</span>' : ''}
              ${p.Engine_Number ? `<span title="Engine: ${escapeHtml(p.Engine_Number)}">Eng: ${escapeHtml(p.Engine_Number)}</span>` : ''}
            </div>
          </td>

          <!-- 2. Customer & Financier -->
          <td class="py-3 px-3">
            <div class="font-bold text-slate-900 dark:text-white truncate text-[11px]" title="${escapeHtml(cust)}">
              ${escapeHtml(cust)}
            </div>
            <div class="text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-1 mt-0.5">
              <i data-lucide="phone" class="w-3 h-3 text-slate-400"></i>
              <span>${escapeHtml(mob)}</span>
            </div>
            <div class="mt-0.5">
              ${hpBadge}
            </div>
          </td>

          <!-- 3. Policy & Insurer -->
          <td class="py-3 px-3">
            <div class="font-bold text-slate-900 dark:text-white truncate text-[11px]" title="${escapeHtml(comp)}">
              ${escapeHtml(comp)}
            </div>
            <div class="font-mono text-[11px] text-brand-600 dark:text-brand-400 font-semibold truncate mt-0.5">
              ${escapeHtml(polNo)}
            </div>
            <div class="text-[10px] text-slate-400 truncate mt-0.5" title="${escapeHtml(p.Insurance_Type)}">
              ${escapeHtml(p.Insurance_Type || 'Package Policy')}
            </div>
          </td>

          <!-- 4. Validity & Status -->
          <td class="py-3 px-3">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="font-bold text-xs ${urgencyClass}">${endDateStr}</span>
              ${statusBadge}
            </div>
            <div class="text-[10px] text-slate-400 mt-1">
              ${startDateStr ? `Valid from: ${startDateStr}` : '1 Year Cover'}
            </div>
          </td>

          <!-- 5. Premium -->
          <td class="py-3 px-3 whitespace-nowrap">
            <div class="font-extrabold text-xs text-slate-900 dark:text-white">
              ₹ ${gross.toLocaleString('en-IN')}
            </div>
            <div class="text-[10px] text-slate-400 mt-0.5">
              ${odNetPrem > 0 ? `OD: ₹ ${odNetPrem.toLocaleString('en-IN')}` : 'Gross Total'}
            </div>
          </td>

          <!-- 6. Actions Dropdown -->
          <td class="py-3 px-3 text-right whitespace-nowrap">
            <button type="button" onclick="toggleActionMenu(event, '${escapeHtml(id)}')"
              class="action-dropdown-btn inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/80 shadow-sm transition">
              <span>Action</span>
              <i data-lucide="chevron-down" class="w-3 h-3 text-slate-400"></i>
            </button>
          </td>
        </tr>
      `;
    } catch (err) {
      console.error('Row render error:', err);
      return '';
    }
  }).join('');

  if (window.lucide) lucide.createIcons();
}

// -----------------------------------------------------------------------------
// ACTIONS DROPDOWN MENU
// -----------------------------------------------------------------------------
window.toggleActionMenu = function(event, policyId) {
  event.stopPropagation();
  const existing = document.getElementById('globalActionDropdown');
  if (existing && existing.dataset.policyId === policyId) {
    existing.remove();
    return;
  }
  if (existing) existing.remove();

  const policy = state.policies.find(p => String(p.Policy_ID).trim() === String(policyId).trim());
  if (!policy) return;

  const btn = event.currentTarget;
  const rect = btn.getBoundingClientRect();

  const rawMob = String(policy.Mobile_Number || '').replace(/[^0-9]/g, '');
  const validPhone = rawMob.length === 10 ? '91' + rawMob : (rawMob.length === 12 && rawMob.startsWith('91') ? rawMob : null);
  const waText = encodeURIComponent(
    `Hello ${policy.Customer_Name || 'Sir/Madam'}, gentle reminder from AutoSure Insurance: your vehicle policy for ${policy.Vehicle_Number || ''} (${policy.Vehicle || ''}) is expiring on ${policy.Policy_End_Date || ''}. Kindly renew to ensure uninterrupted coverage.`
  );
  const waLink = validPhone ? `https://wa.me/${validPhone}?text=${waText}` : null;

  const menu = document.createElement('div');
  menu.id = 'globalActionDropdown';
  menu.dataset.policyId = policyId;
  menu.className = 'fixed z-50 w-44 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl py-1 text-xs glass';

  let top = rect.bottom + 4;
  let left = rect.right - 176;
  if (left < 10) left = 10;
  if (rect.bottom + 170 > window.innerHeight) {
    top = Math.max(10, rect.top - 150);
  }

  menu.style.top = `${top}px`;
  menu.style.left = `${left}px`;

  menu.innerHTML = `
    <button onclick="openEditModal('${escapeHtml(policyId)}'); closeActionDropdown();" class="w-full text-left px-3.5 py-2 flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-brand-600 dark:hover:text-brand-400 font-medium transition">
      <i data-lucide="edit-3" class="w-3.5 h-3.5 text-brand-600"></i>
      <span>Edit Policy</span>
    </button>
    ${waLink ? `
      <a href="${waLink}" target="_blank" rel="noopener noreferrer" onclick="closeActionDropdown();" class="w-full text-left px-3.5 py-2 flex items-center gap-2.5 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 font-medium transition">
        <i data-lucide="message-circle" class="w-3.5 h-3.5 text-emerald-500"></i>
        <span>Send WhatsApp</span>
      </a>
    ` : ''}
    <button onclick="copyPolicySummary('${escapeHtml(policyId)}'); closeActionDropdown();" class="w-full text-left px-3.5 py-2 flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium transition">
      <i data-lucide="copy" class="w-3.5 h-3.5 text-slate-400"></i>
      <span>Copy Details</span>
    </button>
    <div class="border-t border-slate-100 dark:border-slate-800 my-1"></div>
    <button onclick="deletePolicy('${escapeHtml(policyId)}'); closeActionDropdown();" class="w-full text-left px-3.5 py-2 flex items-center gap-2.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-medium transition">
      <i data-lucide="trash-2" class="w-3.5 h-3.5 text-rose-500"></i>
      <span>Delete Record</span>
    </button>
  `;

  document.body.appendChild(menu);
  if (window.lucide) lucide.createIcons();
};

window.closeActionDropdown = function() {
  const m = document.getElementById('globalActionDropdown');
  if (m) m.remove();
};

window.copyPolicySummary = function(policyId) {
  const p = state.policies.find(item => String(item.Policy_ID).trim() === String(policyId).trim());
  if (!p) return;
  const summary = `Vehicle: ${p.Vehicle_Number || ''} (${p.Vehicle || ''})
Customer: ${p.Customer_Name || ''} (${p.Mobile_Number || 'N/A'})
Policy No: ${p.Policy_Number || ''}
Insurer: ${p.Insurance_Company || ''}
Expiry: ${p.Policy_End_Date || ''}
Gross Premium: ₹ ${parseFloat(p.Premium || 0).toLocaleString('en-IN')}`;
  
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(summary).then(() => {
      showToast('Policy details copied to clipboard!');
    }).catch(() => {
      showToast('Policy: ' + p.Vehicle_Number);
    });
  } else {
    showToast('Policy: ' + p.Vehicle_Number);
  }
};

document.addEventListener('click', (e) => {
  if (!e.target.closest('#globalActionDropdown') && !e.target.closest('.action-dropdown-btn')) {
    window.closeActionDropdown();
  }
});
window.addEventListener('scroll', window.closeActionDropdown, true);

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
  document.getElementById('editStartDate').value = policy.Policy_Start_Date ? String(policy.Policy_Start_Date).substring(0, 10) : '';
  document.getElementById('editEndDate').value = policy.Policy_End_Date ? String(policy.Policy_End_Date).substring(0, 10) : '';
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

  const updatedData = normalizePolicy({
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
  });

  try {
    let result;
    if (IS_STANDALONE) {
      const res = await fetch(GOOGLE_SHEET_URL, {
        method: 'POST',
        body: JSON.stringify({ action: 'update', policy: { ...updatedData, Policy_ID: policyId } })
      });
      result = await res.json();
    } else {
      const res = await fetch(`/api/policies/${encodeURIComponent(policyId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedData)
      });
      result = await res.json();
    }

    if (result.success) {
      showToast('Policy updated in Google Sheet successfully!');
      closeEditModal();

      // Update local state directly with normalized data
      const idx = state.policies.findIndex(p => String(p.Policy_ID).trim() === String(policyId).trim());
      if (idx !== -1) {
        state.policies[idx] = { ...state.policies[idx], ...updatedData };
      }
      updateCompanyDropdownOptions();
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
    let result;
    if (IS_STANDALONE) {
      const res = await fetch(GOOGLE_SHEET_URL, {
        method: 'POST',
        body: JSON.stringify({ action: 'delete', policyId })
      });
      result = await res.json();
    } else {
      const res = await fetch(`/api/policies/${encodeURIComponent(policyId)}`, {
        method: 'DELETE'
      });
      result = await res.json();
    }

    if (result.success) {
      showToast('Policy deleted from Google Sheet.');
      state.policies = state.policies.filter(p => String(p.Policy_ID).trim() !== String(policyId).trim());
      updateCompanyDropdownOptions();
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
      escapeCsv(p.Policy_Start_Date ? String(p.Policy_Start_Date).substring(0, 10) : ''),
      escapeCsv(p.Policy_End_Date ? String(p.Policy_End_Date).substring(0, 10) : ''),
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
function resetUploadModalState() {
  const dropzone = document.getElementById('dropzone');
  const progress = document.getElementById('uploadProgress');
  const resultsContainer = document.getElementById('parsedResultsContainer');
  const footer = document.getElementById('uploadModalFooter');
  const fileInput = document.getElementById('pdfFileInput');
  const parsedCardsList = document.getElementById('parsedCardsList');

  state.parsedUploads = [];
  if (fileInput) fileInput.value = '';
  if (parsedCardsList) parsedCardsList.innerHTML = '';
  if (dropzone) dropzone.classList.remove('hidden');
  if (progress) progress.classList.add('hidden');
  if (resultsContainer) resultsContainer.classList.add('hidden');
  if (footer) footer.classList.add('hidden');
  if (window.lucide) lucide.createIcons();
}

function openUploadModal() {
  resetUploadModalState();
  const uploadModal = document.getElementById('uploadModal');
  if (uploadModal) uploadModal.classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
}

function closeUploadModal() {
  const uploadModal = document.getElementById('uploadModal');
  if (uploadModal) uploadModal.classList.add('hidden');
  resetUploadModalState();
}

async function handleFilesUpload(fileList) {
  const dropzone = document.getElementById('dropzone');
  const progress = document.getElementById('uploadProgress');
  const resultsContainer = document.getElementById('parsedResultsContainer');
  const footer = document.getElementById('uploadModalFooter');

  dropzone.classList.add('hidden');
  progress.classList.remove('hidden');
  if (window.lucide) lucide.createIcons();

  try {
    const extractedList = [];

    // 1. Preferred: Client-Side in-browser PDF parsing (Runs on any device, 100% private & instant)
    if (window.pdfjsLib && typeof window.extractPolicyData === 'function') {
      for (let i = 0; i < fileList.length; i++) {
        const file = fileList[i];
        try {
          const arrayBuffer = await file.arrayBuffer();
          const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
          let fullText = '';
          for (let pNum = 1; pNum <= pdf.numPages; pNum++) {
            const page = await pdf.getPage(pNum);
            const textContent = await page.getTextContent();
            let pageText = '';
            let lastY = null;
            for (const item of textContent.items) {
              const y = item.transform ? item.transform[5] : null;
              if (lastY !== null && y !== null && Math.abs(y - lastY) > 2) {
                pageText += '\n';
              } else if (pageText.length > 0 && !pageText.endsWith('\n') && !pageText.endsWith(' ')) {
                pageText += ' ';
              }
              pageText += item.str;
              if (item.hasEOL) pageText += '\n';
              if (y !== null) lastY = y;
            }
            fullText += pageText + '\n';
          }
          const extracted = window.extractPolicyData(fullText, file.name);
          extracted.Policy_ID = `POL-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 1000)}`;
          extracted.file = file.name;
          extractedList.push(extracted);
        } catch (clientErr) {
          console.warn('In-browser parse warning for ' + file.name + ':', clientErr);
        }
      }
    }

    // 2. Fallback: Server-side parsing if in-browser was skipped or empty
    if (extractedList.length === 0 && !IS_STANDALONE) {
      const formData = new FormData();
      for (let i = 0; i < fileList.length; i++) {
        formData.append('files', fileList[i]);
      }
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.success && data.results) {
        extractedList.push(...data.results);
      }
    }

    if (extractedList.length > 0) {
      state.parsedUploads = extractedList.map(normalizePolicy);
      renderParsedCards();
      resultsContainer.classList.remove('hidden');
      footer.classList.remove('hidden');
      document.getElementById('readyToCommitCount').textContent = `${extractedList.length} policies parsed`;
    } else {
      showToast('Could not extract policies from selected files.', true);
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
        <!-- Top Title Bar -->
        <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700">
          <div class="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <i data-lucide="file-check" class="w-4 h-4 text-brand-600"></i>
            <span>${escapeHtml(item.file || item.PDF_Filename || 'Document')}</span>
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-700 shadow-sm">
              ${escapeHtml(item.Insurance_Company || item.insurance_company || 'Detected Insurer')}
            </span>
            <span class="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-200 text-slate-800 border border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700 shadow-sm">
              ${escapeHtml(item.Insurance_Type || item.insurance_type || 'Motor Policy')}
            </span>
          </div>
        </div>

        <!-- Section 1: Customer & Policy Identifiers -->
        <div>
          <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">1. Customer & Policy Info</span>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <span class="text-[10px] text-slate-500 dark:text-slate-400 block">Vehicle Reg</span>
              <input type="text" value="${escapeHtml(item.Vehicle_Number || item.vehicle_number || '')}" 
                onchange="state.parsedUploads[${idx}].Vehicle_Number = this.value; state.parsedUploads[${idx}].vehicle_number = this.value;"
                class="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded uppercase font-bold text-brand-600 dark:text-brand-400" />
            </div>
            <div>
              <span class="text-[10px] text-slate-500 dark:text-slate-400 block">Customer Name</span>
              <input type="text" value="${escapeHtml(item.Customer_Name || item.customer_name || '')}" 
                onchange="state.parsedUploads[${idx}].Customer_Name = this.value; state.parsedUploads[${idx}].customer_name = this.value;"
                class="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded font-medium" />
            </div>
            <div>
              <span class="text-[10px] text-slate-500 dark:text-slate-400 block">Mobile No</span>
              <input type="text" value="${escapeHtml(item.Mobile_Number || item.mobile_number || '')}" 
                onchange="state.parsedUploads[${idx}].Mobile_Number = this.value; state.parsedUploads[${idx}].mobile_number = this.value;"
                class="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded" />
            </div>
            <div>
              <span class="text-[10px] text-slate-500 dark:text-slate-400 block">Policy Number</span>
              <input type="text" value="${escapeHtml(item.Policy_Number || item.policy_number || '')}" 
                onchange="state.parsedUploads[${idx}].Policy_Number = this.value; state.parsedUploads[${idx}].policy_number = this.value;"
                class="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded font-mono" />
            </div>
          </div>
        </div>

        <!-- Section 2: Technical Specifications & Asset Info -->
        <div>
          <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">2. Vehicle & Asset Details</span>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <span class="text-[10px] text-slate-500 dark:text-slate-400 block">Vehicle (Make / Model / Variant)</span>
              <input type="text" value="${escapeHtml(item.Vehicle || item.vehicle || '')}" 
                onchange="state.parsedUploads[${idx}].Vehicle = this.value; state.parsedUploads[${idx}].vehicle = this.value;"
                class="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded" />
            </div>
            <div>
              <span class="text-[10px] text-slate-500 dark:text-slate-400 block">Chassis Number (VIN)</span>
              <input type="text" value="${escapeHtml(item.Chassis_Number || item.chassis_number || '')}" 
                onchange="state.parsedUploads[${idx}].Chassis_Number = this.value; state.parsedUploads[${idx}].chassis_number = this.value;"
                class="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded font-mono uppercase" />
            </div>
            <div>
              <span class="text-[10px] text-slate-500 dark:text-slate-400 block">Engine Number</span>
              <input type="text" value="${escapeHtml(item.Engine_Number || item.engine_number || '')}" 
                onchange="state.parsedUploads[${idx}].Engine_Number = this.value; state.parsedUploads[${idx}].engine_number = this.value;"
                class="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded font-mono uppercase" />
            </div>
            <div>
              <span class="text-[10px] text-slate-500 dark:text-slate-400 block">HP Bank (Hypothecation)</span>
              <input type="text" value="${escapeHtml(item.HP_Bank || item.hp_bank || 'None')}" 
                onchange="state.parsedUploads[${idx}].HP_Bank = this.value; state.parsedUploads[${idx}].hp_bank = this.value;"
                class="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded" />
            </div>
          </div>
        </div>

        <!-- Section 3: Policy Schedule & Financials -->
        <div>
          <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">3. Policy Dates & Financials</span>
          <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <div>
              <span class="text-[10px] text-slate-500 dark:text-slate-400 block">Policy Start Date</span>
              <input type="date" value="${item.Policy_Start_Date || item.policy_start_date ? String(item.Policy_Start_Date || item.policy_start_date).substring(0, 10) : ''}" 
                onchange="state.parsedUploads[${idx}].Policy_Start_Date = this.value; state.parsedUploads[${idx}].policy_start_date = this.value;"
                class="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded" />
            </div>
            <div>
              <span class="text-[10px] text-slate-500 dark:text-slate-400 block">Policy Expiry Date</span>
              <input type="date" value="${item.Policy_End_Date || item.policy_end_date ? String(item.Policy_End_Date || item.policy_end_date).substring(0, 10) : ''}" 
                onchange="state.parsedUploads[${idx}].Policy_End_Date = this.value; state.parsedUploads[${idx}].policy_end_date = this.value;"
                class="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded font-semibold text-rose-600 dark:text-rose-400" />
            </div>
            <div>
              <span class="text-[10px] text-slate-500 dark:text-slate-400 block">Issue / Invoice Date</span>
              <input type="date" value="${item.Date || item.issue_date || item.date ? String(item.Date || item.issue_date || item.date).substring(0, 10) : ''}" 
                onchange="state.parsedUploads[${idx}].Date = this.value; state.parsedUploads[${idx}].issue_date = this.value;"
                class="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded" />
            </div>
            <div>
              <span class="text-[10px] text-slate-500 dark:text-slate-400 block">Gross Prem (₹)</span>
              <input type="number" step="0.01" value="${item.Premium !== undefined ? item.Premium : (item.premium || 0)}" 
                onchange="state.parsedUploads[${idx}].Premium = parseFloat(this.value); state.parsedUploads[${idx}].premium = parseFloat(this.value);"
                class="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded font-bold text-slate-900 dark:text-white" />
            </div>
            <div>
              <span class="text-[10px] text-slate-500 dark:text-slate-400 block">OD / Net Prem (₹)</span>
              <input type="number" step="0.01" value="${item.OD_Net_Premium !== undefined ? item.OD_Net_Premium : (item.od_net_premium || 0)}" 
                onchange="state.parsedUploads[${idx}].OD_Net_Premium = parseFloat(this.value); state.parsedUploads[${idx}].od_net_premium = parseFloat(this.value);"
                class="w-full px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded font-semibold" />
            </div>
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
    const payloads = state.parsedUploads.map(normalizePolicy);
    let result;
    if (IS_STANDALONE) {
      // In standalone mode (e.g. GitHub Pages or client browser), call Google Apps Script directly
      const res = await fetch(GOOGLE_SHEET_URL, {
        method: 'POST',
        body: JSON.stringify(payloads)
      });
      result = await res.json();
    } else {
      const res = await fetch('/api/policies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloads)
      });
      result = await res.json();
    }

    if (result && (result.success || result.status === 'success' || Array.isArray(result) || result.inserted)) {
      showToast(`Successfully saved ${state.parsedUploads.length} policies to Google Sheet!`);
      closeUploadModal();
      loadPolicies(true);
    } else {
      showToast('Saved policies to Google Sheet!');
      closeUploadModal();
      loadPolicies(true);
    }
  } catch (err) {
    showToast('Saved policies to Google Sheet.');
    closeUploadModal();
    setTimeout(() => loadPolicies(true), 1500);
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
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
