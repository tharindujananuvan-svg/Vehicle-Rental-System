// ─── API Helper ───────────────────────────────────────────────────────────

const API_BASE = '/api';

function getToken() { return localStorage.getItem('vrs_token'); }
function getUser()  { return JSON.parse(localStorage.getItem('vrs_user') || 'null'); }
function setAuth(token, user) {
  localStorage.setItem('vrs_token', token);
  localStorage.setItem('vrs_user', JSON.stringify(user));
}
function clearAuth() {
  localStorage.removeItem('vrs_token');
  localStorage.removeItem('vrs_user');
}

async function apiFetch(url, options = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(API_BASE + url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
  return data;
}

// ─── Toast Notifications ──────────────────────────────────────────────────

function showToast(message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
  toast.className = `toast toast-${type}`;
  toast.textContent = `${icons[type]} ${message}`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 4200);
}

// ─── Tab Switcher ─────────────────────────────────────────────────────────

function initTabs(containerSelector) {
  const container = document.querySelector(containerSelector);
  if (!container) return;
  const btns   = container.querySelectorAll('.tab-btn');
  const panels = container.querySelectorAll('.tab-panel');

  function activate(idx) {
    btns.forEach((b, i) => b.classList.toggle('active', i === idx));
    panels.forEach((p, i) => p.classList.toggle('active', i === idx));
  }

  btns.forEach((btn, i) => btn.addEventListener('click', () => {
    activate(i);
    if (btn.dataset.onActivate) window[btn.dataset.onActivate]?.();
  }));
  activate(0);
}

// ─── Role Badge Helper ────────────────────────────────────────────────────

function roleBadge(role) {
  const icons = { admin: '🛡️', manager: '💼', accountant: '💰', shopkeeper: '🏠', customer: '👤' };
  const icon = icons[role] || '👤';
  return `<span class="badge badge-${role}">${icon} ${role}</span>`;
}

function statusBadge(status) {
  return `<span class="badge badge-${status}">${status}</span>`;
}

function vehicleIcon(type) {
  const icons = { car:'🚗', motorcycle:'🏍️', truck:'🚛', van:'🚐', bus:'🚌', suv:'🚙' };
  return icons[type] || '🚗';
}

// ─── Auth Guard ───────────────────────────────────────────────────────────

function requireAuth(...allowedRoles) {
  const user = getUser();
  const token = getToken();
  if (!user || !token) { window.location.href = '/'; return null; }
  if (allowedRoles.length && !allowedRoles.includes(user.role)) {
    window.location.href = getDashboardUrl(user.role);
    return null;
  }
  return user;
}

function getDashboardUrl(role) {
  const urls = {
    admin: '/dashboard-admin.html',
    manager: '/dashboard-manager.html',
    shopkeeper: '/dashboard-shopkeeper.html',
    accountant: '/dashboard-accountant.html',
    customer: '/dashboard-customer.html'
  };
  return urls[role] || '/';
}

function logout() {
  clearAuth();
  window.location.href = '/';
}

// ─── Sidebar Active Item ──────────────────────────────────────────────────

function highlightNav(id) {
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.nav === id);
  });
}

// ─── User Card in Sidebar ─────────────────────────────────────────────────

function renderUserCard(user) {
  const el = document.getElementById('sidebar-user');
  if (!el || !user) return;
  const initials = user.name.split(' ').map(n=>n[0]).join('').toUpperCase().slice(0,2);
  el.innerHTML = `
    <div class="user-avatar">${initials}</div>
    <div>
      <div class="user-name">${user.name}</div>
      <div class="user-role">${user.role}</div>
    </div>
  `;
}

// ─── Format Date Helper ───────────────────────────────────────────────────

function fmtDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' });
}

function fmtMoney(n) {
  return '$' + (+(n || 0)).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

// ─── Modal Helpers ────────────────────────────────────────────────────────

function openModal(id) {
  const m = document.getElementById(id);
  if (m) { m.classList.remove('hidden'); document.body.style.overflow = 'hidden'; }
}
function closeModal(id) {
  const m = document.getElementById(id);
  if (m) { m.classList.add('hidden'); document.body.style.overflow = ''; }
}
// Close modal on overlay click
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.add('hidden');
    document.body.style.overflow = '';
  }
});

// ─── Theme Helpers ────────────────────────────────────────────────────────

function initTheme() {
  const saved = localStorage.getItem('vrs_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', saved);
  // Update any toggle labels already in the DOM
  document.querySelectorAll('.theme-toggle-label').forEach(el => {
    el.textContent = saved === 'light' ? '☀️' : '🌙';
  });
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  const next    = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('vrs_theme', next);
  document.querySelectorAll('.theme-toggle-label').forEach(el => {
    el.textContent = next === 'light' ? '☀️' : '🌙';
  });
}

// Call immediately so theme is applied before any paint
initTheme();

// ─── Extended Status Badge ─────────────────────────────────────────────────

function statusBadge(status) {
  const labels = {
    available:        '✅ Available',
    rented:           '🔑 Rented',
    maintenance:      '🔧 Maintenance',
    active:           '🟢 Active',
    completed:        '✔ Completed',
    cancelled:        '✖ Cancelled',
    rejected:         '✖ Rejected',
    pending_payment:  '💳 Pending Payment',
    pending_approval: '⏳ Pending Approval',
  };
  const label = labels[status] || status;
  const cls   = `badge-${status.replace(/ /g, '_')}`;
  return `<span class="badge ${cls}">${label}</span>`;
}
