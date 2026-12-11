/* Mis Finanzas — etapa 1: todo se guarda en este dispositivo (localStorage). */
(function () {
  'use strict';

  const CLAVE = 'finanzas.v1';
  const API_DOLAR = 'https://uy.dolarapi.com/v1/cotizaciones/usd';

  const CATEGORIAS_BASE = {
    gasto: [
      ['Súper y almacén', '🛒'], ['Comida afuera', '🍽️'], ['Transporte', '🚌'], ['Casa y alquiler', '🏠'],
      ['Servicios (UTE, OSE, internet)', '💡'], ['Salud', '🩺'], ['Estudio', '📚'], ['Ropa', '👕'],
      ['Salidas y ocio', '🎉'], ['Regalos', '🎁'], ['Otros gastos', '•']
    ],
    ingreso: [
      ['Sueldo', '💼'], ['Trabajos extra', '🛠️'], ['Regalos recibidos', '🎁'], ['Otros ingresos', '•']
    ]
  };
  /** Categorías de base más las propias; el ícono puede cambiarlo cada uno (emoji o imagen chica). */
  const catPropias = () => datos.catPropias || (datos.catPropias = []);
  const iconosPropios = () => datos.iconos || (datos.iconos = {});
  const CATEGORIAS = {
    get gasto() { return listaCats('gasto'); },
    get ingreso() { return listaCats('ingreso'); }
  };
  const catOcultas = () => datos.catOcultas || (datos.catOcultas = []);
  /** Las de base (salvo las borradas o renombradas, que van en su lugar), después las propias y al final "Otros". */
  function listaCats(tipo) {
    const base = CATEGORIAS_BASE[tipo], otros = base[base.length - 1], propias = catPropias().filter((c) => c.tipo === tipo), out = [];
    base.slice(0, -1).forEach(([n, i]) => {
      if (!catOcultas().includes(n)) out.push([n, i]);
      else { const r = propias.find((c) => c.reemplaza === n); if (r) out.push([r.nombre, r.icono]); }
    });
    propias.filter((c) => !c.reemplaza || !base.some(([n]) => n === c.reemplaza)).forEach((c) => out.push([c.nombre, c.icono]));
    out.push(otros);
    return out.map(([n, i]) => [n, iconosPropios()[n] || i]);
  }
  const esOtros = (cat) => cat === 'Otros gastos' || cat === 'Otros ingresos';
  /** Cambia el nombre de una categoría y de todo lo que la usa (movimientos, gastos fijos, topes, logo). */
  function renombrarCat(viejo, nuevo, tipo) {
    const propia = catPropias().find((c) => c.nombre === viejo && c.tipo === tipo);
    if (propia) propia.nombre = nuevo;
    else { catOcultas().push(viejo); catPropias().push({ tipo, nombre: nuevo, icono: iconoDe(viejo), reemplaza: viejo }); delete iconosPropios()[viejo]; }
    datos.movimientos.filter((m) => m.categoria === viejo && m.tipo === tipo).forEach((m) => { m.categoria = nuevo; m.editado = Date.now(); nube('mov', m); });
    fijos().filter((f) => f.categoria === viejo && (f.tipo || 'gasto') === tipo).forEach((f) => { f.categoria = nuevo; });
    if (datos.presupuestos && datos.presupuestos[viejo] !== undefined) { datos.presupuestos[nuevo] = datos.presupuestos[viejo]; delete datos.presupuestos[viejo]; }
  }
  const ICONO_BASE = Object.fromEntries([...CATEGORIAS_BASE.gasto, ...CATEGORIAS_BASE.ingreso]);
  const iconoDe = (cat) => iconosPropios()[cat] || (catPropias().find((c) => c.nombre === cat) || {}).icono || ICONO_BASE[cat] || '•';
  /** HTML del ícono: emoji o imagen subida. */
  const icoHTML = (cat) => { const i = iconoDe(cat); return /^data:image\//.test(i) ? '<img src="' + i + '" alt="">' : esc(i); };

  /* ---------- Datos ---------- */
  function vacio() {
    return { version: 1, movimientos: [], presupuestos: {}, cotizacion: null, ajustes: { monedaVista: 'UYU' }, tarjetas: [], pagos: [], metas: [], fijos: [], deudas: [] };
  }
  function cargar() {
    try {
      const d = JSON.parse(localStorage.getItem(CLAVE));
      if (d && Array.isArray(d.movimientos)) return Object.assign(vacio(), d);
    } catch (e) { /* datos dañados: arrancamos de cero */ }
    return vacio();
  }
  let datos = cargar();
  function guardar() { localStorage.setItem(CLAVE, JSON.stringify(datos)); }
  /** Avisa a la nube (si hay sesión) qué cambió: 'mov', 'borrar', 'perfil' o 'todo'. */
  function nube(tipo, dato) { if (window.Nube && window.Nube.cambio) window.Nube.cambio(tipo, dato); }

  /* ---------- Utilidades ---------- */
  const $ = (s) => document.querySelector(s);
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hoyISO = () => { const d = new Date(); return iso(d); };
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  const clave = (y, m) => y + '-' + String(m + 1).padStart(2, '0');
  const nf = new Intl.NumberFormat('es-UY', { maximumFractionDigits: 0 });
  const nf2 = new Intl.NumberFormat('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function dinero(v, moneda) {
    const s = (moneda === 'USD' ? 'US$ ' : '$ ');
    const n = Math.abs(v) < 1000 && moneda === 'USD' ? nf2.format(Math.abs(v)) : nf.format(Math.abs(v));
    return (v < 0 ? '−' : '') + s + n;
  }
  const may = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  function aviso(t) {
    const a = $('#aviso'); a.textContent = t; a.classList.add('ver');
    clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove('ver'), 2600);
  }
  const cot = () => (datos.cotizacion && datos.cotizacion.valor) || null;

  /** Pasa un monto a pesos con la cotización guardada en el movimiento (o la actual). Sin cotización, devuelve null. */
  function aPesos(m) {
    if (m.moneda === 'UYU') return m.monto;
    const c = m.cot || cot(); return c ? m.monto * c : null;
  }
  /** Monto en la moneda de vista elegida. */
  function enVista(pesos) {
    if (datos.ajustes.monedaVista === 'USD' && cot()) return pesos / cot();
    return pesos;
  }
  const monVista = () => (datos.ajustes.monedaVista === 'USD' && cot()) ? 'USD' : 'UYU';

  /* ---------- Tarjetas ---------- */
  const tarjetas = () => datos.tarjetas || (datos.tarjetas = []);
  const pagos = () => datos.pagos || (datos.pagos = []);
  const tarjeta = (id) => tarjetas().find((t) => t.id === id);
  /** Compra con tarjeta de crédito: no cuenta en el saldo hasta pagar el resumen. */
  const esCredito = (m) => { const t = m.tipo === 'gasto' && m.medio && tarjeta(m.medio); return !!(t && t.tipo === 'credito'); };
  const redondo = (v) => Math.round(v * 100) / 100;
  function sumarMeses(k, n) { const [y, m] = k.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return clave(d.getFullYear(), d.getMonth()); }
  /** Mes (AAAA-MM) del resumen donde cae una compra hecha en esa fecha. Lo comprado el día del cierre ya va al resumen siguiente. */
  function resumenDe(fechaISO, t) {
    const [y, m, d] = fechaISO.split('-').map(Number);
    const k = clave(y, m - 1);
    return d >= Math.min(t.cierre, new Date(y, m, 0).getDate()) ? sumarMeses(k, 1) : k;
  }
  const diaEn = (k, dia) => { const [y, m] = k.split('-').map(Number); return iso(new Date(y, m - 1, Math.min(dia, new Date(y, m, 0).getDate()))); };
  const fechaCierre = (k, t) => diaEn(k, t.cierre);
  /** El vencimiento es en el mismo mes del cierre si el día es posterior; si no, en el mes siguiente. */
  const fechaVence = (k, t) => diaEn(t.vence > t.cierre ? k : sumarMeses(k, 1), t.vence);
  function cuotasDe(m, t) {
    const n = Math.max(1, Math.min(36, m.cuotas || 1));
    const base = Math.floor(m.monto * 100 / n) / 100, r0 = resumenDe(m.fecha, t), out = [];
    for (let i = 0; i < n; i++) out.push({ resumen: sumarMeses(r0, i), monto: i === n - 1 ? redondo(m.monto - base * (n - 1)) : base, moneda: m.moneda, n: i + 1, de: n, mov: m });
    return out;
  }
  /** Cuotas que se pagaron antes de cargar la compra. Si no se indicó a mano, las de resúmenes que ya habían cerrado el día que se anotó. */
  function cuotasPagasAuto(m, t) {
    const cargada = iso(new Date(m.creado || m.editado || Date.now()));
    return cuotasDe(m, t).filter((c) => c.de > 1 && fechaCierre(c.resumen, t) <= cargada).length;
  }
  const cuotasPagas = (m, t) => Number.isInteger(m.cuotasPagas) ? Math.min(m.cuotasPagas, m.cuotas || 1) : cuotasPagasAuto(m, t);
  /** Todos los resúmenes de una tarjeta de crédito, con lo que hay que pagar y lo pagado, por moneda. */
  function resumenesDe(t) {
    const R = {};
    const get = (k) => R[k] || (R[k] = { clave: k, UYU: 0, USD: 0, pagUYU: 0, pagUSD: 0, items: [], pagos: [] });
    datos.movimientos.filter((m) => m.tipo === 'gasto' && m.medio === t.id)
      .forEach((m) => {
        const pagas = cuotasPagas(m, t);
        cuotasDe(m, t).forEach((c) => {
          const r = get(c.resumen); r[c.moneda] = redondo(r[c.moneda] + c.monto); r.items.push(c);
          if (c.de > 1 && c.n <= pagas) {
            c.previa = true;
            const pk = c.moneda === 'USD' ? 'pagUSD' : 'pagUYU'; r[pk] = redondo(r[pk] + c.monto);
          }
        });
      });
    pagos().filter((p) => p.tarjeta === t.id).forEach((p) => { const r = get(p.resumen); r.pagUYU = redondo(r.pagUYU + (p.UYU || 0)); r.pagUSD = redondo(r.pagUSD + (p.USD || 0)); r.pagos.push(p); });
    for (const r of Object.values(R)) {
      r.faltaUYU = Math.max(0, redondo(r.UYU - r.pagUYU)); r.faltaUSD = Math.max(0, redondo(r.USD - r.pagUSD));
      r.pagado = (r.UYU > 0 || r.USD > 0) && r.faltaUYU === 0 && r.faltaUSD === 0;
      r.cerrado = hoyISO() >= fechaCierre(r.clave, t);
      r.vence = fechaVence(r.clave, t);
    }
    return R;
  }
  /** Lo que se debe en total (todas las cuotas sin pagar), por moneda. */
  function deudaDe(t) {
    let UYU = 0, USD = 0;
    Object.values(resumenesDe(t)).forEach((r) => { UYU += r.faltaUYU; USD += r.faltaUSD; });
    return { UYU: redondo(UYU), USD: redondo(USD) };
  }
  const pagoEnPesos = (p) => (p.UYU || 0) + (p.USD || 0) * (p.cot || cot() || 0);
  const fechaCorta = (f) => new Date(f + 'T12:00').toLocaleDateString('es-UY', { day: 'numeric', month: 'short' });
  const nombreMes = (k) => { const [y, m] = k.split('-').map(Number); return may(new Date(y, m - 1, 1).toLocaleDateString('es-UY', { month: 'long', year: 'numeric' })); };
  const diasHasta = (f) => Math.round((new Date(f + 'T12:00') - new Date(hoyISO() + 'T12:00')) / 864e5);

  /* ---------- Estado de la vista ---------- */
  const hoy = new Date();
  let anio = hoy.getFullYear(), mes = hoy.getMonth();
  let vista = 'inicio';
  const movsDelMes = (y = anio, m = mes) => datos.movimientos.filter((x) => x.fecha.slice(0, 7) === clave(y, m));

  /**
   * Totales de un mes. El saldo es la plata que entró y salió: las compras con crédito no cuentan,
   * sí los pagos de resumen hechos ese mes. Por categoría (presupuesto y resumen) cuenta lo que compraste; de las compras en cuotas, la cuota de ese mes.
   */
  const enCuotas = (m) => esCredito(m) && m.cuotas > 1;
  /** Lo consumido en el mes k, para topes y gráficos: las compras del mes y, de las compras en cuotas,
   *  solo la cuota que se cobra ese mes (en el resumen de ese mes), aunque la compra sea de antes. */
  function consumosDe(lista, k) {
    const out = [];
    lista.forEach((m) => { if (m.tipo === 'gasto' && !(k && enCuotas(m))) out.push({ m, p: aPesos(m) }); });
    if (k) datos.movimientos.filter(enCuotas).forEach((m) => {
      cuotasDe(m, tarjeta(m.medio)).filter((c) => c.resumen === k)
        .forEach((c) => out.push({ m, p: aPesos(Object.assign({}, m, { monto: c.monto })), cuota: c }));
    });
    return out;
  }
  function totales(lista, k) {
    let ing = 0, gas = 0, sinConv = 0, credito = 0, pagado = 0, consumo = 0;
    const porCat = {};
    for (const m of lista) {
      const p = aPesos(m);
      if (p === null) { sinConv++; continue; }
      if (m.tipo === 'ingreso') { ing += p; continue; }
      if (esCredito(m)) credito += p; else gas += p;
    }
    for (const x of consumosDe(lista, k)) {
      if (x.p === null) continue;
      porCat[x.m.categoria] = (porCat[x.m.categoria] || 0) + x.p; consumo += x.p;
    }
    let ahorro = 0;
    if (k) pagos().filter((x) => x.fecha.slice(0, 7) === k).forEach((x) => { pagado += pagoEnPesos(x); });
    if (k) metas().forEach((mt) => (mt.aportes || []).filter((a) => a.fecha.slice(0, 7) === k)
      .forEach((a) => { ahorro += mt.moneda === 'USD' ? a.monto * (a.cot || cot() || 0) : a.monto; }));
    let deudasNeto = 0;
    if (k) deudas().forEach((d) => {
      const signo = d.tipo === 'debo' ? 1 : -1; // debo: entra plata al pedirla y sale al pagar
      const enPesos = (v, c) => d.moneda === 'USD' ? v * (c || cot() || 0) : v;
      if (d.mueve && d.fecha.slice(0, 7) === k) deudasNeto += signo * enPesos(d.monto, d.cot);
      (d.pagos || []).filter((x) => x.fecha.slice(0, 7) === k).forEach((x) => { deudasNeto -= signo * enPesos(x.monto, x.cot); });
    });
    gas += pagado;
    return { ing, gas, sinConv, porCat, credito, pagado, consumo, ahorro, deudasNeto };
  }

  /* ---------- Render ---------- */
  function render() {
    const nombre = new Date(anio, mes, 1).toLocaleDateString('es-UY', { month: 'long', year: 'numeric' });
    $('#titulo-mes').textContent = may(nombre);
    document.querySelectorAll('.vista').forEach((v) => { v.hidden = v.id !== 'v-' + vista; });
    document.querySelectorAll('.tabs button').forEach((b) => {
      const on = b.dataset.ir === vista; b.classList.toggle('activa', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    renderCotizacion();
    if (vista === 'inicio') renderInicio();
    if (vista === 'movimientos') renderMovimientos();
    if (vista === 'presupuesto') { renderPresupuesto(); renderFijos(); renderMetas(); renderDeudas(); }
    if (vista === 'resumen') renderResumen();
    if (vista === 'tarjetas') renderTarjetas();
  }

  function renderCotizacion() {
    const c = datos.cotizacion;
    if (!c) {
      $('#cotiz-valor').textContent = 'Sin cargar';
      $('#cotiz-info').textContent = 'Hace falta para sumar pesos y dólares juntos.';
      return;
    }
    $('#cotiz-valor').textContent = 'US$ 1 = $ ' + nf2.format(c.valor);
    const f = new Date(c.fecha).toLocaleString('es-UY', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    $('#cotiz-info').textContent = (c.fuente === 'manual' ? 'Cargada a mano' : 'Venta, ' + c.fuente) + ' · ' + f;
  }

  function itemMov(m) {
    const signo = m.tipo === 'gasto' ? -1 : 1;
    const fecha = new Date(m.fecha + 'T12:00').toLocaleDateString('es-UY', { day: 'numeric', month: 'short' });
    return '<li><button class="mov" data-id="' + esc(m.id) + '">' +
      '<span class="ico" aria-hidden="true">' + icoHTML(m.categoria) + '</span>' +
      '<span class="txt"><span class="cat">' + esc(m.nota || m.categoria) + '</span>' +
      '<span class="det">' + esc(fecha) + (m.nota ? ' · ' + esc(m.categoria) : '') + medioTxt(m) + (m.dividido ? ' · 👥 dividido con ' + m.dividido : '') + '</span></span>' +
      '<span class="monto ' + m.tipo + '">' + (signo < 0 ? '−' : '+') + dinero(m.monto, m.moneda).replace('−', '') + '</span>' +
      '</button></li>';
  }
  function medioTxt(m) {
    const t = m.medio && tarjeta(m.medio); if (!t) return '';
    return ' · 💳 ' + esc(t.nombre) + (t.tipo === 'credito' && m.cuotas > 1 ? ' en ' + m.cuotas + ' cuotas' : '');
  }
  const ordenar = (a, b) => (b.fecha.localeCompare(a.fecha)) || (b.creado || 0) - (a.creado || 0);

  function renderInicio() {
    const lista = movsDelMes();
    const t = totales(lista, clave(anio, mes));
    const mv = monVista();
    $('#saldo-mes').textContent = dinero(enVista(t.ing - t.gas - t.ahorro + t.deudasNeto), mv);
    $('#tot-ing').textContent = dinero(enVista(t.ing), mv);
    $('#tot-gas').textContent = dinero(enVista(t.gas), mv);
    const notas = [];
    if (t.sinConv) notas.push('Hay ' + t.sinConv + ' movimiento(s) en dólares que no se suman: cargá la cotización.');
    else if (lista.some((m) => m.moneda === 'USD')) notas.push('Incluye dólares convertidos con la cotización guardada.');
    if (t.credito) notas.push('Compraste ' + dinero(t.credito, 'UYU') + ' con tarjeta de crédito: se descuenta cuando pagás el resumen.');
    if (t.pagado) notas.push('Los gastos incluyen ' + dinero(t.pagado, 'UYU') + ' de pagos de tarjeta.');
    if (t.deudasNeto) notas.push('Las deudas ' + (t.deudasNeto > 0 ? 'suman ' : 'restan ') + dinero(Math.abs(t.deudasNeto), 'UYU') + ' al saldo de este mes (pagos, cobros y préstamos).');
    if (t.ahorro > 0) notas.push('Apartaste ' + dinero(t.ahorro, 'UYU') + ' para tus metas (ya descontado del saldo).');
    else if (t.ahorro < 0) notas.push('Retiraste ' + dinero(-t.ahorro, 'UYU') + ' de tus metas (sumado al saldo).');
    $('#nota-conv').textContent = notas.join(' ');

    // Alertas de presupuesto
    const al = [];
    for (const [cat, tope] of Object.entries(datos.presupuestos)) {
      if (!tope) continue;
      const g = t.porCat[cat] || 0; const p = g / tope;
      if (p >= 1) al.push('<div class="alerta critico" role="alert"><span aria-hidden="true">⛔</span><span>Te pasaste en <b>' + esc(cat) + '</b>: ' + dinero(g, 'UYU') + ' de ' + dinero(tope, 'UYU') + '.</span></div>');
      else if (p >= 0.8) al.push('<div class="alerta aviso"><span aria-hidden="true">⚠️</span><span>Ya usaste el ' + Math.round(p * 100) + ' % de <b>' + esc(cat) + '</b> (' + dinero(g, 'UYU') + ' de ' + dinero(tope, 'UYU') + ').</span></div>');
    }
    for (const tj of tarjetas().filter((x) => x.tipo === 'credito')) {
      for (const r of Object.values(resumenesDe(tj))) {
        if (!r.cerrado || r.pagado || (!r.faltaUYU && !r.faltaUSD)) continue;
        const dias = diasHasta(r.vence);
        const monto = [r.faltaUYU ? dinero(r.faltaUYU, 'UYU') : '', r.faltaUSD ? dinero(r.faltaUSD, 'USD') : ''].filter(Boolean).join(' y ');
        if (dias < 0) al.push('<div class="alerta critico" role="alert"><span aria-hidden="true">💳</span><span>Venció el resumen de <b>' + esc(tj.nombre) + '</b> el ' + fechaCorta(r.vence) + ': faltan ' + monto + '. <button class="link" data-ir="tarjetas">Ver</button></span></div>');
        else if (dias <= 5) al.push('<div class="alerta aviso"><span aria-hidden="true">💳</span><span>El resumen de <b>' + esc(tj.nombre) + '</b> vence ' + (dias === 0 ? 'hoy' : dias === 1 ? 'mañana' : 'el ' + fechaCorta(r.vence)) + ': ' + monto + '. <button class="link" data-ir="tarjetas">Ver</button></span></div>');
      }
    }
    if (clave(anio, mes) === hoyISO().slice(0, 7)) {
      for (const f of fijosPendientes()) {
        const dias = diasHasta(f.vence);
        if (f.tipo === 'ingreso') {
          if (dias <= 0) al.push('<div class="alerta info"><span aria-hidden="true">💼</span><span>¿Ya cobraste <b>' + esc(f.nombre) + '</b> (' + dinero(f.monto, f.moneda) + ')? <button class="link" data-pagar-fijo="' + esc(f.id) + '">Anotar cobro</button></span></div>');
          continue;
        }
        const txt = '<b>' + esc(f.nombre) + '</b> (' + dinero(f.monto, f.moneda) + ')';
        const btn = ' <button class="link" data-pagar-fijo="' + esc(f.id) + '">Anotar pago</button>';
        if (dias < 0) al.push('<div class="alerta critico" role="alert"><span aria-hidden="true">📅</span><span>Venció ' + txt + ' el ' + fechaCorta(f.vence).replace(/\.$/, '') + '.' + btn + '</span></div>');
        else if (dias <= 3) al.push('<div class="alerta aviso"><span aria-hidden="true">📅</span><span>' + txt + ' vence ' + (dias === 0 ? 'hoy' : dias === 1 ? 'mañana' : 'el ' + fechaCorta(f.vence).replace(/\.$/, '')) + '.' + btn + '</span></div>');
      }
    }
    for (const d of deudas()) {
      const falta = restaDeuda(d); if (!d.vence || falta <= 0) continue;
      const dias = diasHasta(d.vence);
      if (dias > 5) continue;
      const quien = d.tipo === 'debo' ? 'Le debés ' + dinero(falta, d.moneda) + ' a <b>' + esc(d.persona) + '</b>' : '<b>' + esc(d.persona) + '</b> te debe ' + dinero(falta, d.moneda);
      const cuando = dias < 0 ? ': venció el ' + fechaCorta(d.vence).replace(/\.$/, '') : dias === 0 ? ': vence hoy' : ': vence el ' + fechaCorta(d.vence).replace(/\.$/, '');
      al.push('<div class="alerta ' + (dias < 0 && d.tipo === 'debo' ? 'critico' : 'aviso') + '"><span aria-hidden="true">🤝</span><span>' + quien + cuando + '. <button class="link" data-ir="presupuesto">Ver</button></span></div>');
    }
    $('#alertas').innerHTML = al.join('');

    const ult = lista.slice().sort(ordenar).slice(0, 5);
    $('#ultimos').innerHTML = ult.length ? ult.map(itemMov).join('')
      : '<li><p class="vacio">Todavía no hay movimientos este mes. Tocá <b>+</b> para anotar el primero.</p></li>';
  }

  function renderMovimientos() {
    const q = $('#f-buscar').value.trim().toLowerCase();
    const tipo = $('#f-tipo').value;
    const lista = movsDelMes().filter((m) => (!tipo || m.tipo === tipo) &&
      (!q || (m.categoria + ' ' + (m.nota || '')).toLowerCase().includes(q))).sort(ordenar);
    if (!lista.length) { $('#lista-movs').innerHTML = '<p class="vacio">No hay movimientos para mostrar.</p>'; return; }
    let html = '', dia = '';
    for (const m of lista) {
      if (m.fecha !== dia) {
        if (dia) html += '</ul></div>';
        dia = m.fecha;
        const t = new Date(m.fecha + 'T12:00').toLocaleDateString('es-UY', { weekday: 'long', day: 'numeric', month: 'long' });
        html += '<p class="dia">' + esc(may(t)) + '</p><div class="tarjeta"><ul class="lista-mov">';
      }
      html += itemMov(m);
    }
    $('#lista-movs').innerHTML = html + '</ul></div>';
  }

  function renderPresupuesto() {
    const t = totales(movsDelMes(), clave(anio, mes));
    $('#lista-pres').innerHTML = '<div class="tarjeta">' + CATEGORIAS.gasto.map(([cat], i) => {
      const tope = datos.presupuestos[cat] || 0;
      const g = t.porCat[cat] || 0;
      const p = tope ? g / tope : 0;
      const cls = p >= 1 ? 'pasado' : p >= 0.8 ? 'alto' : '';
      const txt = tope ? dinero(g, 'UYU') + ' de ' + dinero(tope, 'UYU') + ' · ' +
        (p >= 1 ? 'te pasaste ' + dinero(g - tope, 'UYU') : 'quedan ' + dinero(tope - g, 'UYU'))
        : (g ? 'Gastado: ' + dinero(g, 'UYU') + ' · sin tope' : 'Sin tope');
      return '<div class="pres"><div class="pres-cab"><label for="p' + i + '">' + '<span class="ico-chico">' + icoHTML(cat) + '</span> ' + esc(cat) + '</label>' +
        '<input id="p' + i + '" type="number" inputmode="numeric" min="0" step="100" placeholder="Tope $" data-cat="' + esc(cat) + '" value="' + (tope || '') + '"></div>' +
        (tope ? '<div class="barra" role="progressbar" aria-label="' + esc(cat) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.min(100, Math.round(p * 100)) + '"><i class="' + cls + '" style="width:' + Math.min(100, p * 100) + '%"></i></div>' : '') +
        '<p class="pres-txt">' + txt + '</p></div>';
    }).join('') + '</div>';
  }

  let periodoRes = 'mes';
  /** Gastos agrupados por concepto dentro de una categoría (los sin concepto van juntos). */
  function porConcepto(lista, cat) {
    const g = {};
    lista.filter((x) => x.m.categoria === cat).forEach(({ m, p }) => {
      if (p === null) return;
      const nom = (m.nota || '').trim(), k = nom.toLowerCase() || '~';
      (g[k] || (g[k] = { nom: nom || 'Sin concepto', v: 0, n: 0 })).v += p; g[k].n++;
    });
    return Object.values(g).sort((a, b) => b.v - a.v);
  }
  function renderResumen() {
    const esAnio = periodoRes === 'anio';
    const hoy = new Date();
    // Meses del período: los 12 del año elegido, o los últimos 6 hasta el mes elegido.
    const lista = [];
    if (esAnio) for (let i = 0; i < 12; i++) lista.push(new Date(anio, i, 1));
    else for (let i = 5; i >= 0; i--) lista.push(new Date(anio, mes - i, 1));
    const meses = lista.map((d) => {
      const movs = movsDelMes(d.getFullYear(), d.getMonth());
      const tt = totales(movs, clave(d.getFullYear(), d.getMonth()));
      return { n: d.toLocaleDateString('es-UY', { month: 'short' }).replace('.', ''), nl: d.toLocaleDateString('es-UY', { month: 'long', year: 'numeric' }), ing: tt.ing, gas: tt.gas, t: tt, movs: consumosDe(movs, clave(d.getFullYear(), d.getMonth())) };
    });

    // 1) Gastos por categoría: barras horizontales, un solo tono, ordenadas. Tocando una se ve en qué conceptos se fue.
    let t, movs, nMeses = 1;
    if (esAnio) {
      t = { porCat: {}, consumo: 0, ing: 0, gas: 0 }; movs = [];
      meses.forEach((m) => {
        Object.entries(m.t.porCat).forEach(([c, v]) => { t.porCat[c] = (t.porCat[c] || 0) + v; });
        t.consumo += m.t.consumo; t.ing += m.ing; t.gas += m.gas; movs = movs.concat(m.movs);
      });
      // Meses que cuentan para el promedio: hasta hoy si es el año en curso, y desde el primer mes con gastos.
      const ultimo = anio === hoy.getFullYear() ? hoy.getMonth() : anio > hoy.getFullYear() ? -1 : 11;
      const primero = meses.findIndex((m) => m.t.consumo > 0);
      nMeses = primero < 0 || ultimo < primero ? 0 : ultimo - primero + 1;
    } else {
      t = totales(movsDelMes(), clave(anio, mes)); movs = consumosDe(movsDelMes(), clave(anio, mes));
    }
    $('#t-graf-cat').textContent = esAnio ? 'Gastos de ' + anio + ' por categoría (en pesos)' : 'Gastos del mes por categoría (en pesos)';
    $('#nota-graf-cat').textContent = esAnio && nMeses ? 'Total del año y promedio por mes (' + nMeses + (nMeses === 1 ? ' mes' : ' meses') + '). Tocá una categoría para ver en qué se fue.' : 'Tocá una categoría para ver en qué se fue.';
    const filas = Object.entries(t.porCat).sort((a, b) => b[1] - a[1]);
    const max = filas.length ? filas[0][1] : 0;
    $('#graf-cat').innerHTML = filas.length
      ? filas.map(([c, v]) => {
          const conc = porConcepto(movs, c);
          return '<details class="graf-cat-det"><summary class="graf-cat-fila" title="' + esc(c) + ': ' + dinero(v, 'UYU') + ' (' + Math.round(v / t.consumo * 100) + ' %)">' +
            '<span>' + esc(c) + '</span><span class="b"><i style="width:' + (v / max * 100) + '%"></i></span>' +
            '<span class="v">' + dinero(v, 'UYU') + (esAnio && nMeses ? '<small>' + dinero(v / nMeses, 'UYU') + '/mes</small>' : '') + '</span></summary>' +
            '<ul class="items-res">' + conc.map((x) => '<li><span>' + esc(x.nom) + (x.n > 1 ? ' <small>(' + x.n + ' veces)</small>' : '') + '</span><b>' + dinero(x.v, 'UYU') + '</b></li>').join('') + '</ul></details>';
        }).join('')
      : '<p class="vacio">' + (esAnio ? 'Sin gastos en ' + anio + '.' : 'Sin gastos este mes.') + '</p>';

    // Totales del año
    const tot = $('#res-totales');
    tot.hidden = !esAnio;
    if (esAnio) tot.innerHTML = '<h3>' + anio + ' en números</h3><div class="res-nums">' +
      '<div><span>Ingresos</span><b>' + dinero(t.ing, 'UYU') + '</b></div>' +
      '<div><span>Gastos</span><b>' + dinero(t.consumo, 'UYU') + '</b></div>' +
      '<div><span>Gasto promedio por mes</span><b>' + (nMeses ? dinero(t.consumo / nMeses, 'UYU') : '—') + '</b></div></div>';

    // 2) Ingresos y gastos por mes: barras agrupadas.
    $('#t-graf-meses').textContent = esAnio ? 'Ingresos y gastos de ' + anio + ' (en pesos)' : 'Ingresos y gastos, últimos 6 meses (en pesos)';
    const W = 340, H = 190, pl = 40, pb = 22, pt = 8;
    const top = Math.max(1, ...meses.map((m) => Math.max(m.ing, m.gas)));
    const paso = escalaPaso(top);
    const techo = Math.ceil(top / paso) * paso;
    const y = (v) => pt + (H - pt - pb) * (1 - v / techo);
    const ancho = (W - pl) / meses.length, bw = Math.min(16, ancho / 3);
    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-labelledby="t-graf-meses">';
    for (let v = 0; v <= techo; v += paso) {
      svg += '<line x1="' + pl + '" x2="' + W + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="currentColor" stroke-opacity=".12"/>' +
        '<text x="' + (pl - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + abreviar(v) + '</text>';
    }
    meses.forEach((m, i) => {
      const cx = pl + ancho * i + ancho / 2;
      const barra = (v, x, color) => v > 0
        ? '<path d="' + barraRedonda(x, y(v), bw, y(0) - y(v)) + '" fill="var(' + color + ')"/>' : '';
      svg += barra(m.ing, cx - bw - 1, '--serie-1') + barra(m.gas, cx + 1, '--serie-2');
      svg += '<text x="' + cx + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(m.n) + '</text>';
      svg += '<rect class="hit" data-i="' + i + '" x="' + (pl + ancho * i) + '" y="' + pt + '" width="' + ancho + '" height="' + (H - pt - pb) + '" fill="transparent"/>';
    });
    svg += '</svg><div class="tip" hidden></div>';
    const cont = $('#graf-meses'); cont.innerHTML = svg;
    const tip = cont.querySelector('.tip');
    cont.querySelectorAll('.hit').forEach((r) => {
      const mostrar = () => {
        const m = meses[+r.dataset.i];
        tip.innerHTML = '<b>' + esc(may(m.nl)) + '</b><br>Ingresos ' + dinero(m.ing, 'UYU') + '<br>Gastos ' + dinero(m.gas, 'UYU');
        const box = r.getBoundingClientRect(), cb = cont.getBoundingClientRect();
        tip.hidden = false; const tw = tip.offsetWidth;
        const cx = box.left - cb.left + box.width / 2;
        tip.style.left = Math.max(tw / 2, Math.min(cb.width - tw / 2, cx)) + 'px'; tip.style.top = '30px';
      };
      r.addEventListener('pointerenter', mostrar); r.addEventListener('click', mostrar);
      r.addEventListener('pointerleave', () => { tip.hidden = true; });
    });
    $('#tabla-meses').innerHTML = '<table><thead><tr><th>Mes</th><th>Ingresos</th><th>Gastos</th><th>Saldo</th></tr></thead><tbody>' +
      meses.map((m) => '<tr><td>' + esc(may(m.nl)) + '</td><td>' + dinero(m.ing, 'UYU') + '</td><td>' + dinero(m.gas, 'UYU') + '</td><td>' + dinero(m.ing - m.gas, 'UYU') + '</td></tr>').join('') +
      '</tbody></table>';
  }
  function escalaPaso(max) {
    const crudo = max / 4, p = Math.pow(10, Math.floor(Math.log10(crudo)));
    const n = crudo / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
  }
  function abreviar(v) { return v >= 1e6 ? (v / 1e6).toLocaleString('es-UY') + ' M' : v >= 1000 ? (v / 1000).toLocaleString('es-UY') + ' mil' : String(v); }
  function barraRedonda(x, yTop, w, h) {
    const r = Math.min(4, h, w / 2);
    return 'M' + x + ',' + (yTop + h) + 'V' + (yTop + r) + 'Q' + x + ',' + yTop + ' ' + (x + r) + ',' + yTop +
      'H' + (x + w - r) + 'Q' + (x + w) + ',' + yTop + ' ' + (x + w) + ',' + (yTop + r) + 'V' + (yTop + h) + 'Z';
  }

  /* ---------- Vista Tarjetas ---------- */
  const montos = (uyu, usd) => [uyu ? dinero(uyu, 'UYU') : '', usd ? dinero(usd, 'USD') : ''].filter(Boolean).join(' + ') || dinero(0, 'UYU');
  function bloqueResumen(r, t, titulo, conPago) {
    const estado = r.pagado ? '<span class="chip ok">Pagado</span>'
      : r.cerrado ? (diasHasta(r.vence) < 0 ? '<span class="chip mal">Vencido</span>' : '<span class="chip alto">A pagar</span>')
      : '<span class="chip">Abierto</span>';
    const pend = (r.pagUYU || r.pagUSD) && !r.pagado ? '<p class="nota">Pagaste ' + montos(r.pagUYU, r.pagUSD) + '. Faltan ' + montos(r.faltaUYU, r.faltaUSD) + '.</p>' : '';
    const items = r.items.slice().sort((a, b) => b.mov.fecha.localeCompare(a.mov.fecha)).map((c) =>
      '<li><button class="item-tj" data-editar-mov="' + esc(c.mov.id) + '" aria-label="Editar compra"><span>' + fechaCorta(c.mov.fecha) + ' · ' + esc(c.mov.nota || c.mov.categoria) +
      (c.de > 1 ? ' <small>(cuota ' + c.n + ' de ' + c.de + (c.previa ? ', ya pagada' : '') + ')</small>' : '') + '</span><b>' + dinero(c.monto, c.moneda) + ' <span aria-hidden="true">✎</span></b></button></li>').join('');
    return '<div class="resumen-tj">' +
      '<div class="fila-tit"><h4>' + titulo + ' · ' + esc(nombreMes(r.clave)) + '</h4>' + estado + '</div>' +
      '<p class="monto-res">' + montos(r.UYU, r.USD) + '</p>' +
      '<p class="nota">Cierra el ' + fechaCorta(fechaCierre(r.clave, t)) + ' · vence el ' + fechaCorta(r.vence) + '</p>' + pend +
      (conPago && !r.pagado && (r.UYU || r.USD) ? '<button class="btn chico" data-pagar="' + esc(t.id) + '|' + r.clave + '">Pagué el resumen</button>' : '') +
      (items ? '<details><summary>Ver ' + r.items.length + ' compra(s)</summary><p class="nota">Tocá una compra para editarla o borrarla.</p><ul class="items-res">' + items + '</ul></details>' : '') +
      '</div>';
  }
  function renderTarjetas() {
    const lista = tarjetas();
    if (!lista.length) {
      $('#lista-tarj').innerHTML = '<div class="tarjeta"><p class="vacio">Todavía no cargaste tarjetas. Agregá tus tarjetas de crédito y de débito, y después elegí con cuál pagaste cada gasto.</p></div>';
      return;
    }
    const k = clave(anio, mes);
    $('#lista-tarj').innerHTML = lista.map((t) => {
      const cab = '<div class="fila-tit"><h3>💳 ' + esc(t.nombre) + ' <small class="tipo-tj">' + (t.tipo === 'credito' ? 'Crédito' : 'Débito') + '</small></h3>' +
        '<button class="link" data-editar-tarj="' + esc(t.id) + '">Editar</button></div>';
      if (t.tipo === 'debito') {
        const del = movsDelMes().filter((m) => m.tipo === 'gasto' && m.medio === t.id);
        let u = 0, d = 0; del.forEach((m) => { if (m.moneda === 'USD') d += m.monto; else u += m.monto; });
        return '<div class="tarjeta">' + cab + '<p class="nota">Gastos de ' + esc(nombreMes(k)) + ': <b>' + montos(redondo(u), redondo(d)) + '</b> en ' + del.length + ' compra(s). Se descuentan del saldo al momento.</p></div>';
      }
      const R = resumenesDe(t);
      const actual = resumenDe(hoyISO(), t);
      // Resúmenes cerrados con saldo pendiente, el actual y los próximos (cuotas).
      const pendientes = Object.values(R).filter((r) => r.clave < actual && !r.pagado && (r.UYU || r.USD)).sort((a, b) => a.clave.localeCompare(b.clave));
      const ultimoCerrado = R[sumarMeses(actual, -1)];
      const abierto = R[actual] || { clave: actual, UYU: 0, USD: 0, pagUYU: 0, pagUSD: 0, faltaUYU: 0, faltaUSD: 0, items: [], pagado: false, cerrado: false, vence: fechaVence(actual, t) };
      const futuros = Object.values(R).filter((r) => r.clave > actual).sort((a, b) => a.clave.localeCompare(b.clave));
      let lim = '';
      if (t.limite) {
        const deuda = deudaDe(t);
        const c = cot();
        const usado = t.limiteMoneda === 'USD' ? deuda.USD + (c ? deuda.UYU / c : 0) : deuda.UYU + (c ? deuda.USD * c : 0);
        const p = Math.min(1, usado / t.limite);
        const disp = t.limite - usado;
        lim = '<p class="nota">Disponible: <b' + (disp < 0 ? ' class="neg"' : '') + '>' + dinero(disp, t.limiteMoneda) + '</b> de ' + dinero(t.limite, t.limiteMoneda) +
          (disp < 0 ? ' · te pasaste del límite' : '') +
          (deuda.UYU && deuda.USD && !c ? ' (cargá la cotización para sumar las dos monedas)' : '') + '</p>' +
          '<div class="barra" role="progressbar" aria-label="Límite usado" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(p * 100) + '"><i class="' + (p >= 1 ? 'pasado' : p >= 0.8 ? 'alto' : '') + '" style="width:' + (p * 100) + '%"></i></div>';
      }
      let html = '<div class="tarjeta">' + cab + lim;
      pendientes.forEach((r) => { html += bloqueResumen(r, t, 'Resumen', true); });
      if (!pendientes.length && ultimoCerrado && ultimoCerrado.pagado) html += bloqueResumen(ultimoCerrado, t, 'Último resumen', false);
      html += bloqueResumen(abierto, t, 'Resumen actual', abierto.cerrado);
      if (futuros.length) html += '<details class="futuros"><summary>Cuotas de los próximos meses</summary><ul class="items-res">' +
        futuros.map((r) => '<li><span>' + esc(nombreMes(r.clave)) + '</span><b>' + montos(r.UYU, r.USD) + '</b></li>').join('') + '</ul></details>';
      return html + '</div>';
    }).join('');
  }

  /* ---------- Formulario de tarjeta ---------- */
  const dlgTj = $('#dlg-tarj'), formTj = $('#form-tarj');
  let editTj = null;
  function ajustarTipoTj() {
    const cred = formTj.tipo.value === 'credito';
    $('#campos-credito').hidden = !cred; $('#nota-debito').hidden = cred;
  }
  function abrirTarjeta(t) {
    editTj = t || null;
    $('#dlg-tarj-tit').textContent = t ? 'Editar tarjeta' : 'Nueva tarjeta';
    formTj.nombre.value = t ? t.nombre : '';
    formTj.tipo.value = t ? t.tipo : 'credito';
    formTj.cierre.value = t && t.cierre ? t.cierre : 25;
    formTj.vence.value = t && t.vence ? t.vence : 10;
    formTj.limite.value = t && t.limite ? t.limite : '';
    formTj.limiteMoneda.value = t && t.limiteMoneda ? t.limiteMoneda : 'UYU';
    $('#tarj-borrar').hidden = !t;
    ajustarTipoTj(); dlgTj.showModal();
  }
  formTj.addEventListener('change', (e) => { if (e.target.name === 'tipo') ajustarTipoTj(); });
  formTj.addEventListener('submit', (e) => {
    e.preventDefault();
    const nombre = formTj.nombre.value.trim(); if (!nombre) { formTj.nombre.focus(); return; }
    const dia = (v, def) => Math.max(1, Math.min(31, parseInt(v, 10) || def));
    const t = { id: editTj ? editTj.id : uid(), nombre, tipo: formTj.tipo.value };
    if (t.tipo === 'credito') {
      t.cierre = dia(formTj.cierre.value, 25); t.vence = dia(formTj.vence.value, 10);
      const l = parseFloat(formTj.limite.value); if (l > 0) { t.limite = Math.round(l); t.limiteMoneda = formTj.limiteMoneda.value; }
    }
    if (editTj) datos.tarjetas = tarjetas().map((x) => x.id === t.id ? t : x); else tarjetas().push(t);
    guardar(); nube('perfil'); dlgTj.close(); aviso(editTj ? 'Tarjeta actualizada' : 'Tarjeta agregada'); render();
  });
  $('#tarj-cancelar').addEventListener('click', () => dlgTj.close());
  $('#tarj-borrar').addEventListener('click', () => {
    if (!editTj) return;
    const usos = datos.movimientos.filter((m) => m.medio === editTj.id).length;
    if (usos) { aviso('No se puede borrar: tiene ' + usos + ' gasto(s) cargados. Cambiales el medio de pago primero.'); return; }
    if (!confirm('¿Borrar la tarjeta ' + editTj.nombre + '?')) return;
    datos.tarjetas = tarjetas().filter((x) => x.id !== editTj.id);
    datos.pagos = pagos().filter((p) => p.tarjeta !== editTj.id);
    guardar(); nube('perfil'); dlgTj.close(); aviso('Tarjeta borrada'); render();
  });
  $('#tarj-nueva').addEventListener('click', () => abrirTarjeta());

  /* ---------- Pago de resumen ---------- */
  const dlgPago = $('#dlg-pago'), formPago = $('#form-pago');
  let pagando = null;
  function abrirPago(tid, k) {
    const t = tarjeta(tid); if (!t) return;
    const r = resumenesDe(t)[k]; if (!r) return;
    pagando = { t, r };
    $('#pago-info').textContent = t.nombre + ' · resumen de ' + nombreMes(k) + ' · a pagar: ' + montos(r.faltaUYU, r.faltaUSD) + ' · vence el ' + fechaCorta(r.vence);
    formPago.UYU.value = r.faltaUYU || ''; formPago.USD.value = r.faltaUSD || '';
    formPago.fecha.value = hoyISO();
    dlgPago.showModal();
  }
  formPago.addEventListener('submit', (e) => {
    e.preventDefault();
    const num = (v) => Math.max(0, redondo(parseFloat(String(v).replace(',', '.')) || 0));
    const p = { id: uid(), tarjeta: pagando.t.id, resumen: pagando.r.clave, fecha: formPago.fecha.value || hoyISO(), UYU: num(formPago.UYU.value), USD: num(formPago.USD.value) };
    if (!p.UYU && !p.USD) { formPago.UYU.focus(); return; }
    if (p.USD) p.cot = cot() || null;
    pagos().push(p);
    guardar(); nube('perfil'); dlgPago.close(); aviso('Pago guardado'); render();
    if (p.USD && !cot()) aviso('Pago guardado. Cargá la cotización para sumar los dólares al saldo.');
  });
  $('#pago-cancelar').addEventListener('click', () => dlgPago.close());
  document.addEventListener('click', (e) => {
    const pg = e.target.closest('[data-pagar]');
    if (pg) { const [tid, k] = pg.dataset.pagar.split('|'); abrirPago(tid, k); }
    const em = e.target.closest('[data-editar-mov]');
    if (em) { const m = datos.movimientos.find((x) => x.id === em.dataset.editarMov); if (m) abrirForm(m); }
    const ed = e.target.closest('[data-editar-tarj]');
    if (ed) abrirTarjeta(tarjeta(ed.dataset.editarTarj));
  });

  /* ---------- Gastos fijos ---------- */
  const fijos = () => datos.fijos || (datos.fijos = []);
  const metas = () => datos.metas || (datos.metas = []);
  const idFijo = (f, k) => 'fijo-' + f.id + '-' + k;
  const anotadoEn = (f, k) => datos.movimientos.some((m) => m.fijo === f.id && m.fecha.slice(0, 7) === k);
  /** Fijos del mes actual que todavía no se anotaron (con su fecha de vencimiento). */
  function fijosPendientes() {
    const k = hoyISO().slice(0, 7);
    return fijos().filter((f) => f.activo !== false && f.desde <= k && !anotadoEn(f, k) && !(f.omitidos || []).includes(k))
      .map((f) => Object.assign({}, f, { vence: diaEn(k, f.dia) })).sort((a, b) => a.vence.localeCompare(b.vence));
  }
  /** Los fijos con "anotar solo" se cargan el día del vencimiento (y se ponen al día si la app no se abrió). */
  function anotarFijosAutomaticos() {
    const hoyK = hoyISO().slice(0, 7); let n = 0;
    for (const f of fijos()) {
      if (f.activo === false || !f.auto) continue;
      for (let i = 11; i >= 0; i--) {
        const k = sumarMeses(hoyK, -i);
        if (k < f.desde || anotadoEn(f, k) || (f.omitidos || []).includes(k)) continue;
        const fecha = diaEn(k, f.dia);
        if (fecha > hoyISO()) continue;
        const mov = { id: idFijo(f, k), creado: Date.now(), editado: Date.now(), tipo: f.tipo || 'gasto', monto: f.monto, moneda: f.moneda,
          categoria: f.categoria, fecha, nota: f.nombre, fijo: f.id };
        if (mov.tipo === 'gasto' && f.medio && tarjeta(f.medio)) mov.medio = f.medio;
        if (mov.moneda === 'USD') mov.cot = cot() || null;
        datos.movimientos.push(mov); nube('mov', mov); n++;
      }
    }
    if (n) { guardar(); aviso('Se anotaron ' + n + ' movimiento(s) fijo(s).'); }
  }
  function renderFijos() { listaFijos('gasto', '#lista-fijos'); listaFijos('ingreso', '#lista-ingfijos'); }
  function listaFijos(tipo, sel) {
    const k = hoyISO().slice(0, 7);
    const ing = tipo === 'ingreso';
    const lista = fijos().filter((f) => (f.tipo || 'gasto') === tipo);
    if (!lista.length) { $(sel).innerHTML = '<p class="vacio">' + (ing ? 'Sin ingresos fijos. Cargá tu sueldo y lo que cobrás todos los meses.' : 'Sin gastos fijos. Cargá el alquiler, UTE, el celular, las suscripciones…') + '</p>'; return; }
    const total = lista.filter((f) => f.activo !== false).reduce((a, f) => a + (f.moneda === 'USD' ? f.monto * (cot() || 0) : f.monto), 0);
    $(sel).innerHTML = '<p class="nota">Total por mes: <b>' + dinero(total, 'UYU') + '</b></p><ul class="lista-mov">' +
      lista.slice().sort((a, b) => a.dia - b.dia).map((f) => {
        const pagado = anotadoEn(f, k), omit = (f.omitidos || []).includes(k);
        const est = f.activo === false ? '<span class="chip">Pausado</span>' : pagado ? '<span class="chip ok">' + (ing ? 'Cobrado' : 'Pagado') + '</span>'
          : omit ? '<span class="chip">Salteado</span>' : diasHasta(diaEn(k, f.dia)) < 0 ? (ing ? '<span class="chip alto">Sin anotar</span>' : '<span class="chip mal">Vencido</span>') : '<span class="chip">Pendiente</span>';
        return '<li><div class="fijo"><button class="mov" data-editar-fijo="' + esc(f.id) + '"><span class="ico" aria-hidden="true">' + icoHTML(f.categoria) + '</span>' +
          '<span class="txt"><span class="cat">' + esc(f.nombre) + '</span><span class="det">' + (ing ? 'Se cobra' : 'Vence') + ' el ' + f.dia + ' de cada mes' + (f.auto ? ' · se anota solo' : '') +
          (f.medio && tarjeta(f.medio) ? ' · 💳 ' + esc(tarjeta(f.medio).nombre) : '') + '</span></span>' +
          '<span class="monto ' + tipo + '">' + (ing ? '+' : '') + dinero(f.monto, f.moneda) + '</span></button>' +
          '<div class="fijo-pie">' + est + (f.activo !== false && !pagado ? ' <button class="link" data-pagar-fijo="' + esc(f.id) + '">' + (ing ? 'Anotar cobro' : 'Anotar pago') + '</button>' : '') + '</div></div></li>';
      }).join('') + '</ul>';
  }
  function pagarFijo(id) {
    const f = fijos().find((x) => x.id === id); if (!f) return;
    const k = hoyISO().slice(0, 7);
    abrirForm(null, { id: idFijo(f, k), fijo: f.id, tipo: f.tipo || 'gasto', monto: f.monto, moneda: f.moneda, categoria: f.categoria, nota: f.nombre,
      medio: f.medio || '', fecha: hoyISO() });
  }
  const dlgFijo = $('#dlg-fijo'), formFijo = $('#form-fijo');
  let editFijo = null;
  let tipoFijo = 'gasto';
  function abrirFijo(f, tipo) {
    editFijo = f || null;
    tipoFijo = f ? (f.tipo || 'gasto') : (tipo || 'gasto');
    const ing = tipoFijo === 'ingreso';
    $('#dlg-fijo-tit').textContent = (f ? 'Editar ' : 'Nuevo ') + (ing ? 'ingreso fijo' : 'gasto fijo');
    formFijo.nombre.placeholder = ing ? 'Ej.: Sueldo, Beca, Alquiler que cobro' : 'Ej.: Alquiler, UTE, Netflix';
    $('#fijo-dia-txt').textContent = ing ? 'Se cobra el día' : 'Vence el día';
    $('#fijo-medio').hidden = ing;
    $('#fijo-nota').textContent = ing ? 'Si no se anota solo, el día de cobro te preguntamos si ya cobraste y lo anotás con un toque.'
      : 'Si no se anota solo, te avisamos 3 días antes y lo anotás con un toque, corrigiendo el monto si cambió (por ejemplo UTE).';
    formFijo.nombre.value = f ? f.nombre : '';
    formFijo.monto.value = f ? f.monto : '';
    formFijo.moneda.value = f ? f.moneda : 'UYU';
    formFijo.categoria.innerHTML = CATEGORIAS[tipoFijo].map(([c]) => '<option' + (f && f.categoria === c ? ' selected' : '') + '>' + esc(c) + '</option>').join('');
    if (!f) formFijo.categoria.value = ing ? 'Sueldo' : 'Servicios (UTE, OSE, internet)';
    formFijo.dia.value = f ? f.dia : (ing ? 1 : 10);
    formFijo.medio.innerHTML = ['<option value="">Efectivo o cuenta</option>'].concat(tarjetas().map((t) => '<option value="' + esc(t.id) + '">💳 ' + esc(t.nombre) + '</option>')).join('');
    formFijo.medio.value = f && f.medio && tarjeta(f.medio) ? f.medio : '';
    formFijo.auto.checked = f ? !!f.auto : false;
    formFijo.activo.checked = f ? f.activo !== false : true;
    $('#fijo-borrar').hidden = !f;
    dlgFijo.showModal();
  }
  formFijo.addEventListener('submit', (e) => {
    e.preventDefault();
    const monto = parseFloat(String(formFijo.monto.value).replace(',', '.'));
    if (!formFijo.nombre.value.trim()) { formFijo.nombre.focus(); return; }
    if (!(monto > 0)) { formFijo.monto.focus(); return; }
    const f = { id: editFijo ? editFijo.id : uid(), tipo: tipoFijo, nombre: formFijo.nombre.value.trim(), monto: redondo(monto), moneda: formFijo.moneda.value,
      categoria: formFijo.categoria.value, dia: Math.max(1, Math.min(31, parseInt(formFijo.dia.value, 10) || 1)),
      auto: formFijo.auto.checked, activo: formFijo.activo.checked, desde: editFijo ? editFijo.desde : hoyISO().slice(0, 7),
      omitidos: editFijo ? (editFijo.omitidos || []) : [] };
    if (tipoFijo === 'gasto' && formFijo.medio.value) f.medio = formFijo.medio.value;
    if (editFijo) datos.fijos = fijos().map((x) => x.id === f.id ? f : x); else fijos().push(f);
    guardar(); nube('perfil'); dlgFijo.close(); aviso(tipoFijo === 'ingreso' ? (editFijo ? 'Ingreso fijo actualizado' : 'Ingreso fijo agregado') : (editFijo ? 'Gasto fijo actualizado' : 'Gasto fijo agregado'));
    anotarFijosAutomaticos(); render();
  });
  $('#fijo-cancelar').addEventListener('click', () => dlgFijo.close());
  $('#fijo-borrar').addEventListener('click', () => {
    if (!editFijo || !confirm('¿Borrar ' + editFijo.nombre + '? Lo que ya se anotó queda.')) return;
    datos.fijos = fijos().filter((x) => x.id !== editFijo.id);
    guardar(); nube('perfil'); dlgFijo.close(); aviso('Gasto fijo borrado'); render();
  });
  $('#fijo-nuevo').addEventListener('click', () => abrirFijo(null, 'gasto'));
  $('#ingfijo-nuevo').addEventListener('click', () => abrirFijo(null, 'ingreso'));

  /* ---------- Metas de ahorro ---------- */
  const ahorrado = (mt) => redondo((mt.aportes || []).reduce((a, x) => a + x.monto, 0));
  function renderMetas() {
    const lista = metas();
    if (!lista.length) { $('#lista-metas').innerHTML = '<p class="vacio">Sin metas. Por ejemplo: un viaje, una compu, un fondo para imprevistos.</p>'; return; }
    $('#lista-metas').innerHTML = lista.map((mt) => {
      const a = ahorrado(mt), p = Math.max(0, Math.min(1, a / mt.objetivo)), falta = Math.max(0, redondo(mt.objetivo - a));
      let plan = '';
      if (falta === 0) plan = '¡Llegaste a la meta! 🎉';
      else if (mt.fecha) {
        const [y, m] = mt.fecha.split('-').map(Number), h = new Date();
        const meses = (y - h.getFullYear()) * 12 + (m - 1 - h.getMonth()) + 1;
        plan = meses > 0 ? 'Para llegar al ' + fechaCorta(mt.fecha) + ' apartá unos <b>' + dinero(Math.ceil(falta / meses), mt.moneda) + ' por mes</b>.'
          : 'La fecha ya pasó: faltan ' + dinero(falta, mt.moneda) + '.';
      } else plan = 'Faltan ' + dinero(falta, mt.moneda) + '.';
      return '<div class="meta"><div class="fila-tit"><h4>' + esc(mt.nombre) + '</h4><button class="link" data-editar-meta="' + esc(mt.id) + '">Editar</button></div>' +
        '<p class="monto-res">' + dinero(a, mt.moneda) + ' <small>de ' + dinero(mt.objetivo, mt.moneda) + '</small></p>' +
        '<div class="barra" role="progressbar" aria-label="Avance de ' + esc(mt.nombre) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(p * 100) + '"><i class="' + (p >= 1 ? 'listo' : '') + '" style="width:' + (p * 100) + '%"></i></div>' +
        '<p class="nota">' + Math.round(p * 100) + ' % · ' + plan + '</p>' +
        '<div class="acciones"><button class="btn chico" data-aportar="' + esc(mt.id) + '">Apartar plata</button>' +
        (a > 0 ? '<button class="btn chico sec" data-retirar="' + esc(mt.id) + '">Sacar</button>' : '') + '</div></div>';
    }).join('');
  }
  const dlgMeta = $('#dlg-meta'), formMeta = $('#form-meta');
  let editMeta = null;
  function abrirMeta(mt) {
    editMeta = mt || null;
    $('#dlg-meta-tit').textContent = mt ? 'Editar meta' : 'Nueva meta de ahorro';
    formMeta.nombre.value = mt ? mt.nombre : '';
    formMeta.objetivo.value = mt ? mt.objetivo : '';
    formMeta.moneda.value = mt ? mt.moneda : 'UYU';
    formMeta.moneda.disabled = !!(mt && (mt.aportes || []).length);
    formMeta.fecha.value = mt && mt.fecha ? mt.fecha : '';
    $('#meta-borrar').hidden = !mt;
    dlgMeta.showModal();
  }
  formMeta.addEventListener('submit', (e) => {
    e.preventDefault();
    const obj = parseFloat(String(formMeta.objetivo.value).replace(',', '.'));
    if (!formMeta.nombre.value.trim()) { formMeta.nombre.focus(); return; }
    if (!(obj > 0)) { formMeta.objetivo.focus(); return; }
    const mt = { id: editMeta ? editMeta.id : uid(), nombre: formMeta.nombre.value.trim(), objetivo: redondo(obj),
      moneda: editMeta && (editMeta.aportes || []).length ? editMeta.moneda : formMeta.moneda.value, aportes: editMeta ? (editMeta.aportes || []) : [] };
    if (formMeta.fecha.value) mt.fecha = formMeta.fecha.value;
    if (editMeta) datos.metas = metas().map((x) => x.id === mt.id ? mt : x); else metas().push(mt);
    guardar(); nube('perfil'); dlgMeta.close(); aviso(editMeta ? 'Meta actualizada' : 'Meta creada'); render();
  });
  $('#meta-cancelar').addEventListener('click', () => dlgMeta.close());
  $('#meta-borrar').addEventListener('click', () => {
    if (!editMeta) return;
    const a = ahorrado(editMeta);
    if (!confirm('¿Borrar la meta ' + editMeta.nombre + '?' + (a > 0 ? ' Lo apartado (' + dinero(a, editMeta.moneda) + ') deja de contarse como ahorro en los meses en que lo apartaste.' : ''))) return;
    datos.metas = metas().filter((x) => x.id !== editMeta.id);
    guardar(); nube('perfil'); dlgMeta.close(); aviso('Meta borrada'); render();
  });
  $('#meta-nueva').addEventListener('click', () => abrirMeta());
  const dlgAporte = $('#dlg-aporte'), formAporte = $('#form-aporte');
  let aportando = null;
  function abrirAporte(mt, signo, tipo) {
    aportando = { mt, signo, tipo: tipo || 'meta' };
    $('#aporte-moneda').textContent = mt.moneda === 'USD' ? 'US$' : '$';
    formAporte.monto.value = ''; formAporte.fecha.value = hoyISO();
    if (tipo === 'deuda') {
      const debo = mt.tipo === 'debo', falta = restaDeuda(mt);
      $('#dlg-aporte-tit').textContent = debo ? 'Pagarle a ' + mt.persona : 'Cobrarle a ' + mt.persona;
      $('#aporte-info').textContent = (debo ? 'Le debés ' : 'Te debe ') + dinero(falta, mt.moneda) + '. ' + (debo ? 'Lo que pagues se descuenta del saldo.' : 'Lo que cobres suma al saldo.');
      formAporte.monto.value = falta;
    } else {
      $('#dlg-aporte-tit').textContent = (signo > 0 ? 'Apartar plata para ' : 'Sacar plata de ') + mt.nombre;
      $('#aporte-info').textContent = signo > 0 ? 'Se descuenta del saldo del mes, como plata que guardaste.' : 'Tenés ' + dinero(ahorrado(mt), mt.moneda) + ' apartados. Lo que saques vuelve al saldo.';
    }
    dlgAporte.showModal(); setTimeout(() => formAporte.monto.focus(), 50);
  }
  formAporte.addEventListener('submit', (e) => {
    e.preventDefault();
    const { mt, signo, tipo } = aportando;
    let v = redondo(parseFloat(String(formAporte.monto.value).replace(',', '.')) || 0);
    if (!(v > 0)) { formAporte.monto.focus(); return; }
    if (tipo === 'deuda') {
      v = Math.min(v, restaDeuda(mt));
      const pg = { id: uid(), fecha: formAporte.fecha.value || hoyISO(), monto: v };
      if (mt.moneda === 'USD') pg.cot = cot() || null;
      mt.pagos = (mt.pagos || []).concat(pg);
      guardar(); nube('perfil'); dlgAporte.close();
      aviso(restaDeuda(mt) === 0 ? '¡Deuda saldada!' : (mt.tipo === 'debo' ? 'Pago anotado' : 'Cobro anotado')); render();
      return;
    }
    if (signo < 0) v = Math.min(v, ahorrado(mt));
    const ap = { id: uid(), fecha: formAporte.fecha.value || hoyISO(), monto: signo * v };
    if (mt.moneda === 'USD') ap.cot = cot() || null;
    mt.aportes = (mt.aportes || []).concat(ap);
    guardar(); nube('perfil'); dlgAporte.close(); aviso(signo > 0 ? 'Plata apartada' : 'Plata retirada'); render();
  });
  $('#aporte-cancelar').addEventListener('click', () => dlgAporte.close());
  document.addEventListener('click', (e) => {
    const t = (sel) => e.target.closest(sel);
    let b;
    if ((b = t('[data-pagar-fijo]'))) pagarFijo(b.dataset.pagarFijo);
    else if ((b = t('[data-editar-fijo]'))) abrirFijo(fijos().find((x) => x.id === b.dataset.editarFijo));
    else if ((b = t('[data-editar-meta]'))) abrirMeta(metas().find((x) => x.id === b.dataset.editarMeta));
    else if ((b = t('[data-aportar]'))) abrirAporte(metas().find((x) => x.id === b.dataset.aportar), 1);
    else if ((b = t('[data-retirar]'))) abrirAporte(metas().find((x) => x.id === b.dataset.retirar), -1);
  });

  /* ---------- Deudas ---------- */
  const deudas = () => datos.deudas || (datos.deudas = []);
  const pagadoDeuda = (d) => redondo((d.pagos || []).reduce((a, x) => a + x.monto, 0));
  const restaDeuda = (d) => Math.max(0, redondo(d.monto - pagadoDeuda(d)));
  function renderDeudas() {
    const grupo = (tipo, titulo, vacio) => {
      const lista = deudas().filter((d) => d.tipo === tipo)
        .sort((a, b) => (restaDeuda(b) > 0) - (restaDeuda(a) > 0) || (a.vence || '9').localeCompare(b.vence || '9'));
      const pesos = lista.reduce((a, d) => a + (d.moneda === 'USD' ? restaDeuda(d) * (cot() || 0) : restaDeuda(d)), 0);
      const h = '<div class="fila-tit"><h4>' + titulo + '</h4>' + (pesos ? '<b class="' + (tipo === 'debo' ? 'gasto' : 'ingreso') + '">' + dinero(pesos, 'UYU') + '</b>' : '') + '</div>';
      if (!lista.length) return h + '<p class="vacio chico">' + vacio + '</p>';
      return h + lista.map((d) => {
        const falta = restaDeuda(d), pag = pagadoDeuda(d), p = Math.min(1, pag / d.monto);
        const venc = d.vence && falta > 0 ? (diasHasta(d.vence) < 0 ? ' · <span class="chip mal">Venció el ' + fechaCorta(d.vence) + '</span>' : ' · vence el ' + fechaCorta(d.vence)) : '';
        return '<div class="deuda"><div class="fila-tit"><span><b>' + esc(d.persona) + '</b>' + (d.nota ? ' · ' + esc(d.nota) : '') + '</span>' +
          '<button class="link" data-editar-deuda="' + esc(d.id) + '">Editar</button></div>' +
          (falta > 0 ? '<p class="monto-res">' + dinero(falta, d.moneda) + ' <small>de ' + dinero(d.monto, d.moneda) + '</small></p>'
            : '<p class="monto-res">' + dinero(d.monto, d.moneda) + ' <span class="chip ok">Saldada</span></p>') +
          (pag > 0 && falta > 0 ? '<div class="barra"><i class="listo" style="width:' + (p * 100) + '%"></i></div>' : '') +
          '<p class="nota">Desde el ' + fechaCorta(d.fecha) + venc + (pag > 0 ? ' · ' + (tipo === 'debo' ? 'pagaste ' : 'te devolvió ') + dinero(pag, d.moneda) : '') + '</p>' +
          (falta > 0 ? '<button class="btn chico" data-pagar-deuda="' + esc(d.id) + '">' + (tipo === 'debo' ? 'Anotar pago' : 'Anotar cobro') + '</button>' : '') +
          '</div>';
      }).join('');
    };
    $('#lista-deudas').innerHTML = grupo('debo', 'Lo que debo', 'No debés nada.') + '<div class="sep"></div>' + grupo('meDeben', 'Lo que me deben', 'Nadie te debe.');
  }
  const dlgDeuda = $('#dlg-deuda'), formDeuda = $('#form-deuda');
  let editDeuda = null;
  function ajustarDeuda() {
    const debo = formDeuda.tipo.value === 'debo';
    $('#deuda-persona-txt').textContent = debo ? '¿A quién le debés?' : '¿Quién te debe?';
    $('#deuda-mueve-txt').textContent = debo ? 'Me prestaron la plata ahora (suma al saldo)' : 'Presté la plata ahora (resta del saldo)';
  }
  function abrirDeuda(d) {
    editDeuda = d || null;
    $('#dlg-deuda-tit').textContent = d ? 'Editar deuda' : 'Nueva deuda';
    formDeuda.tipo.value = d ? d.tipo : 'debo';
    formDeuda.persona.value = d ? d.persona : '';
    formDeuda.monto.value = d ? d.monto : '';
    formDeuda.moneda.value = d ? d.moneda : 'UYU';
    formDeuda.moneda.disabled = !!(d && (d.pagos || []).length);
    formDeuda.nota.value = d ? (d.nota || '') : '';
    formDeuda.fecha.value = d ? d.fecha : hoyISO();
    formDeuda.vence.value = d && d.vence ? d.vence : '';
    formDeuda.mueve.checked = d ? !!d.mueve : false;
    $('#deuda-borrar').hidden = !d;
    ajustarDeuda(); dlgDeuda.showModal();
  }
  formDeuda.addEventListener('change', (e) => { if (e.target.name === 'tipo') ajustarDeuda(); });
  formDeuda.addEventListener('submit', (e) => {
    e.preventDefault();
    const monto = parseFloat(String(formDeuda.monto.value).replace(',', '.'));
    if (!formDeuda.persona.value.trim()) { formDeuda.persona.focus(); return; }
    if (!(monto > 0)) { formDeuda.monto.focus(); return; }
    const d = { id: editDeuda ? editDeuda.id : uid(), tipo: formDeuda.tipo.value, persona: formDeuda.persona.value.trim(), monto: redondo(monto),
      moneda: editDeuda && (editDeuda.pagos || []).length ? editDeuda.moneda : formDeuda.moneda.value,
      nota: formDeuda.nota.value.trim(), fecha: formDeuda.fecha.value || hoyISO(), mueve: formDeuda.mueve.checked,
      pagos: editDeuda ? (editDeuda.pagos || []) : [] };
    if (formDeuda.vence.value) d.vence = formDeuda.vence.value;
    if (d.moneda === 'USD') d.cot = (editDeuda && editDeuda.cot) || cot() || null;
    if (editDeuda) datos.deudas = deudas().map((x) => x.id === d.id ? d : x); else deudas().push(d);
    guardar(); nube('perfil'); dlgDeuda.close(); aviso(editDeuda ? 'Deuda actualizada' : 'Deuda agregada'); render();
  });
  $('#deuda-cancelar').addEventListener('click', () => dlgDeuda.close());
  $('#deuda-borrar').addEventListener('click', () => {
    if (!editDeuda || !confirm('¿Borrar la deuda con ' + editDeuda.persona + '? Sus pagos dejan de contar en el saldo.')) return;
    datos.deudas = deudas().filter((x) => x.id !== editDeuda.id);
    guardar(); nube('perfil'); dlgDeuda.close(); aviso('Deuda borrada'); render();
  });
  $('#deuda-nueva').addEventListener('click', () => abrirDeuda());
  document.addEventListener('click', (e) => {
    let b;
    if ((b = e.target.closest('[data-editar-deuda]'))) abrirDeuda(deudas().find((x) => x.id === b.dataset.editarDeuda));
    else if ((b = e.target.closest('[data-pagar-deuda]'))) { const d = deudas().find((x) => x.id === b.dataset.pagarDeuda); if (d) abrirAporte(d, 1, 'deuda'); }
  });

  /* ---------- Formulario ---------- */
  const dlg = $('#dlg-mov'), form = $('#form-mov');
  let editando = null;
  function llenarCategorias(tipo, sel) {
    const lista = CATEGORIAS[tipo].slice();
    if (sel && !lista.some(([c]) => c === sel)) lista.unshift([sel, iconoDe(sel)]); // categoría borrada: se mantiene en lo ya anotado
    form.categoria.innerHTML = lista.map(([c, i]) => '<option value="' + esc(c) + '"' + (c === sel ? ' selected' : '') + '>' +
      esc((/^data:|^•$/.test(i) ? '' : i + ' ') + c) + '</option>').join('') +
      '<option value="__nueva">+ Nueva categoría…</option>';
  }
  let plantilla = null;
  function abrirForm(m, pl) {
    editando = m || null;
    plantilla = !m && pl ? pl : null;
    if (plantilla) m = null;
    $('#dlg-mov-tit').textContent = m ? 'Editar movimiento' : 'Nuevo movimiento';
    const tipo = m ? m.tipo : 'gasto';
    form.tipo.value = tipo;
    llenarCategorias(tipo, m && m.categoria);
    form.monto.value = m ? m.monto : '';
    form.moneda.value = m ? m.moneda : 'UYU';
    const enMes = clave(anio, mes) === hoyISO().slice(0, 7) ? hoyISO() : clave(anio, mes) + '-01';
    form.fecha.value = m ? m.fecha : enMes;
    form.nota.value = m ? (m.nota || '') : '';
    llenarMedios(m ? (m.medio || '') : (datos.ultimoMedio || ''));
    if (plantilla) {
      const tp = plantilla.tipo || 'gasto';
      $('#dlg-mov-tit').textContent = (tp === 'ingreso' ? 'Cobrar ' : 'Pagar ') + plantilla.nota;
      form.tipo.value = tp; llenarCategorias(tp, plantilla.categoria);
      form.monto.value = plantilla.monto; form.moneda.value = plantilla.moneda;
      form.fecha.value = plantilla.fecha; form.nota.value = plantilla.nota;
      llenarMedios(plantilla.medio || '');
    }
    form.cuotas.value = m && m.cuotas ? m.cuotas : 1;
    form.pagas.value = m && m.cuotas > 1 && tarjeta(m.medio) ? cuotasPagas(m, tarjeta(m.medio)) : '';
    form.dividir.checked = false; form.personas.value = ''; form.meIncluyo.checked = true;
    ajustarMedio();
    $('#mov-borrar').hidden = !m;
    dlg.showModal();
    setTimeout(() => { const a = document.activeElement; if (!a || a === dlg || !dlg.contains(a)) form.monto.focus(); }, 50);
  }
  function llenarMedios(sel) {
    const ops = ['<option value="">Efectivo o cuenta</option>'].concat(tarjetas().map((t) =>
      '<option value="' + esc(t.id) + '">💳 ' + esc(t.nombre) + (t.tipo === 'credito' ? ' (crédito)' : ' (débito)') + '</option>'));
    form.medio.innerHTML = ops.join('');
    form.medio.value = tarjeta(sel) ? sel : '';
  }
  /** El medio de pago solo aplica a gastos; las cuotas solo a tarjetas de crédito. */
  function ajustarMedio() {
    const gasto = form.tipo.value === 'gasto';
    $('#fila-medio').hidden = !gasto || !tarjetas().length;
    const t = tarjeta(form.medio.value);
    const credito = gasto && t && t.tipo === 'credito';
    $('#campo-cuotas').hidden = !credito;
    $('#campo-pagas').hidden = !(credito && parseInt(form.cuotas.value, 10) > 1);
    $('#nota-medio').textContent = credito
      ? 'Va al resumen de ' + t.nombre + '. Se descuenta del saldo cuando lo pagás.' +
        (parseInt(form.cuotas.value, 10) > 1 ? ' En "Ya pagadas" poné cuántas cuotas pagaste antes de anotarla. Si lo dejás vacío, se dan por pagadas las de los resúmenes que ya cerraron.' : '') : '';
    ajustarDividir();
  }
  /* ---------- Dividir un gasto ---------- */
  const nombresDividir = () => form.personas.value.split(/[,;\n]+| y /).map((x) => x.trim()).filter(Boolean)
    .filter((x, i, a) => a.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i).slice(0, 20);
  function partesDividir(total) {
    const ns = nombresDividir(), partes = ns.length + (form.meIncluyo.checked ? 1 : 0);
    if (!ns.length || !(total > 0)) return null;
    const cada = Math.floor(total / partes * 100) / 100;
    return { ns, cada, total: redondo(cada * ns.length) };
  }
  function ajustarDividir() {
    const nuevoGasto = form.tipo.value === 'gasto' && !editando && !plantilla;
    $('#bloque-dividir').hidden = !nuevoGasto;
    $('#dividir-campos').hidden = !(nuevoGasto && form.dividir.checked);
    const r = partesDividir(parseFloat(String(form.monto.value).replace(',', '.')));
    $('#dividir-calc').textContent = !r ? 'Cada persona va a quedar en "Me deben".'
      : 'Cada uno pone ' + dinero(r.cada, form.moneda.value) + '. Te deben ' + dinero(r.total, form.moneda.value) +
        ' en total (' + r.ns.join(', ') + '). Queda anotado en Plan → Deudas → Me deben.';
  }
  form.addEventListener('input', (e) => { if (['monto', 'personas'].includes(e.target.name)) ajustarDividir(); if (e.target.name === 'cuotas') ajustarMedio(); });
  form.addEventListener('change', (e) => {
    if (e.target.name === 'tipo') llenarCategorias(e.target.value);
    if (e.target.name === 'categoria' && e.target.value === '__nueva') {
      catPrevia = form.categoria.dataset.previa || CATEGORIAS[form.tipo.value][0][0];
      abrirCategoria(null, form.tipo.value, (nombre) => { llenarCategorias(form.tipo.value, nombre || catPrevia); });
    }
    if (e.target.name === 'categoria' && e.target.value !== '__nueva') form.categoria.dataset.previa = e.target.value;
    if (e.target.name === 'tipo' || e.target.name === 'medio') ajustarMedio();
    if (['dividir', 'meIncluyo', 'moneda'].includes(e.target.name)) ajustarDividir();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const monto = parseFloat(String(form.monto.value).replace(',', '.'));
    if (!(monto > 0)) { form.monto.focus(); return; }
    const div = !editando && !plantilla && form.tipo.value === 'gasto' && form.dividir.checked ? partesDividir(monto) : null;
    if (!editando && !plantilla && form.tipo.value === 'gasto' && form.dividir.checked && !div) { form.personas.focus(); aviso('Escribí con quiénes lo dividiste'); return; }
    const mov = {
      id: editando ? editando.id : (plantilla ? plantilla.id : uid()), creado: editando ? editando.creado : Date.now(),
      tipo: form.tipo.value, monto: Math.round(monto * 100) / 100, moneda: form.moneda.value,
      categoria: form.categoria.value, fecha: form.fecha.value || hoyISO(), nota: form.nota.value.trim()
    };
    const fijoId = editando ? editando.fijo : (plantilla && plantilla.fijo);
    if (fijoId) mov.fijo = fijoId;
    if (mov.tipo === 'gasto' && tarjeta(form.medio.value)) {
      mov.medio = form.medio.value;
      const t = tarjeta(mov.medio);
      if (t.tipo === 'credito') {
        mov.cuotas = Math.max(1, Math.min(36, parseInt(form.cuotas.value, 10) || 1));
        const pg = parseInt(form.pagas.value, 10);
        if (mov.cuotas > 1 && pg >= 0) mov.cuotasPagas = Math.min(pg, mov.cuotas);
      }
      datos.ultimoMedio = mov.medio;
    } else if (mov.tipo === 'gasto') datos.ultimoMedio = '';
    // Los dólares guardan la cotización del día en que se anotan, para que el historial no cambie.
    if (mov.moneda === 'USD') mov.cot = (editando && editando.moneda === 'USD' && editando.cot) || cot() || null;
    if (editando) datos.movimientos = datos.movimientos.map((x) => x.id === mov.id ? mov : x);
    else datos.movimientos.push(mov);
    mov.editado = Date.now();
    if (div) {
      mov.dividido = div.ns.length;
      const que = mov.nota || mov.categoria;
      div.ns.forEach((n) => {
        const d = { id: uid(), tipo: 'meDeben', persona: n, monto: div.cada, moneda: mov.moneda, nota: que + ' (dividido)',
          fecha: mov.fecha, mueve: false, pagos: [], mov: mov.id };
        if (mov.moneda === 'USD') d.cot = mov.cot;
        deudas().push(d);
      });
      nube('perfil');
    }
    guardar(); nube('mov', mov); dlg.close();
    const [y, m] = mov.fecha.split('-').map(Number); anio = y; mes = m - 1;
    aviso(editando ? 'Movimiento actualizado' : div ? 'Gasto dividido: te deben ' + dinero(div.total, mov.moneda) : 'Movimiento guardado');
    if (mov.moneda === 'USD' && !cot()) aviso('Guardado. Cargá la cotización para sumar los dólares.');
    render();
  });
  $('#mov-cancelar').addEventListener('click', () => dlg.close());
  $('#mov-borrar').addEventListener('click', () => {
    if (!editando) return;
    const id = editando.id;
    const ligadas = deudas().filter((d) => d.mov === id && !(d.pagos || []).length);
    if (!confirm(ligadas.length ? '¿Borrar este gasto? También se borra lo que te deben por él (' + ligadas.map((d) => d.persona).join(', ') + ').' : '¿Borrar este movimiento?')) return;
    datos.movimientos = datos.movimientos.filter((x) => x.id !== editando.id);
    if (ligadas.length) { datos.deudas = deudas().filter((d) => !ligadas.includes(d)); nube('perfil'); }
    // Si era un gasto fijo anotado, no se vuelve a anotar solo ese mes.
    const fj = editando.fijo && fijos().find((f) => f.id === editando.fijo);
    if (fj) { fj.omitidos = (fj.omitidos || []).concat(editando.fecha.slice(0, 7)); nube('perfil'); }
    guardar(); nube('borrar', id); dlg.close(); aviso('Movimiento borrado'); render();
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.mov');
    if (b) abrirForm(datos.movimientos.find((x) => x.id === b.dataset.id));
    const ir = e.target.closest('[data-ir]');
    if (ir) { vista = ir.dataset.ir; render(); window.scrollTo(0, 0); }
  });
  $('#btn-nuevo').addEventListener('click', () => abrirForm());

  /* ---------- Navegación de meses y filtros ---------- */
  $('#mes-ant').addEventListener('click', () => { mes--; if (mes < 0) { mes = 11; anio--; } render(); });
  $('#mes-sig').addEventListener('click', () => { mes++; if (mes > 11) { mes = 0; anio++; } render(); });
  document.querySelectorAll('input[name="periodo-res"]').forEach((r) => r.addEventListener('change', () => { periodoRes = r.value; renderResumen(); }));
  $('#f-buscar').addEventListener('input', renderMovimientos);
  $('#f-tipo').addEventListener('change', renderMovimientos);
  $('#lista-pres').addEventListener('change', (e) => {
    const i = e.target.closest('input[data-cat]'); if (!i) return;
    const v = Math.max(0, Math.round(parseFloat(i.value) || 0));
    if (v) datos.presupuestos[i.dataset.cat] = v; else delete datos.presupuestos[i.dataset.cat];
    guardar(); nube('perfil'); renderPresupuesto(); aviso('Tope guardado');
  });

  /* ---------- Cotización del dólar ---------- */
  async function actualizarCotizacion(silencioso) {
    try {
      const r = await fetch(API_DOLAR, { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      const venta = Number(j.venta);
      if (!(venta > 0)) throw new Error('sin dato');
      datos.cotizacion = { valor: venta, compra: Number(j.compra) || null, fecha: Date.now(), fuente: 'DolarApi' };
      guardar(); nube('perfil'); render();
      if (!silencioso) aviso('Cotización actualizada');
    } catch (e) {
      if (!silencioso) aviso('No se pudo traer la cotización. Podés cargarla a mano.');
    }
  }
  $('#cotiz-actualizar').addEventListener('click', () => actualizarCotizacion(false));
  $('#cotiz-manual').addEventListener('click', () => {
    const actual = cot() ? nf2.format(cot()) : '';
    const v = prompt('¿A cuántos pesos está el dólar? (por ejemplo 40,25)', actual);
    if (v === null) return;
    const n = parseFloat(v.replace(/\./g, '').replace(',', '.'));
    if (!(n > 0)) { aviso('Ese valor no es válido'); return; }
    datos.cotizacion = { valor: n, fecha: Date.now(), fuente: 'manual' };
    guardar(); nube('perfil'); render(); aviso('Cotización guardada');
  });

  /* ---------- Ajustes y respaldo ---------- */
  const dlgAj = $('#dlg-aj');
  $('#btn-ajustes').addEventListener('click', () => { $('#aj-moneda').value = datos.ajustes.monedaVista; renderCategorias(); dlgAj.showModal(); });
  $('#aj-moneda').addEventListener('change', (e) => {
    datos.ajustes.monedaVista = e.target.value; guardar(); nube('perfil'); render();
    if (e.target.value === 'USD' && !cot()) aviso('Cargá la cotización para ver los totales en dólares.');
  });
  $('#aj-exportar').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'finanzas-respaldo-' + hoyISO() + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('#aj-importar').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (!d || !Array.isArray(d.movimientos)) throw new Error('formato');
      if (!confirm('Esto reemplaza los datos actuales por los del respaldo. ¿Seguir?')) return;
      const cuenta = datos.cuenta;
      datos = Object.assign(vacio(), d, { cuenta }); guardar(); nube('todo'); render(); aviso('Respaldo cargado');
    } catch (err) { aviso('Ese archivo no es un respaldo válido'); }
    e.target.value = '';
  });
  $('#aj-borrar').addEventListener('click', () => {
    const enCuenta = window.Nube && window.Nube.conectado && window.Nube.conectado();
    if (!confirm(enCuenta ? '¿Borrar todos los movimientos, topes y la cotización, en este dispositivo y en tu cuenta? No se puede deshacer.'
      : '¿Borrar todos los movimientos, topes y la cotización de este dispositivo? No se puede deshacer.')) return;
    const cuenta = datos.cuenta;
    datos = vacio(); datos.cuenta = cuenta; guardar(); nube('todo'); dlgAj.close(); render(); aviso('Datos borrados');
  });

  /* ---------- Puente con la nube (js/nube.js) ---------- */
  window.Finanzas = {
    datos: () => datos,
    /** La nube manda datos nuevos: se guardan en el dispositivo y se redibuja, sin volver a subirlos. */
    desdeNube(parcial) {
      datos = Object.assign(datos, parcial);
      guardar();
      if (parcial.movimientos && fijos().length) anotarFijosAutomaticos();
      if (!(dlg.open && editando)) render();
    },
    /** Al salir de la cuenta: se limpia el dispositivo. */
    limpiar() { datos = vacio(); guardar(); render(); },
    aviso, render
  };

  /* ---------- Categorías propias y logos ---------- */
  const EMOJIS = ['🛒','🍽️','🍔','🍕','☕','🍺','🚌','🚗','⛽','🚕','✈️','🏠','💡','📱','💻','📺','🎮','🎬','🎵','📚','🎓','🩺','💊','🦷','🏋️','⚽','🏉','👕','👟','💇','🐶','👶','🎁','🎉','⛪','💳','🏦','💰','💵','📦','🔧','🧹','🌱','🎨','✂️','🧾','🏖️','❤️'];
  const dlgCat = $('#dlg-cat'), formCat = $('#form-cat');
  let editCat = null, tipoCat = 'gasto', iconoCat = '🏷️', alCerrarCat = null, catPrevia = null;
  function previewCat() {
    $('#cat-preview').innerHTML = /^data:image\//.test(iconoCat) ? '<img src="' + iconoCat + '" alt="">' : esc(iconoCat);
    $('#cat-emojis').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.emoji === iconoCat));
  }
  /** Abre la ventana de categoría: nueva (cat = null) o para cambiar el logo de una que ya existe. */
  function abrirCategoria(cat, tipo, alCerrar) {
    editCat = cat; tipoCat = tipo || 'gasto'; alCerrarCat = alCerrar || null;
    const propia = cat && catPropias().find((c) => c.nombre === cat);
    $('#dlg-cat-tit').textContent = cat ? 'Editar categoría' : 'Nueva categoría de ' + (tipoCat === 'ingreso' ? 'ingreso' : 'gasto');
    formCat.nombre.value = cat || ''; formCat.nombre.disabled = !!(cat && esOtros(cat));
    formCat.emoji.value = '';
    iconoCat = cat ? iconoDe(cat) : '🏷️';
    $('#cat-emojis').innerHTML = EMOJIS.map((e) => '<button type="button" class="emoji" data-emoji="' + e + '" aria-label="' + e + '">' + e + '</button>').join('');
    $('#cat-borrar').hidden = !cat || esOtros(cat);
    $('#cat-original').hidden = !(cat && !propia && iconosPropios()[cat]);
    previewCat(); dlgCat.showModal();
  }
  $('#cat-emojis').addEventListener('click', (e) => { const b = e.target.closest('[data-emoji]'); if (b) { iconoCat = b.dataset.emoji; previewCat(); } });
  formCat.emoji.addEventListener('input', () => { const v = formCat.emoji.value.trim(); if (v) { iconoCat = [...v].slice(0, 2).join(''); previewCat(); } });
  /** Imagen subida: se achica a 64 px para que pese poco y viaje en la nube. */
  $('#cat-imagen').addEventListener('change', (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const k = Math.max(64 / img.width, 64 / img.height), w = img.width * k, h = img.height * k;
      c.getContext('2d').drawImage(img, (64 - w) / 2, (64 - h) / 2, w, h);
      iconoCat = c.toDataURL('image/png'); URL.revokeObjectURL(img.src); previewCat();
    };
    img.onerror = () => aviso('No se pudo leer esa imagen');
    img.src = URL.createObjectURL(f);
  });
  function cerrarCat(nombre) { dlgCat.close(); const cb = alCerrarCat; alCerrarCat = null; if (cb) cb(nombre); }
  $('#cat-cancelar').addEventListener('click', () => cerrarCat(null));
  dlgCat.addEventListener('cancel', () => { const cb = alCerrarCat; alCerrarCat = null; if (cb) cb(null); });
  formCat.addEventListener('submit', (e) => {
    e.preventDefault();
    const nombre = (editCat && esOtros(editCat)) ? editCat : formCat.nombre.value.trim().replace(/\s+/g, ' ').slice(0, 40);
    if (!nombre) { formCat.nombre.focus(); return; }
    if (nombre !== editCat && CATEGORIAS[tipoCat].some(([c]) => c !== editCat && c.toLowerCase() === nombre.toLowerCase())) { aviso('Ya existe una categoría con ese nombre'); formCat.nombre.focus(); return; }
    let msg = 'Categoría agregada';
    if (editCat) {
      msg = 'Categoría actualizada';
      if (nombre !== editCat) renombrarCat(editCat, nombre, tipoCat);
      const propia = catPropias().find((c) => c.nombre === nombre && c.tipo === tipoCat);
      if (propia) propia.icono = iconoCat;
      else if (iconoCat === ICONO_BASE[nombre]) delete iconosPropios()[nombre];
      else iconosPropios()[nombre] = iconoCat;
    } else catPropias().push({ tipo: tipoCat, nombre, icono: iconoCat });
    guardar(); nube('perfil'); aviso(msg);
    cerrarCat(nombre); render(); renderCategorias();
  });
  $('#cat-original').addEventListener('click', () => { delete iconosPropios()[editCat]; guardar(); nube('perfil'); aviso('Logo original'); cerrarCat(editCat); render(); renderCategorias(); });
  $('#cat-borrar').addEventListener('click', () => {
    const usos = datos.movimientos.filter((m) => m.categoria === editCat).length;
    if (!confirm('¿Borrar la categoría ' + editCat + '?' + (usos ? ' Los ' + usos + ' movimiento(s) que la usan la conservan.' : ''))) return;
    const propia = catPropias().find((c) => c.nombre === editCat && c.tipo === tipoCat);
    if (propia) datos.catPropias = catPropias().filter((c) => c !== propia);
    else { catOcultas().push(editCat); delete iconosPropios()[editCat]; }
    if (datos.presupuestos) delete datos.presupuestos[editCat];
    guardar(); nube('perfil'); aviso('Categoría borrada'); cerrarCat(null); render(); renderCategorias();
  });
  /** Lista de categorías en Ajustes: tocar una cambia su logo. */
  function renderCategorias() {
    const bloque = (tipo) => '<p class="etq">' + (tipo === 'gasto' ? 'Gastos' : 'Ingresos') + '</p><div class="cats">' +
      CATEGORIAS[tipo].map(([c]) => '<button type="button" class="cat-chip" data-cat="' + esc(c) + '" data-tipo="' + tipo + '"><span class="ico-chico">' + icoHTML(c) + '</span>' + esc(c) + '</button>').join('') +
      '<button type="button" class="cat-chip nueva" data-nueva-cat="' + tipo + '">+ Nueva</button></div>';
    $('#aj-cats').innerHTML = bloque('gasto') + bloque('ingreso') +
      (catOcultas().length ? '<button type="button" class="link" id="cats-restaurar">Recuperar las categorías que venían con la app</button>' : '');
  }
  $('#aj-cats').addEventListener('click', (e) => {
    const b = e.target.closest('[data-cat]'); if (b) abrirCategoria(b.dataset.cat, b.dataset.tipo);
    const n = e.target.closest('[data-nueva-cat]'); if (n) abrirCategoria(null, n.dataset.nuevaCat);
    if (e.target.closest('#cats-restaurar')) {
      // Vuelven las de base borradas; las renombradas siguen con su nombre nuevo.
      const renom = catPropias().filter((c) => c.reemplaza).map((c) => c.reemplaza);
      const vuelven = catOcultas().filter((x) => !renom.includes(x));
      catPropias().filter((c) => c.reemplaza).forEach((c) => { delete c.reemplaza; });
      datos.catOcultas = [];
      guardar(); nube('perfil'); aviso(vuelven.length || renom.length ? 'Categorías recuperadas' : 'No había nada para recuperar'); render(); renderCategorias();
    }
  });

  /* ---------- Arranque ---------- */
  anotarFijosAutomaticos();
  render();
  const vieja = !datos.cotizacion || datos.cotizacion.fuente !== 'manual' && Date.now() - datos.cotizacion.fecha > 3 * 3600e3;
  if (vieja) actualizarCotizacion(true);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
