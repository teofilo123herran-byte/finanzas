/* Mis Finanzas — etapa 1: todo se guarda en este dispositivo (localStorage). */
(function () {
  'use strict';

  const CLAVE = 'finanzas.v1';
  const API_DOLAR = 'https://uy.dolarapi.com/v1/cotizaciones/usd';

  const CATEGORIAS = {
    gasto: [
      ['Súper y almacén', '🛒'], ['Comida afuera', '🍽️'], ['Transporte', '🚌'], ['Casa y alquiler', '🏠'],
      ['Servicios (UTE, OSE, internet)', '💡'], ['Salud', '🩺'], ['Estudio', '📚'], ['Ropa', '👕'],
      ['Salidas y ocio', '🎉'], ['Regalos', '🎁'], ['Otros gastos', '•']
    ],
    ingreso: [
      ['Sueldo', '💼'], ['Trabajos extra', '🛠️'], ['Regalos recibidos', '🎁'], ['Otros ingresos', '•']
    ]
  };
  const ICONO = Object.fromEntries([...CATEGORIAS.gasto, ...CATEGORIAS.ingreso]);

  /* ---------- Datos ---------- */
  function vacio() {
    return { version: 1, movimientos: [], presupuestos: {}, cotizacion: null, ajustes: { monedaVista: 'UYU' } };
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

  /* ---------- Estado de la vista ---------- */
  const hoy = new Date();
  let anio = hoy.getFullYear(), mes = hoy.getMonth();
  let vista = 'inicio';
  const movsDelMes = (y = anio, m = mes) => datos.movimientos.filter((x) => x.fecha.slice(0, 7) === clave(y, m));

  function totales(lista) {
    let ing = 0, gas = 0, sinConv = 0;
    const porCat = {};
    for (const m of lista) {
      const p = aPesos(m);
      if (p === null) { sinConv++; continue; }
      if (m.tipo === 'ingreso') ing += p;
      else { gas += p; porCat[m.categoria] = (porCat[m.categoria] || 0) + p; }
    }
    return { ing, gas, sinConv, porCat };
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
    if (vista === 'presupuesto') renderPresupuesto();
    if (vista === 'resumen') renderResumen();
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
      '<span class="ico" aria-hidden="true">' + (ICONO[m.categoria] || '•') + '</span>' +
      '<span class="txt"><span class="cat">' + esc(m.categoria) + '</span>' +
      '<span class="det">' + esc(fecha) + (m.nota ? ' · ' + esc(m.nota) : '') + '</span></span>' +
      '<span class="monto ' + m.tipo + '">' + (signo < 0 ? '−' : '+') + dinero(m.monto, m.moneda).replace('−', '') + '</span>' +
      '</button></li>';
  }
  const ordenar = (a, b) => (b.fecha.localeCompare(a.fecha)) || (b.creado || 0) - (a.creado || 0);

  function renderInicio() {
    const lista = movsDelMes();
    const t = totales(lista);
    const mv = monVista();
    $('#saldo-mes').textContent = dinero(enVista(t.ing - t.gas), mv);
    $('#tot-ing').textContent = dinero(enVista(t.ing), mv);
    $('#tot-gas').textContent = dinero(enVista(t.gas), mv);
    $('#nota-conv').textContent = t.sinConv
      ? 'Hay ' + t.sinConv + ' movimiento(s) en dólares que no se suman: cargá la cotización.'
      : (lista.some((m) => m.moneda === 'USD') ? 'Incluye dólares convertidos con la cotización guardada.' : '');

    // Alertas de presupuesto
    const al = [];
    for (const [cat, tope] of Object.entries(datos.presupuestos)) {
      if (!tope) continue;
      const g = t.porCat[cat] || 0; const p = g / tope;
      if (p >= 1) al.push('<div class="alerta critico" role="alert"><span aria-hidden="true">⛔</span><span>Te pasaste en <b>' + esc(cat) + '</b>: ' + dinero(g, 'UYU') + ' de ' + dinero(tope, 'UYU') + '.</span></div>');
      else if (p >= 0.8) al.push('<div class="alerta aviso"><span aria-hidden="true">⚠️</span><span>Ya usaste el ' + Math.round(p * 100) + ' % de <b>' + esc(cat) + '</b> (' + dinero(g, 'UYU') + ' de ' + dinero(tope, 'UYU') + ').</span></div>');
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
    const t = totales(movsDelMes());
    $('#lista-pres').innerHTML = '<div class="tarjeta">' + CATEGORIAS.gasto.map(([cat], i) => {
      const tope = datos.presupuestos[cat] || 0;
      const g = t.porCat[cat] || 0;
      const p = tope ? g / tope : 0;
      const cls = p >= 1 ? 'pasado' : p >= 0.8 ? 'alto' : '';
      const txt = tope ? dinero(g, 'UYU') + ' de ' + dinero(tope, 'UYU') + ' · ' +
        (p >= 1 ? 'te pasaste ' + dinero(g - tope, 'UYU') : 'quedan ' + dinero(tope - g, 'UYU'))
        : (g ? 'Gastado: ' + dinero(g, 'UYU') + ' · sin tope' : 'Sin tope');
      return '<div class="pres"><div class="pres-cab"><label for="p' + i + '">' + (ICONO[cat] || '') + ' ' + esc(cat) + '</label>' +
        '<input id="p' + i + '" type="number" inputmode="numeric" min="0" step="100" placeholder="Tope $" data-cat="' + esc(cat) + '" value="' + (tope || '') + '"></div>' +
        (tope ? '<div class="barra" role="progressbar" aria-label="' + esc(cat) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.min(100, Math.round(p * 100)) + '"><i class="' + cls + '" style="width:' + Math.min(100, p * 100) + '%"></i></div>' : '') +
        '<p class="pres-txt">' + txt + '</p></div>';
    }).join('') + '</div>';
  }

  function renderResumen() {
    // 1) Gastos del mes por categoría: barras horizontales, un solo tono, ordenadas.
    const t = totales(movsDelMes());
    const filas = Object.entries(t.porCat).sort((a, b) => b[1] - a[1]);
    const max = filas.length ? filas[0][1] : 0;
    $('#graf-cat').innerHTML = filas.length
      ? filas.map(([c, v]) => '<div class="graf-cat-fila" title="' + esc(c) + ': ' + dinero(v, 'UYU') + ' (' + Math.round(v / t.gas * 100) + ' %)">' +
          '<span>' + esc(c) + '</span><span class="b"><i style="width:' + (v / max * 100) + '%"></i></span>' +
          '<span class="v">' + dinero(v, 'UYU') + '</span></div>').join('')
      : '<p class="vacio">Sin gastos este mes.</p>';

    // 2) Últimos 6 meses: barras agrupadas ingresos / gastos.
    const meses = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(anio, mes - i, 1);
      const tt = totales(movsDelMes(d.getFullYear(), d.getMonth()));
      meses.push({ n: d.toLocaleDateString('es-UY', { month: 'short' }).replace('.', ''), nl: d.toLocaleDateString('es-UY', { month: 'long', year: 'numeric' }), ing: tt.ing, gas: tt.gas });
    }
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

  /* ---------- Formulario ---------- */
  const dlg = $('#dlg-mov'), form = $('#form-mov');
  let editando = null;
  function llenarCategorias(tipo, sel) {
    form.categoria.innerHTML = CATEGORIAS[tipo].map(([c, i]) => '<option' + (c === sel ? ' selected' : '') + '>' + esc(c) + '</option>').join('');
  }
  function abrirForm(m) {
    editando = m || null;
    $('#dlg-mov-tit').textContent = m ? 'Editar movimiento' : 'Nuevo movimiento';
    const tipo = m ? m.tipo : 'gasto';
    form.tipo.value = tipo;
    llenarCategorias(tipo, m && m.categoria);
    form.monto.value = m ? m.monto : '';
    form.moneda.value = m ? m.moneda : 'UYU';
    const enMes = clave(anio, mes) === hoyISO().slice(0, 7) ? hoyISO() : clave(anio, mes) + '-01';
    form.fecha.value = m ? m.fecha : enMes;
    form.nota.value = m ? (m.nota || '') : '';
    $('#mov-borrar').hidden = !m;
    dlg.showModal();
    setTimeout(() => form.monto.focus(), 50);
  }
  form.addEventListener('change', (e) => { if (e.target.name === 'tipo') llenarCategorias(e.target.value); });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const monto = parseFloat(String(form.monto.value).replace(',', '.'));
    if (!(monto > 0)) { form.monto.focus(); return; }
    const mov = {
      id: editando ? editando.id : uid(), creado: editando ? editando.creado : Date.now(),
      tipo: form.tipo.value, monto: Math.round(monto * 100) / 100, moneda: form.moneda.value,
      categoria: form.categoria.value, fecha: form.fecha.value || hoyISO(), nota: form.nota.value.trim()
    };
    // Los dólares guardan la cotización del día en que se anotan, para que el historial no cambie.
    if (mov.moneda === 'USD') mov.cot = (editando && editando.moneda === 'USD' && editando.cot) || cot() || null;
    if (editando) datos.movimientos = datos.movimientos.map((x) => x.id === mov.id ? mov : x);
    else datos.movimientos.push(mov);
    mov.editado = Date.now();
    guardar(); nube('mov', mov); dlg.close();
    const [y, m] = mov.fecha.split('-').map(Number); anio = y; mes = m - 1;
    aviso(editando ? 'Movimiento actualizado' : 'Movimiento guardado');
    if (mov.moneda === 'USD' && !cot()) aviso('Guardado. Cargá la cotización para sumar los dólares.');
    render();
  });
  $('#mov-cancelar').addEventListener('click', () => dlg.close());
  $('#mov-borrar').addEventListener('click', () => {
    if (!editando || !confirm('¿Borrar este movimiento?')) return;
    datos.movimientos = datos.movimientos.filter((x) => x.id !== editando.id);
    const id = editando.id;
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
  $('#btn-ajustes').addEventListener('click', () => { $('#aj-moneda').value = datos.ajustes.monedaVista; dlgAj.showModal(); });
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
      if (!(dlg.open && editando)) render();
    },
    /** Al salir de la cuenta: se limpia el dispositivo. */
    limpiar() { datos = vacio(); guardar(); render(); },
    aviso, render
  };

  /* ---------- Arranque ---------- */
  render();
  const vieja = !datos.cotizacion || datos.cotizacion.fuente !== 'manual' && Date.now() - datos.cotizacion.fecha > 3 * 3600e3;
  if (vieja) actualizarCotizacion(true);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
