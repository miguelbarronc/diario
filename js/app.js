import { ahora, f, iso, mas, mesMas, lunes, largo, corto, hh, N, DS, ML, registro } from './texto.js';
import { lee, pon, nuevoId, pide, empareja, cola, encola, envia, deshaz, concilia, olvida } from './puerta.js';

export const VERSION = '1.2.1';
const $ = (i) => document.getElementById(i), esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt()};`);
let { dia: HOY, hora: HORA } = ahora();
let D = lee('datos', null), S = { v: 'hoy', sub: 'sem', sem: lunes(HOY), mes: HOY.slice(0, 7) + '-01', sel: HOY, area: '', busca: '' };
let red = navigator.onLine !== false, falla = '', trabajando = 0, tipo = 'pen', ultima = null, tm = 0, aviso = '', aparatos = null, nuevoTexto = '';

const G = {
  hoy: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>',
  age: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 2.8V6M16 2.8V6"/>', mas: '<path d="M12 5v14M5 12h14"/>',
  pen: '<path d="M4 6.5l1.8 1.8L9 5M4 16.5l1.8 1.8L9 15M13 7h7.5M13 17h7.5"/>',
};
const K = { hoy: 'Hoy', age: 'Agenda', mas: 'Nueva', pen: 'Pendientes' };

// ---------------------------------------------------------------- datos
const citasDe = (d) => {
  const l = (D?.citas?.[d.slice(0, 7)] || []).filter((c) => c.d === d || (c.u && c.d <= d && d <= c.u));
  const idDe = (c) => (c.tipo === 'nota' ? '' : 'd') + c.id, fuera = new Set(cola().filter((c) => c.quitar).map(idDe));
  const mias = cola().filter((c) => c.tipo !== 'pen' && !c.quitar && c.dia === d && !l.some((x) => x.i === idDe(c))).map((c) => ({ i: c.id, t: c.titulo, d, h: c.hora, k: c.tipo === 'nota' ? 'n' : 'p', x: c.estado !== 'enviado' ? 'Se envía al haber internet' : c.tipo === 'nota' ? '' : 'Enviada a tu calendario' }));
  return l.filter((c) => !fuera.has(c.i)).concat(mias).sort((a, b) => (a.h || '').localeCompare(b.h || '') || a.t.localeCompare(b.t));
};
function pendientes() {
  const l = (D?.pendientes || []).slice(), hay = new Set(l.map((p) => N(p.t)));
  for (const c of cola()) if (c.tipo === 'pen' && !c.quitar && !c.vista && !hay.has(N(c.titulo))) l.push({ id: c.id, t: c.titulo, a: c.area, d: c.limite, e: 1, local: c.estado !== 'enviado', mal: c.estado === 'mal' });
  const fuera = new Set(cola().filter((c) => c.quitar && c.tipo === 'pen').map((c) => N(c.titulo)));
  return l.filter((p) => !(p.e && fuera.has(N(p.t)))).sort((a, b) => (a.d || '9').localeCompare(b.d || '9') || a.t.localeCompare(b.t));
}
const vence = (d) => pendientes().filter((p) => p.d === d);
const minutos = (a, b) => (Date.parse(b + 'Z') - Date.parse(a + 'Z')) / 60000;
const pcCallada = () => !!D?.bandeja && !!D?.ahora && minutos(D.bandeja, D.ahora) > 180;

function mezcla(r) {
  const c = { ...(D?.citas || {}) }, cu = { ...(D?.cuando || {}) };
  for (let m = r.desde.slice(0, 7) + '-01'; m <= r.hasta; m = mesMas(m, 1)) {
    const fin = mas(mesMas(m, 1), -1), k = m.slice(0, 7);
    if (m < r.desde || fin > r.hasta) continue;
    c[k] = r.citas.filter((x) => x.d <= fin && (x.u || x.d) >= m); cu[k] = Date.now();
  }
  for (const k of Object.keys(cu).sort((a, b) => cu[b] - cu[a]).slice(18)) { delete c[k]; delete cu[k]; }
  const x = { ...D, citas: c, cuando: cu };
  if (r.pendientes) Object.assign(x, { ahora: r.ahora, pendientes: r.pendientes, hechos: r.hechos, avisos: r.avisos, bandeja: r.bandeja, comidas: r.comidas, sinLeer: r.sinLeer });
  D = x; pon('datos', D);
}
function error(r) {
  if (r.motivo === 'clave') { olvida(); D = null; aviso = 'Este aparato ya no está conectado. Para volver a usarlo, conéctalo otra vez.'; for (const d of ['cap', 'con']) if ($(d).open) $(d).close(); }
  falla = r.motivo; red = r.motivo !== 'red';
}
function anuncia(q, c, r) {
  if (q === 'ya') avisa(`Ya estaba en tu lista${r.limite ? ', con fecha ' + corto(r.limite, HOY) : ', sin fecha'}. No lo dupliqué.`, false);
  if (q === 'tarde') avisa('Ya pasó tiempo para deshacerlo aquí. Ciérralo en Telegram o en tu Excel.', false);
  if (q === 'cola') pinta();
}
let otra = false;
export async function sincroniza() {
  if (!lee('llave')) return;
  if (trabajando) { otra = true; return; }
  trabajando = 1; pastilla(); let repuesta = false;
  try {
    do {
      otra = false;
      let r = await envia(anuncia);
      if (r.ok) {
        const desde = mesMas(HOY, -1);
        r = await pide('ver', { desde, hasta: mas(mesMas(HOY, 3), -1), capturas: cola().filter((c) => c.tipo === 'pen' && c.estado === 'enviado').map((c) => c.id) });
      }
      if (r.ok) {
        red = true; falla = ''; concilia(r.capturas || {}); mezcla(r);
        if (!repuesta && cola().some((c) => c.estado === 'local' && !c.quitar)) repuesta = otra = true;      // algo no llegó: se manda otra vez, una sola en esta pasada
        const l = lee('llave'); if (l && l.principal !== r.principal) pon('llave', { ...l, principal: r.principal });
      } else error(r);
    } while (otra && !falla && lee('llave'));
  } finally { trabajando = 0; pinta(); }
}
async function traeMes(m) {                              // un mes que todavía no está en este aparato
  const k = m.slice(0, 7); if (D?.citas?.[k] || !lee('llave')) return;
  const r = await pide('ver', { solo: 'citas', desde: m, hasta: mas(mesMas(m, 1), -1) });
  if (r.ok) mezcla(r); else error(r);
  pinta();
}

// ---------------------------------------------------------------- pantallas
const KD = { p: 'p', d: 'd', u: 'u', c: 'c', n: 'n' };
const sub = (c) => [c.k === 'n' ? 'Nota' : '', c.f && c.h ? 'Hasta las ' + hh(c.f) : '', c.u ? 'Hasta el ' + corto(c.u, HOY) : '', c.l || '', c.x || ''].filter(Boolean).map((t) => `<small>${esc(t)}</small>`).join('');
const rc = (c, s) => `<div class="r ${KD[c.k] || 'c'}"><i></i><span>${c.h ? hh(c.h) + ' ' : ''}${esc(c.t)}${s ? `<small>${esc(s)}</small>` : sub(c)}</span></div>`;
const rv = (p) => `<div class="r v"><i></i><span>${esc(p.t)}<small>Vence</small></span></div>`;
const estado = (p) => (p.mal ? '<small class="mal">No se pudo guardar así. Cámbiale el texto.</small>' : p.local ? '<small>Guardado aquí, se envía al haber internet</small>' : p.e ? '<small>En espera de tu PC para entrar al Excel</small>' : '');
const cuando = (p) => (p.d ? (p.d < HOY ? `<small class="v">Venció ${p.d === mas(HOY, -1) ? 'ayer' : 'el ' + corto(p.d, HOY)}</small>` : `<small>${p.d === HOY ? 'Vence hoy' : 'Vence ' + (p.d === mas(HOY, 1) ? 'mañana' : 'el ' + corto(p.d, HOY))}</small>`) : '<small>Sin fecha</small>') + estado(p);
const rp = (p) => `<div class="r ${p.d && p.d <= HOY ? 'v' : 'c'}"><i></i><span>${esc(p.t)}${cuando(p)}</span>${p.local ? `<button class="b ch" data-a="quita" data-x="${esc(p.id)}">Quitar</button>` : ''}</div>`;
const ren = (p) => `<div class="ren">${esc(p.t)}${cuando(p)}</div>`;
const lista = (d) => vence(d).map(rv).concat(citasDe(d).map((c) => rc(c))).join('');
const dia = (d, vacio = 'Libre') => `<div class="dia ${d === HOY ? 'hoy' : ''}"><b>${DS[f(d).getDay()]}<span>${f(d).getDate()}</span></b><div>${lista(d) || `<div class="vac">${vacio}</div>`}</div></div>`;
function textoPastilla() {
  const h = D?.ahora ? (D.ahora.slice(0, 10) === HOY ? hh(D.ahora.slice(11)) : corto(D.ahora.slice(0, 10), HOY)) : '';
  if (trabajando) return ['va', 'Actualizando'];
  if (!red) return ['mal', h ? `Sin conexión, ${h}` : 'Sin conexión'];
  if (falla) return ['mal', 'Falta actualizar'];
  if (pcCallada()) return ['mal', 'PC sin contestar'];
  return ['', h ? `Al día, ${h}` : 'Conectar'];
}
function pastilla() { const b = document.querySelector('.pill'); if (b) { const [c, t] = textoPastilla(); b.className = 'pill ' + c; b.lastElementChild.textContent = t; } }
const cab = (t, s) => { const [c, p] = textoPastilla(); return `<div class="top"><div><h1>${t}</h1><small>${s}</small></div><button class="pill ${c}" data-a="con"><i></i><span>${p}</span></button></div>`; };
const flechas = (t, q) => `<div class="seg"><button class="b q" data-a="pasa" data-x="-1" aria-label="${q} anterior">‹</button><h2>${t}</h2><button class="b q" data-a="pasa" data-x="1" aria-label="${q} siguiente">›</button></div>`;
const sinMes = (d) => (D?.citas?.[d.slice(0, 7)] ? '' : `<div class="nota">${red ? 'Trayendo las citas de este mes…' : 'Las citas de este mes todavía no están en este aparato. Aparecen al haber internet.'}</div>`);

const V = {
  hoy() {
    const p = pendientes(), deb = p.filter((x) => x.d && x.d <= HOY), hab = (D?.hechos || []).filter((x) => x.h.slice(0, 10) === HOY), cs = citasDe(HOY), nc = cs.filter((c) => c.k !== 'n').length;
    const co = (D?.comidas || []).filter((c) => c[0] === HOY), sc = co.filter((c) => c[1] >= HORA);
    const filas = cs.map((c) => [c.h || '', `<div class="as ${c.h && c.k !== 'n' && (c.f || c.h) < HORA ? 'ya' : ''}"><time>${c.h ? hh(c.h) : 'día'}</time><div>${esc(c.t)}${sub(c)}</div></div>`]);
    if (sc.length) filas.push([sc[0][1], `<div class="as"><time>${hh(sc[0][1])}</time><div>${esc(sc[0][2])}<small>Comidas y suplementos: ${sc.length === 1 ? 'es lo último de hoy' : `faltan ${sc.length} de ${co.length}`}</small></div></div>`]);
    const asientos = filas.sort((a, b) => a[0].localeCompare(b[0])).map((x) => x[1]).join('');
    return cab(`${largo(HOY).split(' de ')[0]}`, `${ML[f(HOY).getMonth()].replace(/^./, (x) => x.toUpperCase())} de ${HOY.slice(0, 4)}`)
      + (pcCallada() ? `<div class="nota">Tu PC no ha contestado desde ${D.bandeja.slice(0, 10) === HOY ? 'las ' + hh(D.bandeja.slice(11)) : 'el ' + corto(D.bandeja.slice(0, 10), HOY)}. Lo que captures espera y entra al Excel cuando encienda.</div>` : '')
      + `<div class="cols"><div><div class="lb"><div class="dh"><div><h2>Debe</h2>${deb.map(ren).join('') || '<div class="vac">Nada por hoy</div>'}</div><div><h2>Haber</h2>${hab.map((x) => `<div class="ren">${esc(x.t)}<small>Hecho a las ${hh(x.h.slice(11))}</small></div>`).join('') || '<div class="vac">Lo que cierres hoy en Telegram o en tu Excel pasa aquí.</div>'}</div></div><div class="saldo"><span>Saldo del día</span><b>${deb.length}</b></div></div></div>`
      + `<div><div class="lb"><header><h2>Asientos del día</h2><small>${nc === 1 ? '1 cita' : nc + ' citas'}</small></header>${asientos || '<div class="vac">Sin citas hoy.</div>'}</div>`
      + `<div class="card"><h2>Lo que sigue</h2>${[1, 2, 3].map((n) => dia(mas(HOY, n))).join('')}</div></div></div>`;
  },
  age() {
    let c;
    if (S.sub === 'sem') {
      const ds = [0, 1, 2, 3, 4, 5, 6].map((n) => mas(S.sem, n)), a = f(ds[0]), b = f(ds[6]);
      c = flechas(`${a.getDate()}${a.getMonth() !== b.getMonth() ? ' de ' + ML[a.getMonth()].slice(0, 3) : ''} al ${b.getDate()} de ${ML[b.getMonth()]}`, 'Semana') + (sinMes(ds[0]) || sinMes(ds[6])) + `<div class="card">${ds.map((d) => dia(d, D?.citas?.[d.slice(0, 7)] ? 'Libre' : '')).join('')}</div>`;
    } else {
      const a = f(S.mes), n = f(mas(mesMas(S.mes, 1), -1)).getDate(), h = (a.getDay() + 6) % 7; let g = '';
      for (let i = 0; i < n; i++) {
        const d = mas(S.mes, i), l = vence(d).map(() => 'v').concat(citasDe(d).map((x) => KD[x.k] || 'c'));
        g += `<button data-a="sel" data-x="${d}" class="${d === HOY ? 'hoy' : ''}" aria-pressed="${d === S.sel}" aria-label="${largo(d)}, ${l.length === 1 ? '1 asunto' : l.length + ' asuntos'}">${i + 1}<span>${l.slice(0, 4).map((k) => `<i class="${k}"></i>`).join('')}</span></button>`;
      }
      c = flechas(`${ML[a.getMonth()]} de ${a.getFullYear()}`, 'Mes') + sinMes(S.mes) + `<div class="cols"><div class="card"><div class="mes">${['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].map((d) => `<em>${d}</em>`).join('')}${'<em></em>'.repeat(h)}${g}</div></div><div class="card"><h2>${largo(S.sel)}</h2>${lista(S.sel) || '<div class="vac">Libre</div>'}</div></div>`;
    }
    return cab('Agenda', 'Citas y vencimientos juntos') + `<div class="seg"><button class="b" data-a="sub" data-x="sem" aria-pressed="${S.sub === 'sem'}">Semana</button><button class="b" data-a="sub" data-x="mes" aria-pressed="${S.sub === 'mes'}">Mes</button><button class="b" data-a="aHoy">Hoy</button><input id="bu" type="search" placeholder="Buscar" aria-label="Buscar en tu agenda" value="${esc(S.busca)}"></div><div id="res"></div><div id="cal">${c}</div>`;
  },
  pen() {
    const t = pendientes(), nom = new Map(); for (const p of t) if (!nom.has(N(p.a))) nom.set(N(p.a), p.a || 'General');
    if (S.area && !nom.has(S.area)) S.area = '';
    const l = S.area ? t.filter((p) => N(p.a) === S.area) : t, av = D?.avisos || [], he = D?.hechos || [];
    const gr = [['Atrasados', (p) => p.d && p.d < HOY], ['Hoy', (p) => p.d === HOY], ['Próximos', (p) => p.d > HOY], ['Sin fecha', (p) => !p.d]];
    return cab('Pendientes', `${t.length === 1 ? '1 abierto' : t.length + ' abiertos'}, los mismos de tu Excel y Telegram`)
      + (nom.size > 1 ? `<div class="seg"><button class="b" data-a="area" data-x="" aria-pressed="${!S.area}">Todos</button>${[...nom].map(([k, v]) => `<button class="b" data-a="area" data-x="${esc(k)}" aria-pressed="${k === S.area}">${esc(v.replace(/^Recursos (.)/i, (_, x) => x.toUpperCase()))}</button>`).join('')}</div>` : '')
      + `<div class="card">${gr.map(([n, q]) => { const g = l.filter(q); return g.length ? `<h2>${n}</h2>${g.map(rp).join('')}` : ''; }).join('') || `<div class="vac">${D ? 'Nada abierto aquí.' : 'Todavía no llega tu lista.'}</div>`}</div>`
      + `<p><small>Para cerrar uno, usa el botón de Telegram o cambia su Estado en tu Excel.</small></p>`
      + (av.length ? `<details class="card"><summary>Avisos de Telegram (${av.length})</summary>${av.map((a) => `<div class="r d"><i></i><span>${esc(a.t)}<small>${esc(a.a)}</small></span></div>`).join('')}</details>` : '')
      + (he.length ? `<details class="card"><summary>Hechos en 7 días (${he.length})</summary>${he.map((a) => `<div class="r c"><i></i><span>${esc(a.t)}<small>${corto(a.h.slice(0, 10), HOY)}, ${hh(a.h.slice(11))}</small></span></div>`).join('')}</details>` : '');
  },
};
const enInicio = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const esIphone = () => /iPhone|iPad/.test(navigator.userAgent);
function conecta() {
  const n = lee('nombre', esIphone() ? 'iPhone' : 'i7');
  const forma = `<form id="fe"><label>¿Qué aparato es?<select id="en">${['iPhone', 'i7', 'Ryzen'].map((x) => `<option ${x === n ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label>Pega aquí el texto que empieza con DIARIO<textarea id="ep" spellcheck="false" autocapitalize="off" autocorrect="off"></textarea></label><p id="em" class="mal" role="alert" hidden></p><button class="b f" id="eb">Conectar</button></form>`;
  const safari = esIphone() && !enInicio();      // en Safari primero va el ícono; conectar aquí queda guardado abajo
  return `<div class="uno"><img src="icons/alas-192.png" alt=""><h1>Diario</h1>${aviso ? `<p class="mal">${esc(aviso)}</p>` : ''}`
    + (safari ? `<div class="nota"><b>Primero agrégala a tu inicio.</b><ol><li>Toca el botón Compartir de Safari.</li><li>Toca Agregar a inicio y luego Agregar.</li><li>Cierra Safari y abre Diario desde su ícono. Ahí la conectas.</li></ol></div><p><small>Lo que conectes en Safari no pasa al ícono.</small></p><details><summary>Conectarla solo en Safari</summary>${forma}</details>`
      : `<p>Este aparato todavía no está conectado con tu agenda.</p>${forma}`) + '</div>';
}
function pinta(arriba) {
  const a = ahora(); if (a.dia !== HOY) { if (S.sel === HOY) S.sel = a.dia; if (S.sem === lunes(HOY)) S.sem = lunes(a.dia); if (S.mes === HOY.slice(0, 7) + '-01') S.mes = a.dia.slice(0, 7) + '-01'; } HOY = a.dia; HORA = a.hora;
  const con = !!lee('llave'); document.body.classList.toggle('sola', !con); $('n').hidden = !con;
  if (!con) { if (!$('fe') || aviso) { const v = $('ep')?.value || ''; $('m').innerHTML = conecta(); $('ep').value = v; aviso = ''; } return; }
  $('n').innerHTML = Object.keys(K).map((k) => `<button ${k === 'mas' ? 'class="mas" data-a="nueva"' : `data-a="ir" data-x="${k}"`} ${k === S.v ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${G[k]}</svg>${K[k]}</button>`).join('');
  const ab = [...document.querySelectorAll('details')].map((d) => d.open), foco = document.activeElement?.id === 'bu', y = scrollY;
  $('m').innerHTML = V[S.v]();
  if (!arriba) document.querySelectorAll('#m details').forEach((d, i) => { d.open = !!ab[i]; });
  if ($('bu')) { busca(); if (foco) { const b = $('bu'); b.focus(); b.setSelectionRange(b.value.length, b.value.length); } }
  scrollTo(0, arriba ? 0 : y);
  if ($('con').open) ajustes();
}
function busca() {
  const q = N(S.busca.trim()), si = q.length > 1; $('cal').hidden = si; if (!si) { $('res').innerHTML = ''; return; }
  const v = new Map(); for (const m of Object.values(D?.citas || {})) for (const c of m) if (N(c.t + ' ' + (c.l || '')).includes(q)) v.set(c.i + c.d, c);
  const l = [...v.values()].concat(pendientes().filter((p) => N(p.t).includes(q)).map((p) => ({ t: p.t, d: p.d || '', k: 'v' }))).sort((a, b) => a.d.localeCompare(b.d)), i = l.findIndex((x) => x.d >= HOY), o = i < 0 ? l : l.slice(i).concat(l.slice(0, i).reverse());
  $('res').innerHTML = `<div class="card">${o.slice(0, 60).map((c) => (c.k === 'v' ? `<div class="r v"><i></i><span>${esc(c.t)}<small>${c.d ? 'Vence el ' + largo(c.d) : 'Pendiente sin fecha'}</small></span></div>` : rc({ ...c, h: '' }, `${largo(c.d)} de ${c.d.slice(0, 4)}${c.h ? ', ' + hh(c.h) : ''}`))).join('') || '<div class="vac">No encontré nada con esas palabras en los meses guardados.</div>'}</div>`;
}

// ---------------------------------------------------------------- nueva captura
function avisa(t, des) { $('av').firstElementChild.textContent = t; $('des').hidden = !des; $('av').hidden = false; clearTimeout(tm); tm = setTimeout(() => { $('av').hidden = true; }, 7000); }
const armado = () => {
  let v = $('q').value; const m = /^\s*(nuevo|nueva|pendiente|cita|nota)\s*:/i.exec(v);
  if (m) { const p = m[1].toLowerCase(); tipo = p === 'cita' || p === 'nota' ? p : 'pen'; v = v.slice(m[0].length); }      // igual que en Telegram
  const r = registro(`${tipo === 'pen' ? 'nuevo' : tipo}: ${v}`, HOY); if (tipo === 'pen' && r.h && r.t) r.t += ` (${hh(r.h)})`; return r;
};
function lees() { const r = armado(); $('fd').value = r.d || (tipo === 'pen' ? '' : HOY); $('fh').value = r.h; ve(); }
function ve() {
  const r = armado(), d = $('fd').value, h = $('fh').value, cita = tipo === 'cita', nota = tipo === 'nota';
  $('tc').textContent = cita ? 'Nueva cita' : nota ? 'Nueva nota' : 'Nuevo pendiente'; $('lh').hidden = !cita; $('la').hidden = tipo !== 'pen'; $('q').placeholder = nota ? 'Se fue la luz dos horas' : cita ? 'Junta en Dirección el jueves a las 10' : 'Llamar al proveedor el martes';
  $('t-cita').setAttribute('aria-pressed', String(cita)); $('t-pen').setAttribute('aria-pressed', String(tipo === 'pen')); $('t-nota').setAttribute('aria-pressed', String(nota)); $('gu').disabled = !N(r.t).replace(/[^a-z0-9$]/g, '') || (tipo !== 'pen' && !d);
  $('lee').innerHTML = r.t ? `<b>${esc(r.t)}</b>${d ? `${largo(d)}${d.slice(0, 4) === HOY.slice(0, 4) ? '' : ' de ' + d.slice(0, 4)}` : tipo !== 'pen' ? 'Falta el día' : 'Sin fecha'}${cita ? (h ? ', ' + hh(h) : ', todo el día') : ''}${d && d < HOY && !nota ? ' <b class="mal">Ese día ya pasó</b>' : ''}` : '<small>Aquí verás lo que entendió, antes de guardar.</small>';
}
function guarda() {
  const r = armado(), dia = $('fd').value; if ($('gu').disabled) return;
  const c = { id: nuevoId(), tipo, titulo: r.t.slice(0, tipo === 'nota' ? 600 : 200), estado: 'local', creado: Date.now() };
  if (tipo === 'cita') Object.assign(c, { dia, hora: $('fh').value }); else if (tipo === 'nota') Object.assign(c, { dia, hora: dia === HOY ? ahora().hora : '' }); else Object.assign(c, { limite: dia, area: $('fa').value });
  if (!encola(c)) { avisa('Este aparato no tiene espacio para guardarlo. No se perdió lo escrito.', false); return; }
  $('cap').close(); $('q').value = ''; ultima = c;
  if (tipo !== 'pen') { S.sel = dia; S.mes = dia.slice(0, 7) + '-01'; S.sem = lunes(dia); }
  pinta();
  avisa((tipo === 'cita' ? `Cita guardada para ${corto(dia, HOY)}.` : tipo === 'nota' ? 'Nota guardada.' : 'Pendiente guardado.') + (red && navigator.onLine !== false ? '' : ' Se envía al haber internet.'), true);
  sincroniza();
}

// ---------------------------------------------------------------- conexión y aparatos
function ajustes() {
  const l = lee('llave'), q = cola().filter((c) => !c.quitar), esp = q.filter((c) => c.estado !== 'enviado').length, et = (D?.pendientes || []).filter((p) => p.e).length;
  const ln = (k, t, s) => `<div class="r ${k}"><i></i><span>${t}<small>${s}</small></span></div>`;
  const cu = D?.ahora ? `${corto(D.ahora.slice(0, 10), HOY)}, ${hh(D.ahora.slice(11))}` : 'todavía nada';
  $('cx').innerHTML = `<h2>Conexión</h2><div>${ln(red && !falla ? 'c' : 'v', 'Tu calendario y tus pendientes', (red && !falla ? 'Al día: ' : !red ? 'Sin conexión. Copia de: ' : 'No contestó bien. Copia de: ') + cu)}`
    + ln(pcCallada() ? 'v' : 'c', 'Tu PC, que escribe en el Excel', D?.bandeja ? `Contestó: ${corto(D.bandeja.slice(0, 10), HOY)}, ${hh(D.bandeja.slice(11))}` : 'Sin datos')
    + ln(esp ? 'd' : 'c', 'Capturas', `${esp ? `${esp} por enviar desde este aparato` : 'Todo enviado'}${et ? `, ${et} en espera de tu PC` : ''}`)
    + (D?.sinLeer?.length ? ln('v', 'Calendarios que no contestaron', esc(D.sinLeer.join(', '))) : '') + `</div><div class="acc"><button class="b f" data-a="act">Actualizar</button><button class="b" data-a="cierra">Cerrar</button></div>`
    + `<h2>Aparatos</h2><div>${aparatos ? aparatos.map((a) => `<div class="r c"><i></i><span>${esc(a.nombre)}${a.yo ? ' (este)' : ''}<small>Conectado ${/^(hoy|ayer)$/.test(corto(a.desde, HOY)) ? corto(a.desde, HOY) : 'el ' + corto(a.desde, HOY)}${a.visto ? `, usado ${corto(a.visto.slice(0, 10), HOY)}` : ''}${a.principal ? '. Principal' : ''}</small></span>${l?.principal && !a.yo ? `<button class="b ch no" data-a="saca" data-x="${esc(a.id)}">Quitar</button>` : ''}</div>`).join('') : `<div class="vac">${red ? 'Preguntando…' : 'Se ven al haber internet.'}</div>`}</div>`
    + (nuevoTexto ? `<label>Pégalo en el otro aparato. Sirve una vez, durante 15 minutos<textarea id="nt" readonly>${esc(nuevoTexto)}</textarea></label><div class="acc"><button class="b f" data-a="copia">Copiar</button></div>` : l?.principal ? '<div class="acc"><button class="b" data-a="agrega">Agregar otro aparato</button></div>' : '<small>Para agregar o quitar aparatos, usa el principal.</small>')
    + `<div class="acc"><button class="b no" data-a="olvida">Desconectar este aparato</button></div><small>Diario ${VERSION}</small>`;
}
async function pideAparatos(acc, d) { const r = await pide(acc, d); if (r.ok) { if (r.aparatos) aparatos = r.aparatos; if (r.texto) nuevoTexto = r.texto; } else error(r); if ($('con').open) ajustes(); if (!lee('llave')) pinta(); return r; }
let seguro = '';
const confirma = (b, k, t) => { if (seguro === k) { seguro = ''; return true; } seguro = k; b.textContent = t; setTimeout(() => { seguro = ''; }, 5000); return false; };   // sin ventanas del sistema: pide un segundo toque

const A = {
  ir(x) { S.v = x; S.busca = ''; pinta(true); sincroniza(); if (x === 'age') cubre(); },
  nueva() { tipo = S.v === 'age' ? 'cita' : 'pen'; $('fa').value = 'General'; $('cap').showModal(); lees(); $('q').focus(); },
  tipo(x) { tipo = x; lees(); }, cierra(_, b) { b.closest('dialog').close(); },
  sub(x) { S.sub = x; pinta(); cubre(); }, aHoy() { S.sel = HOY; S.sem = lunes(HOY); S.mes = HOY.slice(0, 7) + '-01'; S.busca = ''; pinta(); },
  sel(x) { S.sel = x; pinta(); document.querySelector(`[data-x="${x}"]`)?.focus({ preventScroll: true }); }, area(x) { S.area = x; pinta(); },
  pasa(x) { if (S.sub === 'sem') S.sem = mas(S.sem, 7 * x); else { S.mes = mesMas(S.mes, +x); S.sel = S.mes.slice(0, 7) === HOY.slice(0, 7) ? HOY : S.mes; } pinta(); cubre(); },
  des() { if (ultima) { deshaz(ultima); ultima = null; $('av').hidden = true; pinta(); sincroniza(); } },
  quita(x) { deshaz({ id: x, tipo: 'pen' }); pinta(); sincroniza(); },
  con() { nuevoTexto = ''; ajustes(); $('con').showModal(); pideAparatos('aparatos'); }, act() { sincroniza(); ajustes(); },
  agrega() { pideAparatos('agregar').then((r) => { if (!r.ok) avisa('No se pudo. Revisa tu conexión e intenta otra vez.', false); }); },
  async copia(_, b) { try { await navigator.clipboard.writeText(nuevoTexto); b.textContent = 'Copiado'; } catch { $('nt').focus(); $('nt').select(); } },
  saca(x, b) { if (confirma(b, x, '¿Seguro?')) pideAparatos('quitar', { id: x }); },
  async olvida(_, b) {
    if (!confirma(b, 'yo', cola().some((c) => c.estado !== 'enviado') ? 'Hay capturas sin enviar. ¿Desconectar?' : '¿Seguro? Toca otra vez')) return;
    const l = lee('llave'); pide('quitar', { id: l.id }, l); olvida(); pon('cola'); D = null; aparatos = null; aviso = 'Este aparato quedó desconectado y se borró su copia.'; $('con').close(); pinta();
  },
};
function cubre() { if (S.sub === 'mes') traeMes(S.mes); else for (const m of new Set([S.sem, mas(S.sem, 6)].map((d) => d.slice(0, 7) + '-01'))) traeMes(m); }
const MOTIVO = { texto: 'Ese texto no está completo. Copia el renglón entero, desde DIARIO.', vencido: 'Ese texto ya venció o ya se usó. Saca uno nuevo.', codigo: 'Ese texto ya no sirve. Saca uno nuevo.', muchos: 'Ya hay 10 aparatos conectados. Quita uno primero.', espacio: 'Este aparato no dejó guardar la conexión. Revisa que no estés en navegación privada.', red: 'No hubo respuesta. Revisa tu internet e intenta otra vez.' };

document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-a]'); if (b) A[b.dataset.a](b.dataset.x, b); else if (ev.target.id === 'con') $('con').close();
});
document.addEventListener('input', (ev) => { const i = ev.target.id; if (i === 'bu') { S.busca = ev.target.value; busca(); } else if (i === 'q') lees(); else if (i === 'fd' || i === 'fh') ve(); });
document.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  if (ev.target.id === 'fc') { guarda(); return; }
  if (ev.target.id !== 'fe') return;
  const b = $('eb'), em = $('em'), n = $('en').value; b.disabled = true; b.textContent = 'Conectando…'; em.hidden = true;
  const r = await empareja($('ep').value, n);
  if (r.ok) { pon('nombre', n); D = null; pinta(true); sincroniza(); return; }
  b.disabled = false; b.textContent = 'Conectar'; em.textContent = MOTIVO[r.motivo] || 'Algo falló. Intenta otra vez.'; em.hidden = false;
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { pinta(); sincroniza(); } });
addEventListener('online', () => { red = true; sincroniza(); }); addEventListener('offline', () => { red = false; pinta(); });
addEventListener('storage', (e) => { if (e.key?.startsWith('diario-')) { D = lee('datos', null); pinta(); } });      // otra ventana de la app en la misma PC
setInterval(() => { if (!document.hidden && !$('cap').open) { if (ahora().dia !== HOY || Date.now() % 300000 < 60000) sincroniza(); else pinta(); } }, 60000);

pinta(true); sincroniza();
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator) {
  const habia = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then((r) => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (habia && !$('cap').open && !$('con').open) location.reload(); });
}
