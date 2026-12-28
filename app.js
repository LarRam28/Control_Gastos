/* ==========================================================================
   CONTROL DE GASTOS - LÓGICA PRINCIPAL (app.js)
   Secciones:
   1. Configuración Firebase e Inicialización
   2. Catálogo de Bancos de Costa Rica (SUGEF 2026) y Datos Base
   3. Estado Global y Utilidades
   4. Tema, Conectividad y Autenticación
   5. Sincronización en Tiempo Real (Firestore)
   6. Cálculos Financieros (Cuentas, Sobres y Mes)
   7. Renderizado de Vistas (Resumen, Movimientos, Presupuestos, Fijos, Sobres, Ajustes)
   8. Modales y Formularios CRUD
   9. Exportación, Respaldos JSON/CSV y Datos de Prueba
   ========================================================================== */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  EmailAuthProvider,
  reauthenticateWithCredential,
  deleteUser
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
  writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

/* --------------------------------------------------------------------------
   1. CONFIGURACIÓN FIREBASE E INICIALIZACIÓN
   -------------------------------------------------------------------------- */
const firebaseConfig = {
  apiKey: "AIzaSyB_g0Dz-g2z5TiXdJKDYLMmP8-yNTUmliY",
  authDomain: "control-gastos-19e47.firebaseapp.com",
  projectId: "control-gastos-19e47",
  storageBucket: "control-gastos-19e47.firebasestorage.app",
  messagingSenderId: "575392280661",
  appId: "1:575392280661:web:3e7ee8bfcd82c4b8e1a4dc"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
let db;
try {
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
  });
} catch (e) {
  db = getFirestore(app);
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

/* --------------------------------------------------------------------------
   2. CATÁLOGO DE BANCOS DE COSTA RICA (SUGEF) Y DATOS BASE
   -------------------------------------------------------------------------- */
const CR_BANKS = [
  // Bancos Públicos / Estatales
  { id: 'bcr', name: 'Banco de Costa Rica (BCR)', short: 'BCR', group: 'Bancos Estatales y Públicos', color: '#00529B', icon: '🏛️', isCash: false },
  { id: 'bn', name: 'Banco Nacional (BN)', short: 'BN', group: 'Bancos Estatales y Públicos', color: '#008752', icon: '🏛️', isCash: false },
  { id: 'bp', name: 'Banco Popular (BP)', short: 'BP', group: 'Bancos Estatales y Públicos', color: '#F58220', icon: '🏛️', isCash: false },

  // Bancos Privados activos
  { id: 'bac', name: 'BAC Credomatic', short: 'BAC', group: 'Bancos Privados', color: '#E31837', icon: '💳', isCash: false },
  { id: 'davivienda', name: 'Banco Davivienda', short: 'DAV', group: 'Bancos Privados', color: '#ED1C24', icon: '💳', isCash: false },
  { id: 'davibank', name: 'DAVIbank (antes Scotiabank)', short: 'DBK', group: 'Bancos Privados', color: '#C8102E', icon: '💳', isCash: false },
  { id: 'promerica', name: 'Banco Promerica', short: 'PRO', group: 'Bancos Privados', color: '#007A33', icon: '💳', isCash: false },
  { id: 'lafise', name: 'Banco Lafise', short: 'LAF', group: 'Bancos Privados', color: '#00704A', icon: '💳', isCash: false },
  { id: 'general', name: 'Banco General', short: 'BG', group: 'Bancos Privados', color: '#004B87', icon: '💳', isCash: false },
  { id: 'bct', name: 'Banco BCT', short: 'BCT', group: 'Bancos Privados', color: '#1D4ED8', icon: '💳', isCash: false },
  { id: 'improsa', name: 'Banco Improsa', short: 'IMP', group: 'Bancos Privados', color: '#0F766E', icon: '💳', isCash: false },
  { id: 'cathay', name: 'Banco Cathay', short: 'CAT', group: 'Bancos Privados', color: '#B91C1C', icon: '💳', isCash: false },
  { id: 'cmb', name: 'Banco CMB', short: 'CMB', group: 'Bancos Privados', color: '#475569', icon: '💳', isCash: false },

  // Cooperativas, Mutuales y Financieras
  { id: 'wink', name: 'Wink (Coopenae)', short: 'WINK', group: 'Cooperativas, Mutuales y Financieras', color: '#7C3AED', icon: '📱', isCash: false },
  { id: 'coopenae', name: 'Coopenae', short: 'CNAE', group: 'Cooperativas, Mutuales y Financieras', color: '#2563EB', icon: '🏦', isCash: false },
  { id: 'coopeande', name: 'Coopeande', short: 'CANDE', group: 'Cooperativas, Mutuales y Financieras', color: '#0284C7', icon: '🏦', isCash: false },
  { id: 'coopealianza', name: 'Coopealianza', short: 'CALI', group: 'Cooperativas, Mutuales y Financieras', color: '#15803D', icon: '🏦', isCash: false },
  { id: 'caja_ande', name: 'Caja de ANDE', short: 'ANDE', group: 'Cooperativas, Mutuales y Financieras', color: '#0369A1', icon: '🏦', isCash: false },
  { id: 'grupo_mutual', name: 'Grupo Mutual', short: 'GM', group: 'Cooperativas, Mutuales y Financieras', color: '#1E40AF', icon: '🏦', isCash: false },
  { id: 'mucap', name: 'Mucap (Mutual Cartago)', short: 'MUCAP', group: 'Cooperativas, Mutuales y Financieras', color: '#0D9488', icon: '🏦', isCash: false },
  { id: 'multimoney', name: 'Multimoney', short: 'MM', group: 'Cooperativas, Mutuales y Financieras', color: '#06B6D4', icon: '📱', isCash: false },

  // Efectivo y Otros
  { id: 'cash', name: 'Efectivo', short: 'EFEC', group: 'Efectivo y Otros', color: '#F59E0B', icon: '💵', isCash: true },
  { id: 'other', name: 'Otro banco / Cuenta', short: 'OTRO', group: 'Efectivo y Otros', color: '#64748B', icon: '🏦', isCash: false }
];

function getBankMeta(bankId) {
  return CR_BANKS.find((b) => b.id === bankId) || null;
}

function inferBankForAccount(acc) {
  if (acc?.bankId) return getBankMeta(acc.bankId);
  const name = (acc?.name || '').toLowerCase();
  if (name.includes('efectivo') || name.includes('cash')) return getBankMeta('cash');
  if (name.includes('bcr')) return getBankMeta('bcr');
  if (name.includes('bac')) return getBankMeta('bac');
  if (name.includes('nacional') || name === 'bn') return getBankMeta('bn');
  if (name.includes('popular')) return getBankMeta('bp');
  if (name.includes('davivienda')) return getBankMeta('davivienda');
  if (name.includes('davibank') || name.includes('scotia')) return getBankMeta('davibank');
  if (name.includes('promerica')) return getBankMeta('promerica');
  if (name.includes('wink')) return getBankMeta('wink');
  return null;
}

const DEFAULT_ACCOUNTS = [
  { id: 'acc_banco', name: 'Cuenta Bancaria', bankId: 'bcr', icon: '🏛️', color: '#00529B', initialBalance: 0, order: 1 },
  { id: 'acc_efectivo', name: 'Efectivo', bankId: 'cash', icon: '💵', color: '#F59E0B', initialBalance: 0, order: 2 }
];

const DEFAULT_CATEGORIES = [
  { id: 'cat_alim', name: 'Alimentación', type: 'expense', icon: '🍽️', color: '#f97316', budget: 0 },
  { id: 'cat_trans', name: 'Transporte', type: 'expense', icon: '🚌', color: '#38bdf8', budget: 0 },
  { id: 'cat_serv', name: 'Servicios / Vivienda', type: 'expense', icon: '🏠', color: '#8b5cf6', budget: 0 },
  { id: 'cat_salud', name: 'Salud y Deporte', type: 'expense', icon: '🏃', color: '#10b981', budget: 0 },
  { id: 'cat_salid', name: 'Salidas y Ocio', type: 'expense', icon: '🎉', color: '#ec4899', budget: 0 },
  { id: 'cat_comp', name: 'Compras personales', type: 'expense', icon: '🛍️', color: '#f43f5e', budget: 0 },
  { id: 'cat_susc', name: 'Suscripciones', type: 'expense', icon: '📺', color: '#6366f1', budget: 0 },
  { id: 'cat_est', name: 'Estudios / Trabajo', type: 'expense', icon: '💻', color: '#14b8a6', budget: 0 },
  { id: 'cat_ahor', name: 'Ahorro e Inversión', type: 'expense', icon: '📈', color: '#22c55e', budget: 0 },
  { id: 'cat_otros', name: 'Otros / Imprevistos', type: 'expense', icon: '📦', color: '#94a3b8', budget: 0 },
  { id: 'cat_ing_trab', name: 'Trabajo / Proyectos', type: 'income', icon: '💼', color: '#10b981', budget: 0 },
  { id: 'cat_ing_otr', name: 'Otros ingresos', type: 'income', icon: '💰', color: '#38bdf8', budget: 0 }
];

/* --------------------------------------------------------------------------
   3. ESTADO GLOBAL Y UTILIDADES
   -------------------------------------------------------------------------- */
const state = {
  user: null,
  view: 'dashboard',
  month: getCurrentMonth(),
  accounts: [],
  categories: [],
  transactions: [],
  fixedExpenses: [],
  envelopes: [], // Guardado en la colección 'goals' para 100% compatibilidad
  profile: {},
  unsubs: [],
  txFormType: 'expense',
  txSelectedAcc: '',
  txSelectedToAcc: '',
  txSelectedCat: '',
  envMoveDir: 'in',
  donutChart: null,
  barChart: null,
  authMode: 'login'
};

function $(id) { return document.getElementById(id); }

function getCurrentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function fmtCRC(n) {
  const num = Number(n || 0);
  const sign = num < 0 ? '-' : '';
  return sign + '₡' + Math.round(Math.abs(num)).toLocaleString('en-US');
}

function esc(str) {
  return String(str || '').replace(/[&<>"']/g, (m) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]
  ));
}

function formatMonthLabel(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('es-CR', { month: 'long', year: 'numeric' });
}

function shiftMonth(ym, delta) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatDateHeader(iso) {
  if (!iso) return 'Sin fecha';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (iso === todayISO()) {
    return 'Hoy · ' + dt.toLocaleDateString('es-CR', { day: 'numeric', month: 'short' });
  }
  return dt.toLocaleDateString('es-CR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function toast(msg, isErr = false) {
  const el = document.createElement('div');
  el.className = 'toast' + (isErr ? ' err' : '');
  el.textContent = msg;
  $('toast-wrap').appendChild(el);
  setTimeout(() => el.remove(), 3400);
}

function userCol(name) { return collection(db, 'users', state.user.uid, name); }
function userDoc(colName, docId) { return doc(db, 'users', state.user.uid, colName, docId); }

function populateBankSelect() {
  const select = $('acc-bank');
  const groups = {};
  CR_BANKS.forEach((b) => {
    if (!groups[b.group]) groups[b.group] = [];
    groups[b.group].push(b);
  });
  select.innerHTML = Object.entries(groups).map(([grp, banks]) => `
    <optgroup label="${esc(grp)}">
      ${banks.map((b) => `<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('')}
    </optgroup>
  `).join('');
}
populateBankSelect();

/* --------------------------------------------------------------------------
   4. TEMA, CONECTIVIDAD Y AUTENTICACIÓN
   -------------------------------------------------------------------------- */
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('cg_theme', theme);
  const meta = $('meta-theme-color');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0b1120' : '#f1f5f9');
  $('btn-theme-mobile').textContent = theme === 'dark' ? '☀️' : '🌙';
  $('btn-theme-desktop').textContent = theme === 'dark' ? '☀️ Claro' : '🌙 Oscuro';
  if (state.user && state.view === 'dashboard') renderCharts();
}
applyTheme(localStorage.getItem('cg_theme') || 'dark');
$('btn-theme-mobile').addEventListener('click', () => applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'));
$('btn-theme-desktop').addEventListener('click', () => applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'));

function updateSyncUI(mode) {
  const desktop = $('sync-status-desktop');
  const mobile = $('sync-status-mobile');
  let cls = 'dot', txtD = 'Sincronizado', txtM = 'En línea';
  if (!navigator.onLine || mode === 'offline') {
    cls = 'dot offline'; txtD = 'Sin conexión (local)'; txtM = 'Offline';
  } else if (mode === 'syncing') {
    cls = 'dot syncing'; txtD = 'Guardando...'; txtM = 'Sync...';
  }
  desktop.innerHTML = `<span class="${cls}"></span><span>${txtD}</span>`;
  mobile.innerHTML = `<span class="${cls}"></span><span>${txtM}</span>`;
}
window.addEventListener('online', () => { updateSyncUI('online'); toast('Conexión restablecida'); });
window.addEventListener('offline', () => { updateSyncUI('offline'); toast('Modo sin conexión: tus cambios se subirán al volver la señal'); });

function setAuthMode(mode) {
  state.authMode = mode;
  $('tab-login').classList.toggle('active', mode === 'login');
  $('tab-register').classList.toggle('active', mode === 'register');
  $('auth-submit').textContent = mode === 'login' ? 'Entrar' : 'Crear mi cuenta';
  $('auth-pass').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
  $('auth-error').classList.add('hidden');
  $('auth-info').classList.add('hidden');
}
$('tab-login').addEventListener('click', () => setAuthMode('login'));
$('tab-register').addEventListener('click', () => setAuthMode('register'));

function friendlyAuthError(code) {
  const map = {
    'auth/invalid-credential': 'Correo o contraseña incorrectos.',
    'auth/user-not-found': 'No existe una cuenta con ese correo. Toca "Crear cuenta".',
    'auth/wrong-password': 'Contraseña incorrecta.',
    'auth/email-already-in-use': 'Ese correo ya tiene cuenta. Toca "Iniciar sesión".',
    'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
    'auth/invalid-email': 'El formato del correo no es válido.',
    'auth/too-many-requests': 'Demasiados intentos. Espera un momento e intenta de nuevo.',
    'auth/operation-not-allowed': 'Activa "Correo electrónico/contraseña" en Firebase Authentication.',
    'auth/unauthorized-domain': 'Agrega este dominio en Firebase Authentication → Dominios autorizados.'
  };
  return map[code] || `Error de autenticación (${code || 'desconocido'}).`;
}

$('auth-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('auth-email').value.trim();
  const pass = $('auth-pass').value;
  $('auth-error').classList.add('hidden');
  $('auth-info').classList.add('hidden');
  $('auth-submit').disabled = true;
  try {
    if (state.authMode === 'login') {
      await signInWithEmailAndPassword(auth, email, pass);
    } else {
      await createUserWithEmailAndPassword(auth, email, pass);
      toast('¡Cuenta creada!');
    }
  } catch (err) {
    $('auth-error').textContent = friendlyAuthError(err.code);
    $('auth-error').classList.remove('hidden');
  } finally {
    $('auth-submit').disabled = false;
  }
});

$('btn-reset-pass').addEventListener('click', async () => {
  const email = $('auth-email').value.trim();
  $('auth-error').classList.add('hidden');
  $('auth-info').classList.add('hidden');
  if (!email) {
    $('auth-error').textContent = 'Escribe tu correo arriba primero para enviarte el enlace de recuperación.';
    $('auth-error').classList.remove('hidden');
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    $('auth-info').textContent = 'Te enviamos un correo para restablecer tu contraseña. Revisa también Spam.';
    $('auth-info').classList.remove('hidden');
  } catch (err) {
    $('auth-error').textContent = friendlyAuthError(err.code);
    $('auth-error').classList.remove('hidden');
  }
});

async function doLogout() {
  if (!confirm('¿Cerrar sesión en este dispositivo?')) return;
  detachListeners();
  await signOut(auth);
}
$('btn-logout-desktop').addEventListener('click', doLogout);
$('btn-logout-settings').addEventListener('click', doLogout);

/* --------------------------------------------------------------------------
   5. SINCRONIZACIÓN EN TIEMPO REAL (FIRESTORE)
   -------------------------------------------------------------------------- */
function detachListeners() {
  state.unsubs.forEach((u) => { try { u(); } catch (_) {} });
  state.unsubs = [];
}

async function ensureStarterData(uid) {
  const profileRef = doc(db, 'users', uid, 'meta', 'profile');
  const snap = await getDoc(profileRef);
  if (snap.exists()) return snap.data() || {};
  const batch = writeBatch(db);
  DEFAULT_ACCOUNTS.forEach((a) => {
    batch.set(doc(db, 'users', uid, 'accounts', a.id), {
      name: a.name, bankId: a.bankId, icon: a.icon, color: a.color, initialBalance: a.initialBalance, order: a.order
    });
  });
  DEFAULT_CATEGORIES.forEach((c) => {
    batch.set(doc(db, 'users', uid, 'categories', c.id), {
      name: c.name, type: c.type, icon: c.icon, color: c.color, budget: c.budget
    });
  });
  const starterProfile = { initialized: true, currency: 'CRC', tourCompleted: false, checklistDismissed: false, createdAt: Date.now() };
  batch.set(profileRef, starterProfile);
  await batch.commit();
  return starterProfile;
}

function attachListeners() {
  detachListeners();
  const handleSnapError = (err) => {
    console.error(err);
    toast(err.code === 'permission-denied'
      ? 'Permiso denegado en Firestore. Revisa las reglas publicadas.'
      : 'Error de sincronización: ' + err.message, true);
  };

  const bindCol = (name, onData) => {
    const unsub = onSnapshot(userCol(name), { includeMetadataChanges: true }, (snap) => {
      updateSyncUI(snap.metadata.hasPendingWrites ? 'syncing' : (navigator.onLine ? 'online' : 'offline'));
      onData(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      renderAll();
    }, handleSnapError);
    state.unsubs.push(unsub);
  };

  bindCol('accounts', (rows) => {
    state.accounts = rows.sort((a, b) => (a.order || 99) - (b.order || 99) || a.name.localeCompare(b.name));
  });
  bindCol('categories', (rows) => {
    state.categories = rows.sort((a, b) => a.name.localeCompare(b.name));
  });
  bindCol('transactions', (rows) => {
    state.transactions = rows.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0));
  });
  bindCol('fixedExpenses', (rows) => {
    state.fixedExpenses = rows.sort((a, b) => (a.dayOfMonth || 1) - (b.dayOfMonth || 1));
  });
  bindCol('goals', (rows) => {
    state.envelopes = rows.sort((a, b) => a.name.localeCompare(b.name));
  });
}

onAuthStateChanged(auth, async (user) => {
  $('splash').classList.add('hidden');
  if (!user) {
    state.user = null;
    state.profile = {};
    if (tourPendingTimer) { clearTimeout(tourPendingTimer); tourPendingTimer = null; }
    closeTour();
    detachListeners();
    $('app-shell').classList.add('hidden');
    $('auth-screen').classList.remove('hidden');
    return;
  }
  state.user = user;
  $('user-email-desktop').textContent = user.email;
  $('settings-email-sub').textContent = `Sesión activa: ${user.email}`;
  $('auth-screen').classList.add('hidden');
  $('app-shell').classList.remove('hidden');
  updateSyncUI(navigator.onLine ? 'online' : 'offline');
  try {
    state.profile = await ensureStarterData(user.uid);
  } catch (err) {
    console.error(err);
    state.profile = {};
  }
  attachListeners();
  updateNavTourBadges();
  setView('dashboard');
});

/* --------------------------------------------------------------------------
   6. CÁLCULOS FINANCIEROS Y NAVEGACIÓN
   -------------------------------------------------------------------------- */
const VIEW_TITLES = {
  dashboard: 'Inicio',
  transactions: 'Movimientos',
  budgets: 'Presupuestos',
  fixed: 'Gastos Fijos',
  envelopes: 'Sobres',
  accounts: 'Cuentas y Ajustes'
};

function setView(view) {
  if (tourActive) closeTour();
  state.view = view;
  $('view-title').textContent = VIEW_TITLES[view] || 'Inicio';
  document.querySelectorAll('.view-section').forEach((s) => s.classList.add('hidden'));
  $('view-' + view).classList.remove('hidden');
  document.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  $('month-picker').classList.toggle('hidden', view === 'accounts' || view === 'envelopes');
  renderAll();
  window.scrollTo({ top: 0, behavior: 'instant' });
  maybeAutoStartTour(view);
}
document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
document.querySelectorAll('[data-goto]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.goto)));

function updateMonthLabel() { $('month-label').textContent = formatMonthLabel(state.month); }
updateMonthLabel();
$('prev-month').addEventListener('click', () => { state.month = shiftMonth(state.month, -1); updateMonthLabel(); renderAll(); });
$('next-month').addEventListener('click', () => { state.month = shiftMonth(state.month, 1); updateMonthLabel(); renderAll(); });

function findAcc(id) { return state.accounts.find((a) => a.id === id); }
function findCat(id) { return state.categories.find((c) => c.id === id); }
function findEnv(id) { return state.envelopes.find((e) => e.id === id); }

function getAccountBalances() {
  const map = {};
  state.accounts.forEach((a) => { map[a.id] = Number(a.initialBalance || 0); });
  state.transactions.forEach((tx) => {
    const amt = Number(tx.amount || 0);
    if (tx.type === 'income' && map[tx.accountId] !== undefined) {
      map[tx.accountId] += amt;
    } else if (tx.type === 'expense' && map[tx.accountId] !== undefined) {
      map[tx.accountId] -= amt;
    } else if (tx.type === 'transfer') {
      if (map[tx.accountId] !== undefined) map[tx.accountId] -= amt;
      if (map[tx.toAccountId] !== undefined) map[tx.toAccountId] += amt;
    } else if (tx.type === 'envelope_in' && map[tx.accountId] !== undefined) {
      // Cargar sobre: sale del disponible en la cuenta hacia el sobre
      map[tx.accountId] -= amt;
    } else if (tx.type === 'envelope_out' && map[tx.accountId] !== undefined) {
      // Descargar sobre: regresa del sobre hacia la cuenta
      map[tx.accountId] += amt;
    }
  });
  return map;
}

function getEnvelopeBalances() {
  const map = {};
  state.envelopes.forEach((env) => {
    // Compatibilidad con registros viejos que usaban 'saved' en vez de 'initialAmount'
    const base = env.initialAmount !== undefined ? Number(env.initialAmount || 0) : Number(env.saved || 0);
    map[env.id] = base;
  });
  state.transactions.forEach((tx) => {
    const amt = Number(tx.amount || 0);
    if (tx.type === 'envelope_in' && map[tx.envelopeId] !== undefined) {
      map[tx.envelopeId] += amt;
    } else if (tx.type === 'envelope_out' && map[tx.envelopeId] !== undefined) {
      map[tx.envelopeId] -= amt;
    }
  });
  return map;
}

function getMonthTransactions(ym = state.month) {
  return state.transactions.filter((t) => (t.date || '').startsWith(ym));
}

function getAccountDisplayMeta(acc) {
  const bank = inferBankForAccount(acc);
  const color = acc?.color || bank?.color || '#10b981';
  const short = bank ? bank.short : null;
  const icon = bank?.isCash ? '💵' : (short || acc?.icon || '💳');
  const bankLabel = bank ? bank.name : 'Cuenta';
  return { color, short, icon, bankLabel, isCash: Boolean(bank?.isCash) };
}

/* --------------------------------------------------------------------------
   7. RENDERIZADO DE VISTAS
   -------------------------------------------------------------------------- */
function renderAll() {
  if (!state.user) return;
  if (state.view === 'dashboard') renderDashboard();
  else if (state.view === 'transactions') renderTransactionsView();
  else if (state.view === 'budgets') renderBudgetsView();
  else if (state.view === 'fixed') renderFixedView();
  else if (state.view === 'envelopes') renderEnvelopesView();
  else if (state.view === 'accounts') renderAccountsView();
}

// 7.1 RESUMEN (DASHBOARD)
function renderDashboard() {
  const accBalances = getAccountBalances();
  const envBalances = getEnvelopeBalances();
  const freeBalance = Object.values(accBalances).reduce((s, v) => s + v, 0);
  const totalEnvelopes = Object.values(envBalances).reduce((s, v) => s + v, 0);
  const totalBalance = freeBalance + totalEnvelopes;

  const monthTxs = getMonthTransactions();
  const mInc = monthTxs.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);
  const mExp = monthTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);
  const mNet = mInc - mExp;

  renderOnboardingChecklist();

  $('kpi-total').textContent = fmtCRC(totalBalance);
  $('kpi-total-sub').textContent = `Cuentas ${fmtCRC(freeBalance)} + Sobres ${fmtCRC(totalEnvelopes)}`;
  $('kpi-free').textContent = fmtCRC(freeBalance);
  $('kpi-free').className = 'kpi-value ' + (freeBalance >= 0 ? 'text-green' : 'text-red');
  $('kpi-free-sub').textContent = `Apartado en ${state.envelopes.length} sobre${state.envelopes.length === 1 ? '' : 's'}: ${fmtCRC(totalEnvelopes)}`;
  $('kpi-income').textContent = fmtCRC(mInc);
  $('kpi-net-sub').textContent = `Balance del mes: ${mNet >= 0 ? '+' : ''}${fmtCRC(mNet)}`;
  $('kpi-expense').textContent = fmtCRC(mExp);
  $('kpi-tx-count').textContent = `${monthTxs.length} movimiento${monthTxs.length === 1 ? '' : 's'}`;

  // Tarjetas de cuentas + tarjeta resumen de sobres
  const accCards = state.accounts.map((a) => {
    const bal = accBalances[a.id] || 0;
    const meta = getAccountDisplayMeta(a);
    const badgeContent = meta.short && !meta.isCash
      ? `<span style="font-size:0.74rem;font-weight:800;">${esc(meta.short)}</span>`
      : esc(meta.icon);
    return `
      <div class="acc-card">
        <div class="acc-left">
          <div class="acc-icon" style="background:${esc(meta.color)}24;color:${esc(meta.color)};">${badgeContent}</div>
          <div style="min-width:0;">
            <div class="acc-name">${esc(a.name)}</div>
            <div style="font-size:0.72rem;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(meta.bankLabel)}</div>
          </div>
        </div>
        <div class="acc-bal ${bal < 0 ? 'text-red' : ''}">${fmtCRC(bal)}</div>
      </div>
    `;
  }).join('');

  const envSummaryCard = state.envelopes.length > 0 ? `
    <div class="acc-card envelopes-summary" id="dash-env-card">
      <div class="acc-left">
        <div class="acc-icon" style="background:var(--purple-soft);color:var(--purple);">✉️</div>
        <div style="min-width:0;">
          <div class="acc-name">Sobres (${state.envelopes.length})</div>
          <div style="font-size:0.72rem;color:var(--text-muted);">Ver o mover apartados →</div>
        </div>
      </div>
      <div class="acc-bal text-purple">${fmtCRC(totalEnvelopes)}</div>
    </div>
  ` : '';

  $('dash-accounts').innerHTML = (accCards + envSummaryCard) || '<div class="empty-state">No hay cuentas configuradas.</div>';
  const envCard = $('dash-env-card');
  if (envCard) envCard.addEventListener('click', () => setView('envelopes'));

  const recent = monthTxs.slice(0, 6);
  $('dash-recent').innerHTML = recent.length
    ? recent.map(renderTxRowHTML).join('')
    : '<div class="empty-state"><div class="es-icon">✨</div>Aún no hay movimientos este mes. Toca <b>＋</b> para anotar el primero.</div>';
  bindTxRowClicks($('dash-recent'));

  renderCharts();
}

function renderCharts() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const textCol = isDark ? '#cbd5e1' : '#334155';
  const gridCol = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)';

  // Dona por categoría
  const monthExps = getMonthTransactions().filter((t) => t.type === 'expense');
  const byCat = {};
  monthExps.forEach((t) => { byCat[t.categoryId] = (byCat[t.categoryId] || 0) + Number(t.amount || 0); });
  const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);

  if (state.donutChart) { state.donutChart.destroy(); state.donutChart = null; }
  const donutWrap = $('donut-wrap');
  if (!entries.length) {
    donutWrap.innerHTML = '<div class="empty-state" style="padding-top:75px;"><div class="es-icon">🍩</div>Sin gastos registrados este mes</div>';
  } else {
    if (!$('chart-donut')) donutWrap.innerHTML = '<canvas id="chart-donut"></canvas>';
    const labels = entries.map(([id]) => { const c = findCat(id); return c ? `${c.icon} ${c.name}` : 'Otros'; });
    const values = entries.map(([, v]) => v);
    const colors = entries.map(([id], idx) => {
      const c = findCat(id);
      return c?.color || ['#10b981','#38bdf8','#f59e0b','#f43f5e','#a78bfa','#ec4899'][idx % 6];
    });
    const total = values.reduce((s, v) => s + v, 0);
    state.donutChart = new Chart($('chart-donut'), {
      type: 'doughnut',
      data: { labels, datasets: [{ data: values, backgroundColor: colors, borderWidth: 0, hoverOffset: 6 }] },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: '64%',
        plugins: {
          legend: { position: 'right', labels: { color: textCol, boxWidth: 11, font: { size: 11 } } },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const pct = total ? Math.round((ctx.raw / total) * 100) : 0;
                return ` ${fmtCRC(ctx.raw)} (${pct}%)`;
              }
            }
          }
        }
      }
    });
  }

  // Barras últimos 6 meses
  const months = [];
  for (let i = 5; i >= 0; i--) months.push(shiftMonth(state.month, -i));
  const incData = months.map((ym) => getMonthTransactions(ym).filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0));
  const expData = months.map((ym) => getMonthTransactions(ym).filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0));
  const mLabels = months.map((ym) => {
    const [y, m] = ym.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('es-CR', { month: 'short' }).replace('.', '');
  });

  if (state.barChart) { state.barChart.destroy(); state.barChart = null; }
  state.barChart = new Chart($('chart-bars'), {
    type: 'bar',
    data: {
      labels: mLabels,
      datasets: [
        { label: 'Ingresos', data: incData, backgroundColor: '#10b981', borderRadius: 6, maxBarThickness: 24 },
        { label: 'Gastos', data: expData, backgroundColor: '#f43f5e', borderRadius: 6, maxBarThickness: 24 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        x: { ticks: { color: textCol }, grid: { display: false } },
        y: {
          ticks: {
            color: textCol,
            callback: (v) => v >= 1000 ? '₡' + Math.round(v / 1000) + 'k' : '₡' + v
          },
          grid: { color: gridCol }
        }
      },
      plugins: {
        legend: { labels: { color: textCol, boxWidth: 11 } },
        tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${fmtCRC(ctx.raw)}` } }
      }
    }
  });
}

function renderTxRowHTML(tx) {
  const acc = findAcc(tx.accountId);
  const toAcc = findAcc(tx.toAccountId);
  const cat = findCat(tx.categoryId);
  const env = findEnv(tx.envelopeId);
  const accName = acc?.name || 'Cuenta anterior';
  const toAccName = toAcc?.name || 'Cuenta anterior';
  const envName = env?.name || 'Sobre';

  let icon = '💸', title = 'Movimiento', sub = accName, amtClass = '', sign = '';
  if (tx.type === 'expense') {
    icon = cat?.icon || '💸';
    title = tx.note || cat?.name || 'Gasto';
    sub = `${cat?.name || 'Sin categoría'} · ${accName}`;
    amtClass = 'text-red'; sign = '-';
  } else if (tx.type === 'income') {
    icon = cat?.icon || '💰';
    title = tx.note || cat?.name || 'Ingreso';
    sub = `${cat?.name || 'Ingreso'} · ${accName}`;
    amtClass = 'text-green'; sign = '+';
  } else if (tx.type === 'envelope_in') {
    icon = env?.icon || '✉️';
    title = tx.note || `Cargar sobre: ${envName}`;
    sub = `${accName} → Sobre ${envName}`;
    amtClass = 'text-purple'; sign = '';
  } else if (tx.type === 'envelope_out') {
    icon = env?.icon || '📤';
    title = tx.note || `Descargar sobre: ${envName}`;
    sub = `Sobre ${envName} → ${accName}`;
    amtClass = 'text-blue'; sign = '';
  } else {
    icon = '🔄';
    title = tx.note || 'Transferencia';
    sub = `${accName} → ${toAccName}`;
    amtClass = 'text-blue'; sign = '';
  }

  return `
    <div class="tx-item" data-tx-id="${esc(tx.id)}">
      <div class="tx-left">
        <div class="tx-cat-icon">${esc(icon)}</div>
        <div class="tx-info">
          <div class="tx-title">${esc(title)}</div>
          <div class="tx-meta">${esc(sub)}</div>
        </div>
      </div>
      <div class="tx-right">
        <div class="tx-amount ${amtClass}">${sign}${fmtCRC(tx.amount)}</div>
        <div class="tx-meta">${esc(tx.date || '')}</div>
      </div>
    </div>
  `;
}

function bindTxRowClicks(container) {
  container.querySelectorAll('[data-tx-id]').forEach((el) => {
    el.addEventListener('click', () => {
      const tx = state.transactions.find((t) => t.id === el.dataset.txId);
      if (!tx) return;
      if (tx.type === 'envelope_in' || tx.type === 'envelope_out') {
        openEnvMoveModal({ editTx: tx });
      } else {
        openTxModal(tx.id);
      }
    });
  });
}

// 7.2 MOVIMIENTOS
function populateTxFilters() {
  const fAcc = $('f-account');
  const prevAcc = fAcc.value;
  fAcc.innerHTML = '<option value="all">Todas las cuentas</option>' +
    state.accounts.map((a) => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('');
  if ([...fAcc.options].some((o) => o.value === prevAcc)) fAcc.value = prevAcc;

  const fCat = $('f-category');
  const prevCat = fCat.value;
  fCat.innerHTML = '<option value="all">Todas las categorías</option>' +
    state.categories.map((c) => `<option value="${esc(c.id)}">${esc(c.icon)} ${esc(c.name)}</option>`).join('');
  if ([...fCat.options].some((o) => o.value === prevCat)) fCat.value = prevCat;
}

function renderTransactionsView() {
  populateTxFilters();
  const q = $('f-search').value.trim().toLowerCase();
  const ft = $('f-type').value;
  const fa = $('f-account').value;
  const fc = $('f-category').value;

  let list = getMonthTransactions();
  if (ft === 'envelopes') list = list.filter((t) => t.type === 'envelope_in' || t.type === 'envelope_out');
  else if (ft !== 'all') list = list.filter((t) => t.type === ft);
  if (fa !== 'all') list = list.filter((t) => t.accountId === fa || t.toAccountId === fa);
  if (fc !== 'all') list = list.filter((t) => t.categoryId === fc);
  if (q) {
    list = list.filter((t) => {
      const cat = findCat(t.categoryId)?.name || '';
      const acc = findAcc(t.accountId)?.name || '';
      const env = findEnv(t.envelopeId)?.name || '';
      return `${t.note || ''} ${cat} ${acc} ${env}`.toLowerCase().includes(q);
    });
  }

  const container = $('tx-list-container');
  if (!list.length) {
    container.innerHTML = '<div class="card empty-state"><div class="es-icon">🧾</div>No hay movimientos que coincidan con estos filtros en este mes.</div>';
    return;
  }

  const groups = {};
  list.forEach((tx) => {
    const d = tx.date || 'Sin fecha';
    if (!groups[d]) groups[d] = [];
    groups[d].push(tx);
  });

  container.innerHTML = Object.keys(groups).sort((a, b) => b.localeCompare(a)).map((dateKey) => `
    <div class="date-group-title">${esc(formatDateHeader(dateKey))}</div>
    ${groups[dateKey].map(renderTxRowHTML).join('')}
  `).join('');
  bindTxRowClicks(container);
}
['f-search', 'f-type', 'f-account', 'f-category'].forEach((id) => {
  $(id).addEventListener('input', renderTransactionsView);
  $(id).addEventListener('change', renderTransactionsView);
});

// 7.3 PRESUPUESTOS
function renderBudgetsView() {
  const expCats = state.categories.filter((c) => c.type === 'expense');
  const monthExps = getMonthTransactions().filter((t) => t.type === 'expense');
  const spentByCat = {};
  monthExps.forEach((t) => { spentByCat[t.categoryId] = (spentByCat[t.categoryId] || 0) + Number(t.amount || 0); });

  let totalBudget = 0, totalSpentBudgeted = 0;
  expCats.forEach((c) => {
    const lim = Number(c.budget || 0);
    if (lim > 0) { totalBudget += lim; totalSpentBudgeted += (spentByCat[c.id] || 0); }
  });

  const pct = totalBudget > 0 ? Math.round((totalSpentBudgeted / totalBudget) * 100) : 0;
  const barColor = pct >= 100 ? 'var(--danger)' : (pct >= 75 ? 'var(--warning)' : 'var(--primary)');
  $('budget-total-bar').style.width = Math.min(100, pct) + '%';
  $('budget-total-bar').style.background = barColor;
  $('budget-pct-badge').textContent = pct + '%';
  $('budget-pct-badge').className = 'badge ' + (pct >= 100 ? 'badge-red' : (pct >= 75 ? 'badge-amber' : 'badge-green'));
  $('budget-spent-lbl').textContent = `Gastado (en categorías con límite): ${fmtCRC(totalSpentBudgeted)}`;
  $('budget-limit-lbl').textContent = `Presupuestado: ${fmtCRC(totalBudget)}`;

  const listEl = $('budgets-list');
  listEl.innerHTML = expCats.map((c) => {
    const spent = spentByCat[c.id] || 0;
    const lim = Number(c.budget || 0);
    const cpct = lim > 0 ? Math.round((spent / lim) * 100) : 0;
    const col = lim === 0 ? 'var(--info)' : (cpct >= 100 ? 'var(--danger)' : (cpct >= 75 ? 'var(--warning)' : 'var(--primary)'));
    const rem = lim - spent;
    const statusTxt = lim === 0
      ? 'Sin tope definido'
      : (rem >= 0 ? `Quedan ${fmtCRC(rem)} (${cpct}%)` : `Excedido por ${fmtCRC(Math.abs(rem))} (${cpct}%)`);
    return `
      <div class="budget-row" data-budget-cat="${esc(c.id)}">
        <div class="budget-top">
          <div class="budget-name"><span>${esc(c.icon)}</span><span>${esc(c.name)}</span></div>
          <button type="button" class="btn btn-secondary btn-sm">${lim > 0 ? fmtCRC(lim) : 'Definir tope'}</button>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${lim > 0 ? Math.min(100, cpct) : (spent > 0 ? 100 : 0)}%;background:${col};opacity:${lim === 0 ? 0.35 : 1};"></div>
        </div>
        <div class="budget-bottom">
          <span>Gastado: <b>${fmtCRC(spent)}</b></span>
          <span class="${lim > 0 && rem < 0 ? 'text-red' : ''}">${statusTxt}</span>
        </div>
      </div>
    `;
  }).join('') || '<div class="empty-state">No hay categorías de gasto.</div>';

  listEl.querySelectorAll('[data-budget-cat]').forEach((el) => {
    el.addEventListener('click', () => {
      const cat = findCat(el.dataset.budgetCat);
      if (!cat) return;
      $('budget-edit-id').value = cat.id;
      $('budget-edit-title').textContent = `Tope: ${cat.icon} ${cat.name}`;
      $('budget-edit-amount').value = Number(cat.budget || 0);
      openModal('modal-budget-edit');
    });
  });
}

// 7.4 GASTOS FIJOS
function renderFixedView() {
  const total = state.fixedExpenses.reduce((s, f) => s + Number(f.amount || 0), 0);
  const paidCount = state.fixedExpenses.filter((f) => f.lastPaidMonth === state.month).length;
  $('fixed-summary-sub').textContent = `Total mensual estimado: ${fmtCRC(total)} · Pagados este mes: ${paidCount}/${state.fixedExpenses.length}`;

  const el = $('fixed-list');
  if (!state.fixedExpenses.length) {
    el.innerHTML = '<div class="card empty-state" style="grid-column:1/-1;"><div class="es-icon">🔁</div>Aún no tienes gastos fijos. Agrega alquiler, internet, suscripciones o pagos mensuales para registrarlos en 1 clic.</div>';
    return;
  }

  el.innerHTML = state.fixedExpenses.map((f) => {
    const cat = findCat(f.categoryId);
    const acc = findAcc(f.accountId);
    const isPaid = f.lastPaidMonth === state.month;
    return `
      <div class="item-card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
          <div>
            <div style="font-weight:800;font-size:1rem;">${esc(cat?.icon || '🔁')} ${esc(f.name)}</div>
            <div style="font-size:0.78rem;color:var(--text-muted);margin-top:2px;">Día ${f.dayOfMonth || 1} · ${esc(acc?.name || 'Cuenta')}</div>
          </div>
          <span class="badge ${isPaid ? 'badge-green' : 'badge-amber'}">${isPaid ? 'Pagado ✓' : 'Pendiente'}</span>
        </div>
        <div style="font-size:1.35rem;font-weight:800;">${fmtCRC(f.amount)}</div>
        <div class="item-actions">
          <button class="btn ${isPaid ? 'btn-secondary' : 'btn-primary'} btn-sm" data-pay-fixed="${esc(f.id)}" style="flex:1;">
            ${isPaid ? 'Registrar otro pago' : '✓ Pagar ahora'}
          </button>
          <button class="btn btn-secondary btn-sm" data-edit-fixed="${esc(f.id)}">Editar</button>
        </div>
      </div>
    `;
  }).join('');

  el.querySelectorAll('[data-pay-fixed]').forEach((b) => b.addEventListener('click', () => payFixedExpense(b.dataset.payFixed)));
  el.querySelectorAll('[data-edit-fixed]').forEach((b) => b.addEventListener('click', () => openFixedModal(b.dataset.editFixed)));
}

async function payFixedExpense(id) {
  const f = state.fixedExpenses.find((x) => x.id === id);
  if (!f) return;
  const customStr = prompt(`Confirmar pago de "${f.name}" en colones:`, String(f.amount));
  if (customStr === null) return;
  const amt = Math.round(Number(customStr));
  if (!amt || amt <= 0) { toast('Monto inválido', true); return; }

  const today = todayISO();
  const payDate = today.startsWith(state.month)
    ? today
    : `${state.month}-${String(Math.min(28, Number(f.dayOfMonth || 1))).padStart(2, '0')}`;

  try {
    await addDoc(userCol('transactions'), {
      type: 'expense',
      amount: amt,
      categoryId: f.categoryId,
      accountId: f.accountId,
      toAccountId: '',
      date: payDate,
      note: `${f.name} (Fijo)`,
      createdAt: Date.now()
    });
    await updateDoc(userDoc('fixedExpenses', f.id), { lastPaidMonth: state.month });
    toast(`Pago registrado: ${f.name}`);
  } catch (err) { toast('Error al registrar pago', true); }
}

// 7.5 SOBRES (APARTADOS REALES VINCULADOS A CUENTA)
function renderEnvelopesView() {
  const envBalances = getEnvelopeBalances();
  const totalInEnvelopes = Object.values(envBalances).reduce((s, v) => s + v, 0);
  $('envelopes-summary-sub').textContent = `Total apartado en ${state.envelopes.length} sobre${state.envelopes.length === 1 ? '' : 's'}: ${fmtCRC(totalInEnvelopes)} · Cargar/descargar actualiza tu cuenta y Movimientos`;

  const el = $('envelopes-list');
  if (!state.envelopes.length) {
    el.innerHTML = '<div class="card empty-state" style="grid-column:1/-1;"><div class="es-icon">✉️</div>Crea tus sobres (ej. Gastos fijos, Ahorro, Emergencias) igual que en el banco. Al cargar o descargar un sobre, se ajusta tu cuenta disponible y queda el registro en Movimientos.</div>';
    return;
  }

  el.innerHTML = state.envelopes.map((env) => {
    const bal = envBalances[env.id] || 0;
    const target = Number(env.target || 0);
    const linkedAcc = findAcc(env.bankAccountId);
    const accMeta = linkedAcc ? getAccountDisplayMeta(linkedAcc) : null;
    const bankPill = linkedAcc
      ? `<span class="badge badge-blue" style="background:${esc(accMeta.color)}22;color:${esc(accMeta.color)};">${esc(accMeta.short || linkedAcc.name)}</span>`
      : '';

    let progressBlock = '<div style="font-size:0.78rem;color:var(--text-muted);">Sobre de apartado sin meta fija</div>';
    if (target > 0) {
      const pct = Math.max(0, Math.min(100, Math.round((bal / target) * 100)));
      progressBlock = `
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%;background:${esc(env.color || '#a78bfa')};"></div></div>
        <div style="display:flex;justify-content:space-between;font-size:0.76rem;color:var(--text-muted);">
          <span>Meta: ${fmtCRC(target)} (${pct}%)</span>
          <span>${bal >= target ? '¡Alcanzada! 🎉' : `Faltan ${fmtCRC(target - bal)}`}</span>
        </div>
      `;
    }

    return `
      <div class="item-card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
          <div style="font-weight:800;font-size:1rem;">${esc(env.icon || '✉️')} ${esc(env.name)}</div>
          ${bankPill}
        </div>
        <div>
          <div style="font-size:1.38rem;font-weight:800;${bal < 0 ? 'color:var(--danger);' : ''}">${fmtCRC(bal)}</div>
          ${progressBlock}
        </div>
        <div class="item-actions">
          <button class="btn btn-primary btn-sm" data-env-in="${esc(env.id)}" style="flex:1;">＋ Cargar</button>
          <button class="btn btn-secondary btn-sm" data-env-out="${esc(env.id)}" style="flex:1;">－ Descargar</button>
          <button class="btn btn-secondary btn-sm" data-env-edit="${esc(env.id)}" title="Editar sobre">✏️</button>
        </div>
      </div>
    `;
  }).join('');

  el.querySelectorAll('[data-env-in]').forEach((b) => b.addEventListener('click', () => openEnvMoveModal({ envId: b.dataset.envIn, dir: 'in' })));
  el.querySelectorAll('[data-env-out]').forEach((b) => b.addEventListener('click', () => openEnvMoveModal({ envId: b.dataset.envOut, dir: 'out' })));
  el.querySelectorAll('[data-env-edit]').forEach((b) => b.addEventListener('click', () => openEnvelopeModal(b.dataset.envEdit)));
}

// 7.6 CUENTAS Y AJUSTES
function renderAccountsView() {
  const balances = getAccountBalances();
  $('accounts-manage-list').innerHTML = state.accounts.map((a) => {
    const meta = getAccountDisplayMeta(a);
    const badgeContent = meta.short && !meta.isCash
      ? `<span style="font-size:0.74rem;font-weight:800;">${esc(meta.short)}</span>`
      : esc(meta.icon);
    return `
      <div class="item-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            <div class="acc-icon" style="background:${esc(meta.color)}24;color:${esc(meta.color)};">${badgeContent}</div>
            <div style="min-width:0;">
              <div style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(a.name)}</div>
              <div style="font-size:0.74rem;color:var(--text-muted);">${esc(meta.bankLabel)} · Inicial: ${fmtCRC(a.initialBalance)}</div>
            </div>
          </div>
          <button class="btn btn-secondary btn-sm" data-edit-acc="${esc(a.id)}">Editar</button>
        </div>
        <div style="font-size:1.3rem;font-weight:800;">${fmtCRC(balances[a.id] || 0)}</div>
      </div>
    `;
  }).join('');

  $('accounts-manage-list').querySelectorAll('[data-edit-acc]').forEach((b) => {
    b.addEventListener('click', () => openAccModal(b.dataset.editAcc));
  });

  const expCats = state.categories.filter((c) => c.type === 'expense');
  const incCats = state.categories.filter((c) => c.type === 'income');
  const chipHTML = (c) => `
    <button type="button" class="chip" data-edit-cat="${esc(c.id)}">
      <span>${esc(c.icon)}</span><span>${esc(c.name)}</span>
    </button>
  `;
  $('categories-manage-list').innerHTML = `
    <div style="margin-bottom:12px;">
      <div style="font-size:0.78rem;font-weight:700;color:var(--text-muted);margin-bottom:8px;">GASTOS</div>
      <div class="chip-grid">${expCats.map(chipHTML).join('')}</div>
    </div>
    <div>
      <div style="font-size:0.78rem;font-weight:700;color:var(--text-muted);margin-bottom:8px;">INGRESOS</div>
      <div class="chip-grid">${incCats.map(chipHTML).join('')}</div>
    </div>
  `;
  $('categories-manage-list').querySelectorAll('[data-edit-cat]').forEach((b) => {
    b.addEventListener('click', () => openCatModal(b.dataset.editCat));
  });
}

/* --------------------------------------------------------------------------
   8. MODALES Y FORMULARIOS CRUD
   -------------------------------------------------------------------------- */
function openModal(id) { $(id).classList.remove('hidden'); }
function closeModal(id) { $(id).classList.add('hidden'); }
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closeModal(b.dataset.close)));
document.querySelectorAll('.modal-backdrop').forEach((bg) => {
  bg.addEventListener('click', (e) => { if (e.target === bg) bg.classList.add('hidden'); });
});

// 8.1 MODAL MOVIMIENTO (Gasto / Ingreso / Transferencia)
function setTxFormType(type) {
  state.txFormType = type;
  document.querySelectorAll('#modal-tx .type-btn').forEach((b) => b.classList.toggle('active', b.dataset.type === type));
  $('tx-cat-group').classList.toggle('hidden', type === 'transfer');
  $('tx-to-acc-group').classList.toggle('hidden', type !== 'transfer');
  $('tx-acc-label').textContent = type === 'transfer' ? 'Cuenta origen' : 'Cuenta / Banco';
  renderTxChips();
}
document.querySelectorAll('#modal-tx .type-btn').forEach((b) => b.addEventListener('click', () => setTxFormType(b.dataset.type)));

function renderTxChips() {
  if (!state.accounts.some((a) => a.id === state.txSelectedAcc)) state.txSelectedAcc = state.accounts[0]?.id || '';
  if (!state.accounts.some((a) => a.id === state.txSelectedToAcc) || state.txSelectedToAcc === state.txSelectedAcc) {
    state.txSelectedToAcc = (state.accounts.find((a) => a.id !== state.txSelectedAcc) || state.accounts[0])?.id || '';
  }

  const accChip = (a, selected, attr) => {
    const meta = getAccountDisplayMeta(a);
    const prefix = meta.short && !meta.isCash ? `[${meta.short}]` : meta.icon;
    return `<button type="button" class="chip ${selected ? 'selected' : ''}" ${attr}="${esc(a.id)}"><span>${esc(prefix)}</span><span>${esc(a.name)}</span></button>`;
  };

  $('tx-account-chips').innerHTML = state.accounts.map((a) => accChip(a, a.id === state.txSelectedAcc, 'data-pick-acc')).join('');
  $('tx-account-chips').querySelectorAll('[data-pick-acc]').forEach((b) => {
    b.addEventListener('click', () => { state.txSelectedAcc = b.dataset.pickAcc; renderTxChips(); });
  });

  $('tx-to-account-chips').innerHTML = state.accounts.map((a) => accChip(a, a.id === state.txSelectedToAcc, 'data-pick-to')).join('');
  $('tx-to-account-chips').querySelectorAll('[data-pick-to]').forEach((b) => {
    b.addEventListener('click', () => { state.txSelectedToAcc = b.dataset.pickTo; renderTxChips(); });
  });

  const cats = state.categories.filter((c) => c.type === (state.txFormType === 'income' ? 'income' : 'expense'));
  if (!cats.some((c) => c.id === state.txSelectedCat)) state.txSelectedCat = cats[0]?.id || '';
  $('tx-category-chips').innerHTML = cats.map((c) => `
    <button type="button" class="chip ${c.id === state.txSelectedCat ? 'selected' : ''}" data-pick-cat="${esc(c.id)}">
      <span>${esc(c.icon)}</span><span>${esc(c.name)}</span>
    </button>
  `).join('');
  $('tx-category-chips').querySelectorAll('[data-pick-cat]').forEach((b) => {
    b.addEventListener('click', () => { state.txSelectedCat = b.dataset.pickCat; renderTxChips(); });
  });
}

function openTxModal(editId = null) {
  if (!state.accounts.length) { toast('Crea al menos una cuenta primero', true); return; }
  const tx = editId ? state.transactions.find((t) => t.id === editId) : null;
  $('tx-id').value = tx ? tx.id : '';
  $('modal-tx-title').textContent = tx ? 'Editar movimiento' : 'Nuevo movimiento';
  $('btn-tx-delete').classList.toggle('hidden', !tx);
  $('tx-amount').value = tx ? tx.amount : '';
  $('tx-date').value = tx ? tx.date : todayISO();
  $('tx-note').value = tx ? (tx.note || '') : '';
  state.txSelectedAcc = tx ? tx.accountId : (state.accounts[0]?.id || '');
  state.txSelectedToAcc = tx ? (tx.toAccountId || '') : (state.accounts[1]?.id || state.accounts[0]?.id || '');
  state.txSelectedCat = tx ? (tx.categoryId || '') : '';
  setTxFormType(tx ? tx.type : 'expense');
  openModal('modal-tx');
  if (!tx) setTimeout(() => $('tx-amount').focus(), 60);
}
$('fab-add').addEventListener('click', () => openTxModal());
$('btn-new-desktop').addEventListener('click', () => openTxModal());

$('form-tx').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = $('tx-id').value;
  const amount = Math.round(Number($('tx-amount').value || 0));
  const date = $('tx-date').value;
  const note = $('tx-note').value.trim();
  if (amount <= 0) { toast('Ingresa un monto mayor a 0', true); return; }
  if (state.txFormType === 'transfer' && state.txSelectedAcc === state.txSelectedToAcc) {
    toast('Elige dos cuentas distintas para transferir', true);
    return;
  }

  const payload = {
    type: state.txFormType,
    amount,
    accountId: state.txSelectedAcc,
    toAccountId: state.txFormType === 'transfer' ? state.txSelectedToAcc : '',
    categoryId: state.txFormType === 'transfer' ? '' : state.txSelectedCat,
    date,
    note
  };

  closeModal('modal-tx');
  try {
    if (id) {
      await updateDoc(userDoc('transactions', id), payload);
      toast('Movimiento actualizado');
    } else {
      payload.createdAt = Date.now();
      await addDoc(userCol('transactions'), payload);
      toast('Guardado al instante');
    }
  } catch (err) { toast('No se pudo guardar: ' + err.message, true); }
});

$('btn-tx-delete').addEventListener('click', async () => {
  const id = $('tx-id').value;
  if (!id || !confirm('¿Eliminar este movimiento?')) return;
  closeModal('modal-tx');
  try {
    await deleteDoc(userDoc('transactions', id));
    toast('Movimiento eliminado');
  } catch (err) { toast('Error al eliminar', true); }
});

// 8.2 MODAL CUENTA / BANCO
$('acc-bank').addEventListener('change', () => {
  const bank = getBankMeta($('acc-bank').value);
  if (!bank) return;
  $('acc-color').value = bank.color;
  const currentName = $('acc-name').value.trim();
  const isDefaultLike = !currentName || CR_BANKS.some((b) => currentName === b.name || currentName === `Cuenta ${b.short}` || currentName === 'Cuenta Bancaria');
  if (isDefaultLike) {
    $('acc-name').value = bank.isCash ? 'Efectivo' : (bank.id === 'other' ? 'Cuenta Bancaria' : `Cuenta ${bank.short}`);
  }
});

function openAccModal(editId = null) {
  const a = editId ? findAcc(editId) : null;
  const inferred = a ? inferBankForAccount(a) : getBankMeta('bcr');
  $('acc-id').value = a ? a.id : '';
  $('modal-acc-title').textContent = a ? 'Editar cuenta' : 'Nueva cuenta';
  $('btn-acc-delete').classList.toggle('hidden', !a || state.accounts.length <= 1);
  $('acc-bank').value = a?.bankId || inferred?.id || 'other';
  $('acc-name').value = a ? a.name : '';
  $('acc-initial').value = a ? Number(a.initialBalance || 0) : 0;
  $('acc-color').value = a?.color || inferred?.color || '#00529B';
  openModal('modal-acc');
}
$('btn-add-account').addEventListener('click', () => openAccModal());

$('form-acc').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = $('acc-id').value;
  const bankId = $('acc-bank').value;
  const bank = getBankMeta(bankId);
  const payload = {
    name: $('acc-name').value.trim(),
    bankId,
    icon: bank?.icon || '🏦',
    color: $('acc-color').value,
    initialBalance: Math.round(Number($('acc-initial').value || 0))
  };
  closeModal('modal-acc');
  try {
    if (id) await updateDoc(userDoc('accounts', id), payload);
    else { payload.order = state.accounts.length + 1; await addDoc(userCol('accounts'), payload); }
    saveProfileFlags({ accountEdited: true });
    toast('Cuenta guardada');
  } catch (err) { toast('Error al guardar cuenta', true); }
});

$('btn-acc-delete').addEventListener('click', async () => {
  const id = $('acc-id').value;
  if (!id || !confirm('¿Eliminar esta cuenta? Los movimientos pasados quedarán guardados en el historial.')) return;
  closeModal('modal-acc');
  await deleteDoc(userDoc('accounts', id));
  toast('Cuenta eliminada');
});

// 8.3 MODAL CATEGORÍA
function openCatModal(editId = null) {
  const c = editId ? findCat(editId) : null;
  $('cat-id').value = c ? c.id : '';
  $('modal-cat-title').textContent = c ? 'Editar categoría' : 'Nueva categoría';
  $('btn-cat-delete').classList.toggle('hidden', !c);
  $('cat-name').value = c ? c.name : '';
  $('cat-type').value = c ? c.type : 'expense';
  $('cat-icon').value = c ? (c.icon || '🏷️') : '🏷️';
  $('cat-budget').value = c ? Number(c.budget || 0) : 0;
  $('cat-color').value = c ? (c.color || '#38bdf8') : '#38bdf8';
  openModal('modal-cat');
}
$('btn-add-category').addEventListener('click', () => openCatModal());

$('form-cat').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = $('cat-id').value;
  const payload = {
    name: $('cat-name').value.trim(),
    type: $('cat-type').value,
    icon: $('cat-icon').value.trim() || '🏷️',
    budget: Math.max(0, Math.round(Number($('cat-budget').value || 0))),
    color: $('cat-color').value
  };
  closeModal('modal-cat');
  try {
    if (id) await updateDoc(userDoc('categories', id), payload);
    else await addDoc(userCol('categories'), payload);
    toast('Categoría guardada');
  } catch (err) { toast('Error al guardar categoría', true); }
});

$('btn-cat-delete').addEventListener('click', async () => {
  const id = $('cat-id').value;
  if (!id || !confirm('¿Eliminar esta categoría?')) return;
  closeModal('modal-cat');
  await deleteDoc(userDoc('categories', id));
  toast('Categoría eliminada');
});

// 8.4 MODAL PRESUPUESTO RÁPIDO
$('form-budget-edit').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = $('budget-edit-id').value;
  const val = Math.max(0, Math.round(Number($('budget-edit-amount').value || 0)));
  closeModal('modal-budget-edit');
  try {
    await updateDoc(userDoc('categories', id), { budget: val });
    toast('Límite actualizado');
  } catch (err) { toast('Error al guardar límite', true); }
});

// 8.5 MODAL GASTO FIJO
function openFixedModal(editId = null) {
  const f = editId ? state.fixedExpenses.find((x) => x.id === editId) : null;
  const expCats = state.categories.filter((c) => c.type === 'expense');
  $('fixed-cat').innerHTML = expCats.map((c) => `<option value="${esc(c.id)}">${esc(c.icon)} ${esc(c.name)}</option>`).join('');
  $('fixed-acc').innerHTML = state.accounts.map((a) => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('');
  $('fixed-id').value = f ? f.id : '';
  $('modal-fixed-title').textContent = f ? 'Editar gasto fijo' : 'Nuevo gasto fijo';
  $('btn-fixed-delete').classList.toggle('hidden', !f);
  $('fixed-name').value = f ? f.name : '';
  $('fixed-amount').value = f ? f.amount : '';
  $('fixed-day').value = f ? (f.dayOfMonth || 1) : 1;
  if (f?.categoryId) $('fixed-cat').value = f.categoryId;
  if (f?.accountId) $('fixed-acc').value = f.accountId;
  openModal('modal-fixed');
}
$('btn-add-fixed').addEventListener('click', () => openFixedModal());

$('form-fixed').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = $('fixed-id').value;
  const payload = {
    name: $('fixed-name').value.trim(),
    amount: Math.round(Number($('fixed-amount').value || 0)),
    dayOfMonth: Math.min(31, Math.max(1, Math.round(Number($('fixed-day').value || 1)))),
    categoryId: $('fixed-cat').value,
    accountId: $('fixed-acc').value
  };
  closeModal('modal-fixed');
  try {
    if (id) await updateDoc(userDoc('fixedExpenses', id), payload);
    else { payload.lastPaidMonth = ''; await addDoc(userCol('fixedExpenses'), payload); }
    toast('Gasto fijo guardado');
  } catch (err) { toast('Error al guardar gasto fijo', true); }
});

$('btn-fixed-delete').addEventListener('click', async () => {
  const id = $('fixed-id').value;
  if (!id || !confirm('¿Eliminar este gasto fijo?')) return;
  closeModal('modal-fixed');
  await deleteDoc(userDoc('fixedExpenses', id));
  toast('Gasto fijo eliminado');
});

// 8.6 MODAL CREAR / EDITAR SOBRE
function openEnvelopeModal(editId = null) {
  const env = editId ? findEnv(editId) : null;
  const nonCash = state.accounts.find((a) => !getAccountDisplayMeta(a).isCash) || state.accounts[0];
  $('env-account').innerHTML = '<option value="">Sin cuenta fija</option>' +
    state.accounts.map((a) => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('');

  $('env-id').value = env ? env.id : '';
  $('modal-env-title').textContent = env ? 'Editar sobre' : 'Nuevo sobre';
  $('btn-env-delete').classList.toggle('hidden', !env);
  $('env-name').value = env ? env.name : '';
  $('env-account').value = env ? (env.bankAccountId || '') : (nonCash?.id || '');
  const baseInit = env ? (env.initialAmount !== undefined ? Number(env.initialAmount || 0) : Number(env.saved || 0)) : 0;
  $('env-initial').value = baseInit;
  $('env-target').value = env && Number(env.target || 0) > 0 ? Number(env.target) : '';
  $('env-icon').value = env ? (env.icon || '✉️') : '✉️';
  $('env-color').value = env ? (env.color || '#a78bfa') : '#a78bfa';
  openModal('modal-envelope');
}
$('btn-add-envelope').addEventListener('click', () => openEnvelopeModal());

$('form-envelope').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = $('env-id').value;
  const targetVal = Number($('env-target').value || 0);
  const payload = {
    name: $('env-name').value.trim(),
    bankAccountId: $('env-account').value || '',
    initialAmount: Math.max(0, Math.round(Number($('env-initial').value || 0))),
    target: targetVal > 0 ? Math.round(targetVal) : 0,
    icon: $('env-icon').value.trim() || '✉️',
    color: $('env-color').value
  };
  closeModal('modal-envelope');
  try {
    if (id) await updateDoc(userDoc('goals', id), payload);
    else await addDoc(userCol('goals'), payload);
    toast('Sobre guardado');
  } catch (err) { toast('Error al guardar sobre', true); }
});

$('btn-env-delete').addEventListener('click', async () => {
  const id = $('env-id').value;
  if (!id || !confirm('¿Eliminar este sobre? Los movimientos pasados en Movimientos permanecerán en el historial.')) return;
  closeModal('modal-envelope');
  await deleteDoc(userDoc('goals', id));
  toast('Sobre eliminado');
});

// 8.7 MODAL CARGAR / DESCARGAR SOBRE (CREA O EDITA MOVIMIENTO REAL)
function setEnvMoveDir(dir) {
  state.envMoveDir = dir;
  document.querySelectorAll('#modal-env-move .type-btn').forEach((b) => b.classList.toggle('active', b.dataset.dir === dir));
  $('env-move-acc-label').textContent = dir === 'in' ? 'Desde cuenta' : 'Hacia cuenta';
  $('env-move-submit').textContent = dir === 'in' ? '＋ Cargar sobre' : '－ Descargar sobre';
}
document.querySelectorAll('#modal-env-move .type-btn').forEach((b) => b.addEventListener('click', () => setEnvMoveDir(b.dataset.dir)));

function openEnvMoveModal({ envId = null, dir = 'in', editTx = null } = {}) {
  if (!state.accounts.length || !state.envelopes.length) {
    toast('Necesitas al menos una cuenta y un sobre creados', true);
    return;
  }
  $('env-move-envelope').innerHTML = state.envelopes.map((e) => `<option value="${esc(e.id)}">${esc(e.icon || '✉️')} ${esc(e.name)}</option>`).join('');
  $('env-move-account').innerHTML = state.accounts.map((a) => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('');

  if (editTx) {
    $('env-move-tx-id').value = editTx.id;
    $('env-move-title').textContent = 'Editar movimiento de sobre';
    $('btn-env-move-delete').classList.remove('hidden');
    $('env-move-amount').value = editTx.amount;
    $('env-move-envelope').value = editTx.envelopeId || state.envelopes[0].id;
    $('env-move-account').value = editTx.accountId || state.accounts[0].id;
    $('env-move-date').value = editTx.date || todayISO();
    $('env-move-note').value = editTx.note || '';
    setEnvMoveDir(editTx.type === 'envelope_out' ? 'out' : 'in');
  } else {
    const env = findEnv(envId) || state.envelopes[0];
    const defaultAccId = env?.bankAccountId && findAcc(env.bankAccountId)
      ? env.bankAccountId
      : (state.accounts.find((a) => !getAccountDisplayMeta(a).isCash) || state.accounts[0]).id;
    $('env-move-tx-id').value = '';
    $('env-move-title').textContent = dir === 'in' ? `Cargar: ${env.name}` : `Descargar: ${env.name}`;
    $('btn-env-move-delete').classList.add('hidden');
    $('env-move-amount').value = '';
    $('env-move-envelope').value = env.id;
    $('env-move-account').value = defaultAccId;
    $('env-move-date').value = todayISO();
    $('env-move-note').value = '';
    setEnvMoveDir(dir);
  }
  openModal('modal-env-move');
  if (!editTx) setTimeout(() => $('env-move-amount').focus(), 60);
}

$('form-env-move').addEventListener('submit', async (e) => {
  e.preventDefault();
  const txId = $('env-move-tx-id').value;
  const amount = Math.round(Number($('env-move-amount').value || 0));
  const envelopeId = $('env-move-envelope').value;
  const accountId = $('env-move-account').value;
  const date = $('env-move-date').value;
  const note = $('env-move-note').value.trim();
  if (amount <= 0) { toast('Ingresa un monto mayor a 0', true); return; }

  const env = findEnv(envelopeId);
  const payload = {
    type: state.envMoveDir === 'in' ? 'envelope_in' : 'envelope_out',
    amount,
    accountId,
    envelopeId,
    toAccountId: '',
    categoryId: '',
    date,
    note: note || (state.envMoveDir === 'in' ? `Cargar sobre: ${env?.name || ''}` : `Descargar sobre: ${env?.name || ''}`)
  };

  closeModal('modal-env-move');
  try {
    if (txId) {
      await updateDoc(userDoc('transactions', txId), payload);
      toast('Movimiento de sobre actualizado');
    } else {
      payload.createdAt = Date.now();
      await addDoc(userCol('transactions'), payload);
      toast(state.envMoveDir === 'in' ? `Cargaste ${fmtCRC(amount)} al sobre` : `Descargaste ${fmtCRC(amount)} a tu cuenta`);
    }
  } catch (err) { toast('Error al mover dinero del sobre', true); }
});

$('btn-env-move-delete').addEventListener('click', async () => {
  const txId = $('env-move-tx-id').value;
  if (!txId || !confirm('¿Eliminar este movimiento de sobre? Se revertirá automáticamente en tu cuenta y en el sobre.')) return;
  closeModal('modal-env-move');
  try {
    await deleteDoc(userDoc('transactions', txId));
    toast('Movimiento eliminado');
  } catch (err) { toast('Error al eliminar', true); }
});

/* --------------------------------------------------------------------------
   9. EXPORTACIÓN, RESPALDOS JSON/CSV Y DATOS DE PRUEBA
   -------------------------------------------------------------------------- */
function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportCSV(txList, filename) {
  const rows = [['Fecha', 'Tipo', 'Categoría', 'Cuenta', 'Destino / Sobre', 'Monto (CRC)', 'Detalle']];
  txList.forEach((t) => {
    const tipoMap = {
      expense: 'Gasto',
      income: 'Ingreso',
      transfer: 'Transferencia',
      envelope_in: 'Cargar sobre',
      envelope_out: 'Descargar sobre'
    };
    const destino = t.type === 'transfer'
      ? (findAcc(t.toAccountId)?.name || '')
      : (t.envelopeId ? (findEnv(t.envelopeId)?.name || 'Sobre') : '');
    const amt = (t.type === 'expense' || t.type === 'envelope_in')
      ? -Math.abs(Number(t.amount || 0))
      : Math.abs(Number(t.amount || 0));
    rows.push([
      t.date || '',
      tipoMap[t.type] || t.type,
      findCat(t.categoryId)?.name || '',
      findAcc(t.accountId)?.name || '',
      destino,
      amt,
      (t.note || '').replace(/"/g, '""')
    ]);
  });
  const csv = '\uFEFF' + rows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
  downloadFile(filename, csv, 'text/csv;charset=utf-8;');
  toast('Archivo CSV descargado');
}
$('btn-export-csv').addEventListener('click', () => exportCSV(getMonthTransactions(), `gastos-${state.month}.csv`));
$('btn-export-csv-all').addEventListener('click', () => exportCSV(state.transactions, `gastos-historial-${todayISO()}.csv`));

$('btn-export-json').addEventListener('click', () => {
  const backup = {
    exportedAt: new Date().toISOString(),
    accounts: state.accounts,
    categories: state.categories,
    transactions: state.transactions,
    fixedExpenses: state.fixedExpenses,
    goals: state.envelopes
  };
  downloadFile(`respaldo-gastos-${todayISO()}.json`, JSON.stringify(backup, null, 2), 'application/json');
  toast('Respaldo JSON descargado');
});

$('btn-import-json').addEventListener('click', () => $('input-import-json').click());
$('input-import-json').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!confirm('¿Importar los registros de este archivo JSON a tu cuenta en la nube?')) return;
    const uid = state.user.uid;
    const collections = ['accounts', 'categories', 'transactions', 'fixedExpenses', 'goals'];
    let count = 0, ops = 0;
    let batch = writeBatch(db);
    for (const colName of collections) {
      const items = Array.isArray(data[colName]) ? data[colName] : [];
      for (const item of items) {
        const { id, ...rest } = item;
        const ref = id ? doc(db, 'users', uid, colName, String(id)) : doc(collection(db, 'users', uid, colName));
        batch.set(ref, rest, { merge: true });
        ops++; count++;
        if (ops >= 400) { await batch.commit(); batch = writeBatch(db); ops = 0; }
      }
    }
    if (ops > 0) await batch.commit();
    toast(`Importación completada (${count} registros)`);
  } catch (err) { toast('Archivo JSON inválido o error al importar', true); }
});

$('btn-seed-demo').addEventListener('click', async () => {
  if (!confirm('¿Agregar movimientos y un sobre de prueba para ver cómo lucen los gráficos?')) return;
  const uid = state.user.uid;
  const ym = state.month;
  const batch = writeBatch(db);
  const acc1 = state.accounts[0]?.id || 'acc_banco';
  const acc2 = state.accounts[1]?.id || acc1;
  const demoTxs = [
    { type: 'income', amount: 350000, accountId: acc1, toAccountId: '', categoryId: 'cat_ing_trab', date: `${ym}-01`, note: 'Pago mensual', createdAt: Date.now() - 50000 },
    { type: 'expense', amount: 42500, accountId: acc1, toAccountId: '', categoryId: 'cat_alim', date: `${ym}-03`, note: 'Supermercado semanal', createdAt: Date.now() - 40000 },
    { type: 'expense', amount: 14000, accountId: acc1, toAccountId: '', categoryId: 'cat_trans', date: `${ym}-05`, note: 'Transporte y pasajes', createdAt: Date.now() - 30000 },
    { type: 'expense', amount: 6500, accountId: acc2, toAccountId: '', categoryId: 'cat_alim', date: `${ym}-09`, note: 'Almuerzo', createdAt: Date.now() - 10000 }
  ];
  demoTxs.forEach((tx) => batch.set(doc(collection(db, 'users', uid, 'transactions')), tx));
  batch.set(doc(collection(db, 'users', uid, 'goals')), { name: 'Gastos fijos', bankAccountId: acc1, initialAmount: 50000, target: 0, icon: '📌', color: '#a78bfa' });
  await batch.commit();
  toast('Datos de prueba cargados');
  setView('dashboard');
});

/* --------------------------------------------------------------------------
   10. TUTORIAL PROGRESIVO POR PESTAÑA, MENÚ ❓, CHECKLIST Y ELIMINACIÓN DE CUENTA
   -------------------------------------------------------------------------- */
const SECTION_TOURS = {
  dashboard: [
    {
      target: null,
      title: '¡Bienvenido a tu Inicio! 🏠',
      html: `Aquí llevas el pulso real de tus colones entre celular y computadora.
        <ul class="tour-list">
          <li><strong>Funciona sin internet:</strong> si pierdes señal, anota tus gastos igual y se sincronizan solos al reconectar.</li>
          <li>Te mostramos en <strong>5 puntos rápidos</strong> cómo funciona todo sin enredos.</li>
        </ul>`
    },
    {
      target: '#month-picker',
      title: 'Selector de mes ◀ ▶',
      html: `Cambia el mes que estás revisando:
        <ul class="tour-list">
          <li><strong>Cambia por mes:</strong> Ingresos/Gastos del mes, gráficos, Movimientos, Presupuestos y Gastos Fijos.</li>
          <li><strong>Es saldo acumulado:</strong> Saldo total, Disponible libre y lo que tienes hoy en cada cuenta o sobre.</li>
        </ul>`
    },
    {
      target: '#kpi-free-card',
      title: 'Disponible libre vs. Saldo total',
      html: `<ul class="tour-list">
          <li><strong>Saldo total:</strong> suma todo tu dinero (Cuentas + Sobres).</li>
          <li><strong>Disponible libre:</strong> solo lo que tienes en tus bancos y efectivo listo para gastar hoy sin tocar sobres.</li>
        </ul>
        <div class="tour-tip">💡 Mover plata entre tus cuentas o hacia un sobre <strong>no</strong> cuenta como gasto del mes.</div>`
    },
    {
      target: '#dash-accounts',
      title: 'Tus bancos, sobres y recientes',
      html: `Ves el saldo libre de cada banco y un acceso rápido al total apartado en <strong>Sobres</strong>.
        <div class="tour-tip">✏️ Más abajo salen tus movimientos recientes: toca cualquiera si necesitas editarlo o borrarlo.</div>`
    },
    {
      target: () => (window.innerWidth <= 820 ? '#fab-add' : '#btn-new-desktop'),
      title: 'Registra cualquier movimiento en 5 s',
      html: `<ul class="tour-list">
          <li><strong>Gasto:</strong> tarjeta, efectivo o <strong>SINPE Móvil</strong> (resta de esa cuenta).</li>
          <li><strong>Ingreso:</strong> salario, pagos o reembolsos (suma a esa cuenta).</li>
          <li><strong>Transferencia:</strong> sacar del cajero o pasar plata entre bancos (no suma a gastos).</li>
        </ul>`
    },
    {
      target: () => (window.innerWidth <= 820 ? '.bottom-nav' : '.sidebar nav'),
      isHomeInvite: true,
      title: 'Explora las demás pestañas a tu ritmo ✨',
      html: `Cada sección con <strong>puntito verde</strong> te recibirá con su propia guía la primera vez que entres.
        <div class="tour-tip">📘 ¿Dudas con SINPE, sobres o saldo inicial? Abre <strong>❓ → Cómo funcionan tus saldos</strong> cuando quieras.</div>`
    }
  ],
  envelopes: [
    {
      target: '#btn-add-envelope',
      title: 'Sobres reales, igual que en el banco ✉️',
      html: `Crea sobres para Gastos fijos, Ahorro o Emergencias. La <strong>meta es opcional</strong>: si es solo un guardadito, déjala en blanco.
        <div class="tour-tip">🏦 La <strong>cuenta vinculada</strong> solo se preselecciona para ahorrarte clics; siempre puedes mover plata desde otra cuenta.</div>`
    },
    {
      target: '#btn-add-envelope',
      title: '⚠️ Regla del saldo inicial (sin duplicar)',
      html: `Para que tu Saldo total siempre cuadre:
        <ul class="tour-list">
          <li>Si esa plata ya está sumada en tu cuenta bancaria, crea el sobre en <strong>₡0</strong> y luego usa <strong>＋ Cargar</strong>.</li>
          <li>Pon saldo inicial al sobre solo si ese monto <strong>NO</strong> lo incluiste en tu cuenta.</li>
        </ul>`
    },
    {
      target: '#envelopes-list',
      title: 'Cargar y descargar un sobre',
      html: `<ul class="tour-list">
          <li><strong>＋ Cargar:</strong> aparta plata desde tu cuenta al sobre (baja tu Disponible libre, <strong>no</strong> es gasto).</li>
          <li><strong>－ Descargar:</strong> devuelve plata del sobre a tu cuenta (<strong>no</strong> es ingreso).</li>
        </ul>
        <div class="tour-tip">🧾 Cada carga o descarga queda anotada automáticamente en <strong>Movimientos</strong>.</div>`
    },
    {
      target: '#envelopes-list',
      title: '¿Cómo pagar algo usando un sobre?',
      html: `Hazlo en <strong>2 pasos</strong> para que todo cuadre exacto:
        <ul class="tour-list">
          <li><strong>1.</strong> Toca <strong>－ Descargar</strong> aquí para regresar el monto a tu cuenta.</li>
          <li><strong>2.</strong> Toca <strong>＋</strong> y anota el <strong>Gasto</strong> real desde esa cuenta.</li>
        </ul>`
    }
  ],
  budgets: [
    {
      target: '#budget-total-bar',
      title: 'Semáforo de límites mensuales 🎯',
      html: `Esta barra global suma <strong>solo</strong> las categorías con tope mayor a ₡0:
        <ul class="tour-list">
          <li>🟢 <strong>Verde:</strong> vas bien (menos del 75%).</li>
          <li>🟡 <strong>Amarillo:</strong> alerta (75% a 99%).</li>
          <li>🔴 <strong>Rojo:</strong> alcanzaste o pasaste el tope (100%+).</li>
        </ul>`
    },
    {
      target: () => (document.querySelector('#budgets-list .budget-row') ? '#budgets-list .budget-row' : '#budgets-list'),
      title: 'Toca una categoría para ponerle tope',
      html: `Toca cualquier fila de la lista para definir su límite mensual en colones (deja <strong>0</strong> si no quieres tope en esa categoría).`
    },
    {
      target: '#budgets-list',
      title: 'Guía visual, sin bloqueos',
      html: `Pasarte de un límite <strong>no bloquea</strong> nuevos gastos; es solo una alerta visual para decidir mejor. Los topes que definas se conservan para los meses siguientes.`
    }
  ],
  fixed: [
    {
      target: '#btn-add-fixed',
      title: 'Tus pagos mensuales en un lugar 🔁',
      html: `Agrega alquiler, internet, celular o suscripciones con su <strong>monto estimado</strong>, día del mes y cuenta habitual.`
    },
    {
      target: '#fixed-list',
      title: 'No se rebajan solos',
      html: `Cada mes aparecen como <strong>Pendiente</strong> para recordártelos, pero <strong>nada se cobra en automático</strong> hasta que tú confirmes el pago.`
    },
    {
      target: '#fixed-list',
      title: 'Paga en 1 clic (incluso si el monto varía)',
      html: `Al tocar <strong>✓ Pagar ahora</strong>, puedes editar el monto real de ese mes (ideal para luz o agua) y el gasto se guarda solo en <strong>Movimientos</strong>.
        <div class="tour-tip">🔁 Si un pago es quincenal o lo repites en el mes, usa <strong>Registrar otro pago</strong>.</div>`
    }
  ],
  transactions: [
    {
      target: '.filters-bar',
      title: 'Busca, filtra y exporta a Excel 🧾',
      html: `Filtra por comercio, tipo, banco o categoría y descarga el mes en <strong>CSV</strong> para Excel.
        <div class="tour-tip">📅 Aquí ves solo el <strong>mes seleccionado arriba (◀ ▶)</strong>. Si buscas un registro antiguo, cambia de mes.</div>`
    },
    {
      target: '#tx-list-container',
      title: 'Guía rápida de colores',
      html: `<ul class="tour-list">
          <li><strong class="text-red">- Rojo:</strong> gasto (resta de tu cuenta).</li>
          <li><strong class="text-green">+ Verde:</strong> ingreso (suma a tu cuenta).</li>
          <li><strong class="text-blue">🔄 Azul:</strong> transferencia entre cuentas o descarga de sobre.</li>
          <li><strong class="text-purple">✉️ Morado:</strong> carga hacia un sobre.</li>
        </ul>`
    },
    {
      target: '#tx-list-container',
      title: 'Edita o elimina con recálculo automático',
      html: `Toca cualquier movimiento para corregir monto, cuenta o fecha. Si lo <strong>eliminas</strong> (incluidos los de sobres), todos tus saldos se ajustan solos al instante.`
    }
  ],
  accounts: [
    {
      target: '#btn-add-account',
      title: 'Tus bancos de Costa Rica y efectivo ⚙️',
      html: `Agrega cuentas (BCR, BN, BAC, Popular, Davivienda, Wink, Efectivo, etc.) o toca <strong>Editar</strong> en cualquiera para personalizar su nombre, banco o color.`
    },
    {
      target: '#accounts-manage-list',
      title: 'Saldo inicial vs. Saldo actual',
      html: `<ul class="tour-list">
          <li><strong>Saldo inicial:</strong> es solo tu punto de partida (cuánto tenías <em>libre</em> al empezar a usar la app).</li>
          <li><strong>No lo edites cada vez que gastas:</strong> registra tus compras con <strong>＋</strong> para que tu historial y gráficos funcionen bien.</li>
        </ul>`
    },
    {
      target: '#categories-manage-list',
      title: 'Personaliza tus categorías',
      html: `Toca cualquier etiqueta de <strong>Gastos</strong> o <strong>Ingresos</strong> para cambiarle ícono, color, nombre o tope mensual, o agrega las tuyas con <strong>＋ Nueva categoría</strong>.`
    },
    {
      target: '#btn-export-json',
      title: 'Respaldos, pruebas y control total',
      html: `<ul class="tour-list">
          <li><strong>Respaldo JSON:</strong> copia completa de toda tu app que puedes volver a importar cuando quieras.</li>
          <li><strong>Exportar CSV:</strong> todo tu historial en formato Excel.</li>
          <li><strong>Ejemplos de prueba:</strong> agrega datos ficticios si quieres ver los gráficos en acción.</li>
        </ul>`
    }
  ]
};

let tourSteps = [];
let tourIndex = 0;
let tourActive = false;
let tourIsAuto = false;
let tourPendingTimer = null;

function localTourKey(uid) { return `cg_tours_${uid}`; }

function readLocalTourCache(uid) {
  try {
    return JSON.parse(localStorage.getItem(localTourKey(uid)) || '{}');
  } catch (_) {
    return {};
  }
}

function writeLocalTourCache(uid, patch) {
  try {
    const prev = readLocalTourCache(uid);
    const next = {
      ...prev,
      ...patch,
      seenTours: { ...(prev.seenTours || {}), ...(patch.seenTours || {}) }
    };
    localStorage.setItem(localTourKey(uid), JSON.stringify(next));
  } catch (_) {}
}

function getMergedTourState() {
  const uid = state.user?.uid;
  const local = uid ? readLocalTourCache(uid) : {};
  const remote = state.profile || {};
  const seen = { ...(remote.seenTours || {}), ...(local.seenTours || {}) };
  if (remote.tourCompleted && Object.keys(seen).length === 0) {
    seen.dashboard = true;
  }
  const muted = Boolean(remote.toursMuted || local.toursMuted);
  return { seen, muted };
}

function markTourSeen(view) {
  if (!state.user || !view) return;
  const uid = state.user.uid;
  const prevSeen = { ...(state.profile?.seenTours || {}) };
  prevSeen[view] = true;
  state.profile = { ...state.profile, tourCompleted: true, seenTours: prevSeen };
  writeLocalTourCache(uid, { seenTours: { [view]: true } });
  updateNavTourBadges();
  setDoc(doc(db, 'users', uid, 'meta', 'profile'), {
    tourCompleted: true,
    seenTours: { [view]: true }
  }, { merge: true }).catch((err) => console.error(err));
}

function setToursMuted(muted) {
  if (!state.user) return;
  const uid = state.user.uid;
  state.profile = { ...state.profile, toursMuted: muted, tourCompleted: true };
  writeLocalTourCache(uid, { toursMuted: muted });
  updateNavTourBadges();
  setDoc(doc(db, 'users', uid, 'meta', 'profile'), {
    toursMuted: muted,
    tourCompleted: true
  }, { merge: true }).catch((err) => console.error(err));
}

async function resetAllTours() {
  if (!state.user) return;
  const uid = state.user.uid;
  state.profile = { ...state.profile, toursMuted: false, tourCompleted: false, seenTours: {} };
  try { localStorage.removeItem(localTourKey(uid)); } catch (_) {}
  updateNavTourBadges();
  const profileRef = doc(db, 'users', uid, 'meta', 'profile');
  try {
    await updateDoc(profileRef, { toursMuted: false, tourCompleted: false, seenTours: {} });
  } catch (_) {
    await setDoc(profileRef, { toursMuted: false, tourCompleted: false, seenTours: {} }, { merge: true }).catch(() => {});
  }
}

function updateNavTourBadges() {
  if (!state.user) return;
  const { seen, muted } = getMergedTourState();
  document.querySelectorAll('[data-view]').forEach((btn) => {
    const v = btn.dataset.view;
    const isUnseen = !muted && v !== 'dashboard' && !seen[v];
    btn.classList.toggle('tour-unseen', isUnseen);
  });
}

function maybeAutoStartTour(view, delay = 340) {
  if (!state.user || !SECTION_TOURS[view]) return;
  if (tourPendingTimer) { clearTimeout(tourPendingTimer); tourPendingTimer = null; }
  const { seen, muted } = getMergedTourState();
  if (muted || seen[view]) return;

  tourPendingTimer = setTimeout(() => {
    tourPendingTimer = null;
    if (!state.user || state.view !== view || tourActive) return;
    if (document.querySelector('.modal-backdrop:not(.hidden)')) return;
    const latest = getMergedTourState();
    if (latest.muted || latest.seen[view]) return;
    startTourForView(view, { isAuto: true });
    markTourSeen(view);
  }, delay);
}

function resolveTourTarget(step) {
  if (!step.target) return null;
  const sel = typeof step.target === 'function' ? step.target() : step.target;
  const el = sel ? document.querySelector(sel) : null;
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  return (rect.width > 0 && rect.height > 0) ? el : null;
}

function positionTourStep() {
  if (!tourActive || !tourSteps[tourIndex]) return;
  const step = tourSteps[tourIndex];
  const spot = $('tour-spotlight');
  const backdrop = $('tour-backdrop');
  const bubble = $('tour-bubble');
  const arrow = $('tour-arrow');
  const targetEl = resolveTourTarget(step);

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const margin = 12;

  if (!targetEl) {
    spot.classList.add('hidden');
    arrow.classList.add('hidden');
    backdrop.classList.remove('has-spot');
    bubble.style.left = Math.max(margin, (vw - bubble.offsetWidth) / 2) + 'px';
    bubble.style.top = Math.max(margin, (vh - bubble.offsetHeight) / 2) + 'px';
    return;
  }

  const rect = targetEl.getBoundingClientRect();
  const pad = 6;
  const sTop = Math.max(4, rect.top - pad);
  const sLeft = Math.max(4, rect.left - pad);
  const sWidth = Math.min(vw - 8, rect.width + pad * 2);
  const sHeight = Math.min(vh - 8, rect.height + pad * 2);

  spot.classList.remove('hidden');
  backdrop.classList.add('has-spot');
  spot.style.top = sTop + 'px';
  spot.style.left = sLeft + 'px';
  spot.style.width = sWidth + 'px';
  spot.style.height = sHeight + 'px';

  const bW = bubble.offsetWidth || 330;
  const bH = bubble.offsetHeight || 210;
  const spaceRight = vw - (sLeft + sWidth);
  const spaceBelow = vh - (sTop + sHeight);
  const spaceAbove = sTop;

  let bTop;
  let bLeft;
  let arrowDir = null;

  if (sHeight > vh * 0.45 && spaceRight >= bW + 24) {
    bLeft = sLeft + sWidth + 16;
    bTop = Math.max(margin, Math.min(vh - bH - margin, sTop + 28));
  } else {
    if (spaceBelow >= bH + 22) {
      bTop = sTop + sHeight + 14;
      arrowDir = 'top';
    } else if (spaceAbove >= bH + 22) {
      bTop = sTop - bH - 14;
      arrowDir = 'bottom';
    } else {
      bTop = Math.max(margin, Math.min(vh - bH - margin, (vh - bH) / 2));
    }
    const targetCenterX = sLeft + sWidth / 2;
    bLeft = Math.max(margin, Math.min(vw - bW - margin, targetCenterX - bW / 2));
    if (arrowDir) {
      const arrowLeft = Math.max(22, Math.min(bW - 22, targetCenterX - bLeft));
      arrow.className = arrowDir === 'top' ? 'arrow-top' : 'arrow-bottom';
      arrow.style.left = arrowLeft + 'px';
    }
  }

  if (!arrowDir) arrow.className = 'hidden';
  bubble.style.top = bTop + 'px';
  bubble.style.left = bLeft + 'px';
}

function renderTourStep() {
  const step = tourSteps[tourIndex];
  if (!step) return;

  const viewLabel = VIEW_TITLES[state.view] || 'Inicio';
  $('tour-step-badge').textContent = `${viewLabel} · ${tourIndex + 1}/${tourSteps.length}`;
  $('tour-title').textContent = step.title;
  $('tour-text').innerHTML = step.html || esc(step.text || '');

  const isInvite = Boolean(step.isHomeInvite);
  $('tour-nav-actions').classList.toggle('hidden', isInvite);
  $('tour-final-actions').classList.toggle('hidden', !isInvite);
  $('tour-mute-wrap').classList.toggle('hidden', !tourIsAuto);
  $('tour-prev').classList.toggle('hidden', tourIndex === 0);
  $('tour-next').textContent = tourIndex === tourSteps.length - 1 ? '¡Entendido!' : 'Siguiente →';

  $('tour-dots').innerHTML = tourSteps.map((_, i) =>
    `<button type="button" class="tour-dot ${i === tourIndex ? 'active' : ''}" data-tour-goto="${i}" aria-label="Ir al paso ${i + 1}"></button>`
  ).join('');
  $('tour-dots').querySelectorAll('[data-tour-goto]').forEach((dot) => {
    dot.addEventListener('click', () => {
      tourIndex = Number(dot.dataset.tourGoto);
      renderTourStep();
    });
  });

  const bubble = $('tour-bubble');
  bubble.classList.remove('pop');
  void bubble.offsetWidth;
  bubble.classList.add('pop');

  const targetEl = resolveTourTarget(step);
  positionTourStep();
  if (targetEl) {
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(positionTourStep, 260);
  }
}

function startTourForView(view, { isAuto = false } = {}) {
  const steps = SECTION_TOURS[view];
  if (!state.user || !steps || !steps.length) return;
  closeHelpMenu();
  tourSteps = steps;
  tourIndex = 0;
  tourActive = true;
  tourIsAuto = isAuto;
  $('tour-layer').classList.remove('hidden');
  renderTourStep();
}

function closeTour() {
  if (!tourActive) return;
  tourActive = false;
  $('tour-layer').classList.add('hidden');
}

$('tour-next').addEventListener('click', () => {
  if (tourIndex < tourSteps.length - 1) { tourIndex++; renderTourStep(); }
  else closeTour();
});
$('tour-prev').addEventListener('click', () => {
  if (tourIndex > 0) { tourIndex--; renderTourStep(); }
});
$('tour-skip').addEventListener('click', closeTour);
$('tour-finish-stay').addEventListener('click', closeTour);
$('tour-finish-explore').addEventListener('click', () => {
  closeTour();
  setView('envelopes');
});
$('tour-mute-all').addEventListener('click', () => {
  setToursMuted(true);
  closeTour();
  toast('Guías automáticas desactivadas. Siempre puedes abrirlas en ❓');
});

window.addEventListener('resize', () => { if (tourActive) positionTourStep(); });
window.addEventListener('scroll', () => { if (tourActive) positionTourStep(); }, true);
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeHelpMenu();
    if (tourActive) closeTour();
  } else if (tourActive && e.key === 'ArrowRight') {
    if (tourIndex < tourSteps.length - 1) { tourIndex++; renderTourStep(); }
    else closeTour();
  } else if (tourActive && e.key === 'ArrowLeft') {
    if (tourIndex > 0) { tourIndex--; renderTourStep(); }
  }
});

// MENÚ INTELIGENTE DEL BOTÓN ❓
function closeHelpMenu() {
  $('help-menu').classList.add('hidden');
  $('btn-tour-help').setAttribute('aria-expanded', 'false');
}

$('btn-tour-help').addEventListener('click', (e) => {
  e.stopPropagation();
  const menu = $('help-menu');
  const isOpen = !menu.classList.contains('hidden');
  if (isOpen) {
    closeHelpMenu();
  } else {
    const { muted } = getMergedTourState();
    $('help-context-label').textContent = `Guía de ${VIEW_TITLES[state.view] || 'Inicio'}`;
    $('help-auto-icon').textContent = muted ? '🔔' : '🔕';
    $('help-auto-label').textContent = muted ? 'Activar guías automáticas' : 'Silenciar guías automáticas';
    $('help-auto-sub').textContent = muted ? 'Mostrar al entrar por primera vez a una pestaña' : 'Solo abrirlas cuando toques ❓';
    menu.classList.remove('hidden');
    $('btn-tour-help').setAttribute('aria-expanded', 'true');
  }
});
document.addEventListener('click', (e) => {
  if (!e.target.closest('.help-wrap')) closeHelpMenu();
});
$('btn-help-context').addEventListener('click', () => {
  startTourForView(state.view, { isAuto: false });
});
$('btn-help-guide').addEventListener('click', () => {
  closeHelpMenu();
  openModal('modal-guide');
});
$('btn-help-reset').addEventListener('click', async () => {
  closeHelpMenu();
  await resetAllTours();
  toast('Guías reiniciadas: te iremos guiando en cada pestaña');
  if (state.view !== 'dashboard') setView('dashboard');
  else maybeAutoStartTour('dashboard', 250);
});
$('btn-help-toggle-auto').addEventListener('click', () => {
  const { muted } = getMergedTourState();
  setToursMuted(!muted);
  closeHelpMenu();
  toast(!muted ? 'Guías automáticas silenciadas' : 'Guías automáticas activadas');
});
$('btn-tour-settings').addEventListener('click', async () => {
  await resetAllTours();
  toast('Guías reiniciadas desde Inicio');
  setView('dashboard');
});

// CHECKLIST DE PRIMEROS PASOS (0/3)
async function saveProfileFlags(flags) {
  state.profile = { ...state.profile, ...flags };
  if (!state.user) return;
  try {
    await setDoc(doc(db, 'users', state.user.uid, 'meta', 'profile'), flags, { merge: true });
  } catch (err) {
    console.error(err);
  }
}

function renderOnboardingChecklist() {
  const card = $('onboarding-checklist');
  if (!card) return;
  const p = state.profile || {};
  const stepBank = Boolean(p.accountEdited) || state.accounts.some((a) => Number(a.initialBalance || 0) !== 0) || state.accounts.length > 2;
  const stepTx = state.transactions.length > 0;
  const stepEnv = state.envelopes.length > 0 || Boolean(p.skipEnvelopes);
  const doneCount = [stepBank, stepTx, stepEnv].filter(Boolean).length;

  if (p.checklistDismissed || doneCount === 3) {
    card.classList.add('hidden');
    if (doneCount === 3 && !p.checklistDismissed) {
      saveProfileFlags({ checklistDismissed: true });
    }
    return;
  }

  card.classList.remove('hidden');
  $('chk-badge').textContent = `${doneCount}/3`;
  $('chk-progress').style.width = `${Math.round((doneCount / 3) * 100)}%`;
  $('chk-step-bank').classList.toggle('done', stepBank);
  $('chk-step-tx').classList.toggle('done', stepTx);
  $('chk-step-env').classList.toggle('done', stepEnv);
  $('btn-skip-env-step').classList.toggle('hidden', stepEnv);
}

$('chk-step-bank').addEventListener('click', () => {
  setView('accounts');
  if (state.accounts[0]) setTimeout(() => openAccModal(state.accounts[0].id), 100);
});
$('chk-step-tx').addEventListener('click', () => openTxModal());
$('chk-step-env').addEventListener('click', () => {
  setView('envelopes');
  setTimeout(() => openEnvelopeModal(), 100);
});
$('btn-skip-env-step').addEventListener('click', async () => {
  await saveProfileFlags({ skipEnvelopes: true });
  renderOnboardingChecklist();
  toast('Paso de sobres omitido');
});
$('btn-dismiss-checklist').addEventListener('click', async () => {
  await saveProfileFlags({ checklistDismissed: true });
  renderOnboardingChecklist();
});

// ELIMINAR CUENTA PERMANENTEMENTE (FIRESTORE + AUTH)
$('btn-open-delete-account').addEventListener('click', () => {
  $('del-acc-pass').value = '';
  $('del-acc-confirm').value = '';
  $('del-acc-error').classList.add('hidden');
  openModal('modal-delete-account');
});

async function deleteCollectionDocs(uid, colName) {
  const snap = await getDocs(collection(db, 'users', uid, colName));
  if (snap.empty) return;
  let batch = writeBatch(db);
  let ops = 0;
  for (const d of snap.docs) {
    batch.delete(d.ref);
    ops++;
    if (ops >= 400) {
      await batch.commit();
      batch = writeBatch(db);
      ops = 0;
    }
  }
  if (ops > 0) await batch.commit();
}

$('form-delete-account').addEventListener('submit', async (e) => {
  e.preventDefault();
  const user = auth.currentUser;
  if (!user) return;

  const pass = $('del-acc-pass').value;
  const confirmTxt = $('del-acc-confirm').value.trim().toUpperCase();
  const errBox = $('del-acc-error');
  const submitBtn = $('btn-confirm-delete-account');
  errBox.classList.add('hidden');

  if (confirmTxt !== 'ELIMINAR') {
    errBox.textContent = 'Debes escribir exactamente la palabra ELIMINAR para continuar.';
    errBox.classList.remove('hidden');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Eliminando...';

  try {
    const cred = EmailAuthProvider.credential(user.email, pass);
    await reauthenticateWithCredential(user, cred);

    detachListeners();
    const cols = ['transactions', 'accounts', 'categories', 'fixedExpenses', 'goals', 'meta'];
    for (const c of cols) {
      await deleteCollectionDocs(user.uid, c);
    }

    await deleteUser(user);

    closeModal('modal-delete-account');
    $('auth-info').textContent = 'Tu cuenta y todos tus datos fueron eliminados permanentemente.';
    $('auth-info').classList.remove('hidden');
    toast('Cuenta eliminada por completo');
  } catch (err) {
    console.error(err);
    errBox.textContent = friendlyAuthError(err.code);
    errBox.classList.remove('hidden');
    if (auth.currentUser && state.unsubs.length === 0) attachListeners();
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Eliminar todo';
  }
});