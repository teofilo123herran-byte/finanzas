/* Etapa 2: cuenta de Google y datos en la nube (Firebase Auth + Firestore).
 * Si js/firebase-config.js queda en null, este archivo no hace nada y la app sigue local. */

const F = window.Finanzas;
const $ = (s) => document.querySelector(s);
const VERSION = '13.5.0';
const BASE = 'https://www.gstatic.com/firebasejs/' + VERSION + '/';

const estado = $('#cuenta-estado');
const btnEntrar = $('#cuenta-entrar');
const btnSalir = $('#cuenta-salir');
const banner = $('#banner-nube');
const avatar = $('#avatar');

let usuario = null;
let api = null;          // funciones de Firebase, una vez cargadas
let refs = null;         // { perfil, movs }
let desuscribir = [];

window.Nube = {
  conectado: () => !!usuario,
  cambio: (tipo, dato) => {
    if (usuario && api) subir(tipo, dato).catch(errorNube);
    else if (F.datos().cuenta) anotarPendiente(tipo, dato); // sesión vencida o sin conexión: se sube al volver a entrar
  }
};

/* Cambios hechos sin sesión en un dispositivo ya unido a una cuenta. */
const CLAVE_PEND = 'finanzas.pendientes';
const leerPendientes = () => { try { return JSON.parse(localStorage.getItem(CLAVE_PEND)) || []; } catch (e) { return []; } };
function anotarPendiente(tipo, dato) {
  const p = leerPendientes();
  p.push({ tipo, id: tipo === 'mov' ? dato.id : tipo === 'borrar' ? dato : null });
  localStorage.setItem(CLAVE_PEND, JSON.stringify(p));
}
async function subirPendientes() {
  const p = leerPendientes(); if (!p.length) return;
  const d = F.datos();
  for (const x of p) {
    if (x.tipo === 'mov') { const m = d.movimientos.find((y) => y.id === x.id); if (m) await subir('mov', m); }
    else if (x.tipo === 'borrar') await subir('borrar', x.id);
    else await subir(x.tipo);
  }
  localStorage.removeItem(CLAVE_PEND);
}

function errorNube(e) {
  console.error(e);
  F.aviso('No se pudo guardar en la nube. Queda en el dispositivo y se reintenta al volver la conexión.');
}

function mostrarSinCuenta(texto) {
  estado.textContent = texto;
  btnEntrar.hidden = !api; btnSalir.hidden = true;
  banner.hidden = !api;
  avatar.className = ''; avatar.textContent = '⚙︎';
}

function mostrarConCuenta(u) {
  estado.textContent = 'Conectado como ' + (u.displayName || u.email || 'tu cuenta') + (u.email ? ' (' + u.email + ')' : '') +
    '. Tus datos se guardan en la nube y se ven en todos tus dispositivos.';
  btnEntrar.hidden = true; btnSalir.hidden = false; banner.hidden = true;
  avatar.textContent = '';
  if (u.photoURL) {
    const img = document.createElement('img'); img.src = u.photoURL; img.alt = ''; img.referrerPolicy = 'no-referrer';
    avatar.className = ''; avatar.appendChild(img);
  } else {
    avatar.className = 'inicial'; avatar.textContent = (u.displayName || u.email || '?').charAt(0).toUpperCase();
  }
}

/* ---------- Subir cambios ---------- */
const perfilDe = (d) => ({
  presupuestos: d.presupuestos || {},
  cotizacion: d.cotizacion || null,
  ajustes: d.ajustes || { monedaVista: 'UYU' },
  tarjetas: d.tarjetas || [],
  catPropias: d.catPropias || [],
  catOcultas: d.catOcultas || [],
  iconos: d.iconos || {},
  pagos: d.pagos || [],
  metas: d.metas || [],
  fijos: d.fijos || [],
  deudas: d.deudas || [],
  actualizado: Date.now()
});

async function subir(tipo, dato) {
  const { doc, setDoc, deleteDoc } = api;
  if (tipo === 'mov') return setDoc(doc(refs.movs, dato.id), limpio(dato));
  if (tipo === 'borrar') return deleteDoc(doc(refs.movs, dato));
  if (tipo === 'perfil') return setDoc(refs.perfil, perfilDe(F.datos()));
  if (tipo === 'todo') return reemplazarTodo(F.datos());
}

/** Firestore no acepta campos undefined. */
function limpio(o) {
  const r = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined) r[k] = v;
  return r;
}

async function enTandas(ops) {
  const { writeBatch } = api;
  for (let i = 0; i < ops.length; i += 400) {
    const b = writeBatch(refs.db);
    ops.slice(i, i + 400).forEach((op) => op(b));
    await b.commit();
  }
}

/** Deja la nube igual que el dispositivo (para "cargar respaldo" y "borrar todo"). */
async function reemplazarTodo(d) {
  const { getDocs, doc } = api;
  const nube = await getDocs(refs.movs);
  const ids = new Set(d.movimientos.map((m) => m.id));
  const ops = [];
  nube.forEach((s) => { if (!ids.has(s.id)) ops.push((b) => b.delete(s.ref)); });
  d.movimientos.forEach((m) => ops.push((b) => b.set(doc(refs.movs, m.id), limpio(m))));
  ops.push((b) => b.set(refs.perfil, perfilDe(d)));
  await enTandas(ops);
}

/* ---------- Primera vez en este dispositivo: juntar lo local con lo de la cuenta ---------- */
async function unir(uid) {
  const { getDocs, getDoc, doc } = api;
  const local = F.datos();
  if (local.cuenta === uid) { await subirPendientes(); return; } // ya unido antes: manda la nube
  const [movsNube, perfilNube] = await Promise.all([getDocs(refs.movs), getDoc(refs.perfil)]);
  const enNube = new Set(); movsNube.forEach((s) => enNube.add(s.id));
  // Si el dispositivo tenía datos de OTRA cuenta, no se mezclan.
  const propios = !local.cuenta;
  const ops = [];
  if (propios) {
    local.movimientos.filter((m) => !enNube.has(m.id)).forEach((m) => ops.push((b) => b.set(doc(refs.movs, m.id), limpio(m))));
    if (!perfilNube.exists()) ops.push((b) => b.set(refs.perfil, perfilDe(local)));
    else {
      const p = perfilNube.data();
      const presupuestos = Object.assign({}, local.presupuestos, p.presupuestos || {});
      const unirPorId = (a, b) => { const ids = new Set((a || []).map((x) => x.id)); return (a || []).concat((b || []).filter((x) => !ids.has(x.id))); };
      const tarjetas = unirPorId(p.tarjetas, local.tarjetas);
      const pagos = unirPorId(p.pagos, local.pagos);
      const metas = unirPorId(p.metas, local.metas);
      const fijos = unirPorId(p.fijos, local.fijos);
      const deudas = unirPorId(p.deudas, local.deudas);
      const catPropias = (p.catPropias || []).concat((local.catPropias || []).filter((c) => !(p.catPropias || []).some((x) => x.nombre === c.nombre && x.tipo === c.tipo)));
      const iconos = Object.assign({}, local.iconos || {}, p.iconos || {});
      const catOcultas = [...new Set((p.catOcultas || []).concat(local.catOcultas || []))];
      ops.push((b) => b.set(refs.perfil, Object.assign({}, p, { presupuestos, tarjetas, pagos, metas, fijos, deudas, catPropias, catOcultas, iconos, actualizado: Date.now() })));
    }
  }
  await enTandas(ops);
  const subidos = propios ? local.movimientos.filter((m) => !enNube.has(m.id)).length : 0;
  F.desdeNube({ cuenta: uid, ...(propios ? {} : { movimientos: [], presupuestos: {}, tarjetas: [], pagos: [], metas: [], fijos: [], deudas: [], catPropias: [], catOcultas: [], iconos: {} }) });
  if (subidos) F.aviso('Se subieron ' + subidos + ' movimiento(s) de este dispositivo a tu cuenta.');
}

/* ---------- Escuchar la nube en vivo ---------- */
function escuchar() {
  const { onSnapshot } = api;
  desuscribir.push(onSnapshot(refs.movs, (snap) => {
    const movimientos = []; snap.forEach((s) => movimientos.push(s.data()));
    F.desdeNube({ movimientos });
  }, errorNube));
  desuscribir.push(onSnapshot(refs.perfil, (s) => {
    if (!s.exists()) return;
    const p = s.data();
    F.desdeNube({ presupuestos: p.presupuestos || {}, cotizacion: p.cotizacion || null, ajustes: p.ajustes || { monedaVista: 'UYU' },
      tarjetas: p.tarjetas || [], pagos: p.pagos || [], metas: p.metas || [], fijos: p.fijos || [], deudas: p.deudas || [],
      catPropias: p.catPropias || [], catOcultas: p.catOcultas || [], iconos: p.iconos || {} });
  }, errorNube));
}
function dejarDeEscuchar() { desuscribir.forEach((f) => f()); desuscribir = []; }

/* ---------- Arranque ---------- */
async function iniciar() {
  const cfg = window.FIREBASE_CONFIG;
  if (!cfg) { mostrarSinCuenta('Tus datos se guardan solo en este dispositivo. La nube todavía no está configurada.'); return; }
  estado.textContent = 'Conectando con la nube…';
  try {
    const [app, auth, fs] = await Promise.all([
      import(BASE + 'firebase-app.js'), import(BASE + 'firebase-auth.js'), import(BASE + 'firebase-firestore.js')
    ]);
    const firebase = app.initializeApp(cfg);
    const authI = auth.getAuth(firebase);
    authI.languageCode = 'es';
    const db = fs.initializeFirestore(firebase, {
      localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() })
    });
    api = { ...auth, ...fs, auth: authI, db };
  } catch (e) {
    console.error(e);
    api = null;
    mostrarSinCuenta('No se pudo conectar con la nube (¿sin internet?). Tus datos siguen en este dispositivo.');
    return;
  }

  api.onAuthStateChanged(api.auth, async (u) => {
    dejarDeEscuchar();
    usuario = u;
    if (!u) {
      refs = null;
      mostrarSinCuenta('Tus datos se guardan solo en este dispositivo.');
      return;
    }
    mostrarConCuenta(u);
    refs = { db: api.db, perfil: api.doc(api.db, 'usuarios', u.uid), movs: api.collection(api.db, 'usuarios', u.uid, 'movimientos') };
    try { await unir(u.uid); } catch (e) { errorNube(e); }
    escuchar();
  });
  api.getRedirectResult(api.auth).catch(() => {});
}

async function entrar() {
  if (!api) return;
  const proveedor = new api.GoogleAuthProvider();
  proveedor.setCustomParameters({ prompt: 'select_account' });
  try {
    await api.signInWithPopup(api.auth, proveedor);
  } catch (e) {
    if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) {
      return api.signInWithRedirect(api.auth, proveedor);
    }
    if (e && e.code === 'auth/popup-closed-by-user') return;
    if (e && e.code === 'auth/unauthorized-domain') { F.aviso('Falta autorizar este sitio en Firebase (Authentication → Configuración → Dominios autorizados).'); return; }
    console.error(e); F.aviso('No se pudo entrar. Probá de nuevo.');
  }
}

async function salir() {
  if (!confirm('¿Salir de la cuenta? Tus datos quedan guardados en la nube y se borran de este dispositivo.')) return;
  dejarDeEscuchar();
  await api.signOut(api.auth);
  localStorage.removeItem(CLAVE_PEND);
  F.limpiar();
  F.aviso('Saliste de la cuenta');
}

btnEntrar.addEventListener('click', entrar);
$('#banner-entrar').addEventListener('click', entrar);
btnSalir.addEventListener('click', salir);
iniciar();
