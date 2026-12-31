import { ahora, f, iso, mas, mesMas, lunes, largo, corto, hh, N, DS, ML, registro } from './texto.js';
import { lee, pon, nuevoId, pide, empareja, cola, encola, envia, deshaz, concilia, olvida } from './puerta.js';

export const VERSION = '1.3.0';
const $ = (i) => document.getElementById(i), esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt()};`);
let { dia: HOY, hora: HORA } = ahora();
let D = lee('datos', null), S = { v: 'hoy', sub: 'sem', sem: lunes(HOY), mes: HOY.slice(0, 7) + '-01', sel: HOY, area: '', busca: '', ab: '', modo: '', bp: '', fe: '', es: 'ab', amb: lee('amb', '') };
let red = navigator.onLine !== false, falla = '', trabajando = 0, tipo = 'pen', ultima = null, tm = 0, aviso = '', aparatos = null, nuevoTexto = '', CER = null, E = null, nomb = '', ocupado = '';

const G = {
  hoy: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>',
  age: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 2.8V6M16 2.8V6"/>', mas: '<path d="M12 5v14M5 12h14"/>',
  pen: '<path d="M4 6.5l1.8 1.8L9 5M4 16.5l1.8 1.8L9 15M13 7h7.5M13 17h7.5"/>', res: '<path d="M4 20h16M7 16.5v-5M12 16.5v-10M17 16.5v-7"/>',
};
const K = { hoy: 'Hoy', age: 'Agenda', mas: 'Nueva', pen: 'Pendientes', res: 'Resumen' };

// ---------------------------------------------------------------- datos
const deAmb = (q, x) => !S.amb || !x || x === S.amb;                       // lo que no tiene marca se ve en los dos
const ambP = (p) => (N(p.a) === 'personal' ? 'p' : 't');
const citasDe = (d) => {
  const l = (D?.citas?.[d.slice(0, 7)] || []).filter((c) => c.d === d || (c.u && c.d <= d && d <= c.u)), q = cola();
  const idDe = (c) => (c.tipo === 'nota' ? '' : 'd') + c.id, fuera = new Set(q.filter((c) => c.quitar && c.tipo !== 'op').map(idDe));
  const mias = q.filter((c) => (c.tipo === 'cita' || c.tipo === 'nota') && !c.quitar && c.dia === d && !l.some((x) => x.i === idDe(c))).map((c) => ({ i: c.id, t: c.titulo, d, h: c.hora, f: c.fin, l: c.lugar, b: c.amb, k: c.tipo === 'nota' ? 'n' : 'p', x: c.estado !== 'enviado' ? 'Se envía al haber internet' : c.tipo === 'nota' ? '' : 'Enviada a tu calendario' }));
  const z = new Map(q.filter((c) => c.tipo === 'op' && c.i).map((c) => [c.i, (c.op === 'cita_hecha') !== !!c.quitar]));
  return l.filter((c) => !fuera.has(c.i)).map((c) => (z.has(c.i) ? { ...c, z: z.get(c.i) } : c)).concat(mias).filter((c) => deAmb(c, c.b)).sort((a, b) => (a.h || '').localeCompare(b.h || '') || a.t.localeCompare(b.t));
};
const CORTO = { titulo: 't', area: 'a', limite: 'd', prioridad: 'p', nota: 'n', subs: 's', rep: 'r', rec: 'rc' };
const cortos = (c) => Object.fromEntries(Object.entries(c || {}).map(([k, v]) => [CORTO[k], v]));
function todos() {                                          // lo que dijo la puerta, más lo que tocaste y todavía no llega
  const l = (D?.pendientes || []).slice(), hay = new Set(l.map((p) => N(p.t))), q = cola();
  for (const c of q) if (c.tipo === 'pen' && !c.quitar && !c.vista && !hay.has(N(c.titulo))) l.push({ ...cortos(c.extra), id: c.k || c.id, cap: c.id, t: c.titulo, a: c.area, d: c.limite, e: 1, local: c.estado !== 'enviado', mal: c.estado === 'mal' });
  const fuera = new Set(q.filter((c) => c.quitar && c.tipo === 'pen').map((c) => N(c.titulo)));
  const r = l.filter((p) => !(p.e && fuera.has(N(p.t))));
  for (const c of q) if (c.tipo === 'op' && c.k) {
    const i = r.findIndex((p) => p.id === c.k), vuelve = c.op === 'reabrir' ? !c.quitar : c.quitar;
    if (c.op === 'editar') { if (i >= 0) r[i] = { ...r[i], ...(c.quitar ? c.antes : cortos(c.campos)), w: r[i].e ? undefined : 1, local: c.estado !== 'enviado' || r[i].local }; }
    else if (!vuelve) { if (i >= 0) r.splice(i, 1); } else if (i < 0 && c.p) r.push({ ...c.p, w: 1, local: c.estado !== 'enviado' });
  }
  return r.sort((a, b) => (a.d || '9').localeCompare(b.d || '9') || PR(a) - PR(b) || a.t.localeCompare(b.t));
}
const PR = (p) => ({ Alta: 0, Baja: 2 }[p.p] ?? 1);
const pendientes = () => todos().filter((p) => deAmb(p, ambP(p)));
function hechos() {
  let l = (D?.hechos || []).slice();
  for (const c of cola()) if (c.tipo === 'op' && c.k) {
    if (c.op === 'cerrar' && !c.quitar) { if (!l.some((x) => x.id === c.k)) l.unshift({ id: c.k, t: c.p.t, a: c.p.a, d: c.p.d, h: c.h, w: 1, local: c.estado !== 'enviado' }); }
    else if (c.op === 'cerrar' || c.op === 'reabrir') l = l.filter((x) => x.id !== c.k);
  }
  return l.filter((p) => deAmb(p, ambP(p)));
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
  if (r.pendientes) Object.assign(x, { ahora: r.ahora, pendientes: r.pendientes, hechos: r.hechos, avisos: r.avisos, bandeja: r.bandeja, comidas: r.comidas, sinLeer: r.sinLeer, cals: r.cals, recCitas: r.recCitas, ajustes: r.ajustes, avisa: r.avisa });
  D = x; pon('datos', D);
}
function error(r) {
  if (r.motivo === 'clave') { olvida(); D = null; aviso = 'Este aparato ya no está conectado. Para volver a usarlo, conéctalo otra vez.'; for (const d of ['cap', 'con', 'ed']) if ($(d).open) $(d).close(); }
  falla = r.motivo; red = r.motivo !== 'red';
}
function anuncia(q, c, r) {
  if (q === 'ya') avisa(`Ya estaba en tu lista${r.limite ? ', con fecha ' + corto(r.limite, HOY) : ', sin fecha'}. No lo dupliqué.`, false);
  if (q === 'tarde') avisa('Ya pasó tiempo para deshacerlo aquí. Ciérralo en Telegram o en tu Excel.', false);
  if (q === 'tarde' && c.tipo === 'op') avisa('Eso ya cambió después, así que lo dejé como está ahora.', false);
  if (q === 'nocambio') { avisa(r.motivo === 'existe' ? 'Ya tienes otro pendiente con ese nombre. No lo cambié.' : `No se pudo cambiar «${(c.p?.t || '').slice(0, 40)}». Quedó como estaba.`, false); pinta(); }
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
      let ini = 0, r = await envia(anuncia);
      if (r.ok) {
        const desde = mesMas(HOY, -1); ini = Date.now();
        r = await pide('ver', { desde, hasta: mas(mesMas(HOY, 3), -1), capturas: cola().filter((c) => c.tipo === 'pen' && c.estado === 'enviado').map((c) => c.id) });
      }
      if (r.ok) {
        red = true; falla = ''; concilia(r.capturas || {}, ini); mezcla(r);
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
const llaveC = (c, g) => `${g}~c~${c.d}~${c.i}`, llaveP = (p, g) => `${g}~p~${p.id}`;
const tocable = (c) => c.k !== 'n' && c.k !== 'd' && !c.x;                  // festivos y notas no tienen nada que cambiar
const fila = (cl, k, tx, bot) => (k ? `<div class="fila"><button class="r ${cl}" data-a="abre" data-x="${esc(k)}" aria-expanded="${S.ab === k}"><i></i><span>${tx}</span></button>${S.ab === k ? bot() : ''}</div>` : `<div class="r ${cl}"><i></i><span>${tx}</span></div>`);
const tz = (c) => (c.z ? `<s>${esc(c.t)}</s>` : esc(c.t));
const rc = (c, s, g) => fila((KD[c.k] || 'c') + (c.z ? ' ya' : ''), tocable(c) && llaveC(c, g), `${c.h ? hh(c.h) + ' ' : ''}${tz(c)}${s ? `<small>${esc(s)}</small>` : sub(c)}`, () => botC(c, llaveC(c, g)));
const rv = (p, g) => fila('v', llaveP(p, g), `${esc(p.t)}<small>Vence</small>`, () => botP(p, llaveP(p, g)));
const estado = (p) => (p.mal ? '<small class="mal">No se pudo guardar así. Cámbiale el texto.</small>' : p.local ? '<small>Guardado aquí, se envía al haber internet</small>' : p.e ? '<small>En espera de tu PC para entrar al Excel</small>' : p.w ? '<small>Cambio en espera de tu PC para pasar al Excel</small>' : '');
const cuando = (p) => (p.d ? (p.d < HOY ? `<small class="v">Venció ${p.d === mas(HOY, -1) ? 'ayer' : 'el ' + corto(p.d, HOY)}</small>` : `<small>${p.d === HOY ? 'Vence hoy' : 'Vence ' + (p.d === mas(HOY, 1) ? 'mañana' : 'el ' + corto(p.d, HOY))}</small>`) : '<small>Sin fecha</small>') + seña(p) + estado(p);
const REP = { semana: 'Cada semana', mes: 'Cada mes', anio: 'Cada año' };
const seña = (p) => { const l = [p.p === 'Alta' ? '<b class="alta">Alta</b>' : '', p.s?.length ? `${p.s.filter((x) => x.h).length} de ${p.s.length} subtareas` : '', p.r ? REP[p.r.c] : '', p.rc && p.rc >= HOY + 'T' + HORA ? `Aviso ${corto(p.rc.slice(0, 10), HOY)} ${hh(p.rc.slice(11))}` : '', p.j?.length ? (p.j.length === 1 ? '1 archivo' : p.j.length + ' archivos') : ''].filter(Boolean); return l.length ? `<small>${l.join(' · ')}</small>` : ''; };
const rp = (p, g = 'p') => fila(p.d && p.d <= HOY ? 'v' : 'c', llaveP(p, g), esc(p.t) + cuando(p), () => botP(p, llaveP(p, g)));
const ren = (p) => { const k = llaveP(p, 'deb'); return `<div class="ren"><button class="ab" data-a="abre" data-x="${esc(k)}" aria-expanded="${S.ab === k}">${esc(p.t)}${cuando(p)}</button>${S.ab === k ? botP(p, k) : ''}</div>`; };
const rh = (x, t, g) => { const k = `${g}~h~${x.id}`; return fila('c', x.id && k, `${esc(x.t)}<small>${t}</small>${x.w ? `<small>${x.local ? 'Se envía al haber internet' : 'En espera de tu PC para pasar al Excel'}</small>` : ''}`, () => `<div class="bot"><button class="b" data-a="op" data-x="reabrir">Reabrir</button></div>`); };

// los botones salen al tocar el renglón y se guardan al tocarlo otra vez
const bt = (a, x, t, c = '') => `<button class="b ${c}" data-a="${a}" data-x="${esc(x)}" ${ocupado ? 'disabled' : ''}>${t}</button>`;
const enlace = (j) => `<a href="https://drive.google.com/file/d/${encodeURIComponent(j.i)}/view" target="_blank" rel="noopener noreferrer">${esc(j.n)}</a>`;
function botP(p, k) {
  if (p.mal) return `<div class="bot">${bt('quita', p.cap, 'Quitar', 'no')}</div>`;
  if (S.modo === 'fecha') { const lu = mas(lunes(HOY), 7); return `<div class="bot"><p>¿Para cuándo?</p>${[[HOY, 'Hoy'], [mas(HOY, 1), 'Mañana'], ...(lu === mas(HOY, 1) ? [] : [[lu, 'El lunes']]), [mas(HOY, 7), 'En una semana']].map(([d, t]) => bt('fecha', d, t)).join('')}<label class="an">Otro día<input type="date" id="pf" value="${esc(p.d)}"></label>${bt('fecha', 'pf', 'Guardar', 'f')}${p.d ? bt('fecha', '', 'Sin fecha') : ''}${bt('modo', '', 'Volver')}</div>`; }
  if (S.modo === 'cancela') return `<div class="bot"><p>Este se repite. ¿Qué quieres cancelar?</p>${bt('op', 'saltar', 'Solo esta vez')}${bt('op', 'descartar', 'Ya no repetirlo', 'no')}${bt('modo', '', 'Volver')}</div>`;
  return `<div class="bot">${bt('op', 'cerrar', 'Hecho', 'f')}${bt('modo', 'fecha', 'Cambiar fecha')}${bt('edita', k, 'Editar')}${p.r ? bt('modo', 'cancela', 'Cancelar', 'no') : bt('op', 'descartar', 'Cancelar', 'no')}</div>`
    + (p.n || p.s?.length || p.j?.length ? `<div class="mas">${p.n ? `<p>${esc(p.n)}</p>` : ''}${(p.s || []).map((x, i) => `<label class="ck"><input type="checkbox" data-sub="${i}" ${x.h ? 'checked' : ''}><span>${esc(x.t)}</span></label>`).join('')}${p.j?.length ? `<p>${p.j.map(enlace).join('<br>')}</p>` : ''}</div>` : '');
}
function botC(c, k) {
  const inv = c.g && !c.o ? `<p>Tiene ${c.g === 1 ? '1 invitado' : c.g + ' invitados'}. Google le${c.g === 1 ? '' : 's'} avisa del cambio.</p>` : '';
  if (S.modo === 'borra') return `<div class="bot"><p>${c.o ? 'La organizó otra persona: se quita solo de tu calendario.' : 'Se borra de tu Google Calendar.'}</p>${inv}${c.r ? bt('borra', 'uno', 'Solo este día', 'no') + bt('borra', 'todas', 'Todas las veces', 'no') : bt('borra', 'uno', ocupado || 'Sí, borrar', 'no')}${bt('modo', '', 'Volver')}</div>`;
  if (S.modo === 'mueve') return `<div class="bot"><label class="an">Día<input type="date" id="pf" value="${esc(c.d)}"></label><label>Empieza<input type="time" id="ph" value="${esc(c.h || '')}"></label><label>Termina<input type="time" id="pt" value="${esc(c.f || '')}"></label>${c.r ? '<p>Cambia solo este día. Para cambiar todas, usa Editar.</p>' : ''}${inv}${bt('mueve', '', ocupado || 'Guardar', 'f')}${bt('modo', '', 'Volver')}</div>`;
  return `<div class="bot">${bt('citaH', c.z ? 'cita_no' : 'cita_hecha', c.z ? 'No está hecha' : 'Hecho', 'f')}${c.q && !c.o ? bt('modo', 'mueve', 'Cambiar día u hora') + bt('edita', k, 'Editar') : ''}${c.q ? bt('modo', 'borra', 'Borrar', 'no') : ''}</div>`;
}
const lista = (d, g = d) => vence(d).map((p) => rv(p, g)).concat(citasDe(d).map((c) => rc(c, '', g))).join('');
const dia = (d, vacio = 'Libre') => `<div class="dia ${d === HOY ? 'hoy' : ''}"><b>${DS[f(d).getDay()]}<span>${f(d).getDate()}</span></b><div>${lista(d) || `<div class="vac">${vacio}</div>`}</div></div>`;
function textoPastilla() {
  const h = D?.ahora ? (D.ahora.slice(0, 10) === HOY ? hh(D.ahora.slice(11)) : corto(D.ahora.slice(0, 10), HOY)) : '';
  if (trabajando) return ['va', 'Actualizando'];
  if (!red) return ['mal', h ? `Sin conexión, ${h}` : 'Sin conexión'];
  if (falla) return ['mal', 'Falta actualizar'];
  if (pcCallada()) return ['mal', 'PC sin contestar'];
  return ['', h ? `Al día, ${h}` : 'Conectar'];
}
function pastilla() { const b = document.querySelector('.pills .pill'); if (b) { const [c, t] = textoPastilla(); b.className = 'pill ' + c; b.lastElementChild.textContent = t; } }
const AMB = { '': 'Todo', t: 'Trabajo', p: 'Personal' };
const cab = (t, s) => { const [c, p] = textoPastilla(); return `<div class="top"><div><h1>${t}</h1><small>${s}</small></div><div class="pills"><button class="pill ${c}" data-a="con"><i></i><span>${p}</span></button><button class="amb" data-a="amb" aria-label="Ver: ${AMB[S.amb]}. Toca para cambiar">${AMB[S.amb]}</button></div></div>`; };
const flechas = (t, q) => `<div class="seg"><button class="b q" data-a="pasa" data-x="-1" aria-label="${q} anterior">‹</button><h2>${t}</h2><button class="b q" data-a="pasa" data-x="1" aria-label="${q} siguiente">›</button></div>`;
const sinMes = (d) => (D?.citas?.[d.slice(0, 7)] ? '' : `<div class="nota">${red ? 'Trayendo las citas de este mes…' : 'Las citas de este mes todavía no están en este aparato. Aparecen al haber internet.'}</div>`);

const asiento = (c) => {
  const k = llaveC(c, 'as'), t = `${tz(c)}${sub(c)}`;
  return `<div class="as ${c.z || (c.h && c.k !== 'n' && (c.f || c.h) < HORA) ? 'ya' : ''}"><time>${c.h ? hh(c.h) : 'día'}</time><div class="tx">${tocable(c) ? `<button class="ab" data-a="abre" data-x="${esc(k)}" aria-expanded="${S.ab === k}">${t}</button>${S.ab === k ? botC(c, k) : ''}` : t}</div></div>`;
};
const V = {
  hoy() {
    const p = pendientes(), deb = p.filter((x) => x.d && x.d <= HOY), hab = hechos().filter((x) => x.h.slice(0, 10) === HOY), cs = citasDe(HOY), nc = cs.filter((c) => c.k !== 'n').length;
    const co = (S.amb === 't' ? [] : D?.comidas || []).filter((c) => c[0] === HOY), sc = co.filter((c) => c[1] >= HORA);
    const filas = cs.map((c) => [c.h || '', asiento(c)]);
    if (sc.length) filas.push([sc[0][1], `<div class="as"><time>${hh(sc[0][1])}</time><div class="tx">${esc(sc[0][2])}<small>Comidas y suplementos: ${sc.length === 1 ? 'es lo último de hoy' : `faltan ${sc.length} de ${co.length}`}</small></div></div>`]);
    const asientos = filas.sort((a, b) => a[0].localeCompare(b[0])).map((x) => x[1]).join('');
    return cab(`${largo(HOY).split(' de ')[0]}`, `${ML[f(HOY).getMonth()].replace(/^./, (x) => x.toUpperCase())} de ${HOY.slice(0, 4)}`)
      + (pcCallada() ? `<div class="nota">Tu PC no ha contestado desde ${D.bandeja.slice(0, 10) === HOY ? 'las ' + hh(D.bandeja.slice(11)) : 'el ' + corto(D.bandeja.slice(0, 10), HOY)}. Lo que captures espera y entra al Excel cuando encienda.</div>` : '')
      + `<div class="cols"><div><div class="lb"><div class="dh"><div><h2>Debe</h2>${deb.map(ren).join('') || '<div class="vac">Nada por hoy</div>'}</div><div><h2>Haber</h2>${hab.map((x) => { const k = `hab~h~${x.id}`; return `<div class="ren"><button class="ab" data-a="abre" data-x="${esc(k)}" aria-expanded="${S.ab === k}">${esc(x.t)}<small>Hecho a las ${hh(x.h.slice(11))}</small>${x.local ? '<small>Se envía al haber internet</small>' : ''}</button>${S.ab === k ? `<div class="bot">${bt('op', 'reabrir', 'Reabrir')}</div>` : ''}</div>`; }).join('') || '<div class="vac">Lo que cierres hoy pasa aquí.</div>'}</div></div><div class="saldo"><span>Saldo del día</span><b>${deb.length}</b></div></div></div>`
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
      c = flechas(`${ML[a.getMonth()]} de ${a.getFullYear()}`, 'Mes') + sinMes(S.mes) + `<div class="cols"><div class="card"><div class="mes">${['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].map((d) => `<em>${d}</em>`).join('')}${'<em></em>'.repeat(h)}${g}</div></div><div class="card"><h2>${largo(S.sel)}</h2>${lista(S.sel, 'sel') || '<div class="vac">Libre</div>'}</div></div>`;
    }
    return cab('Agenda', 'Citas y vencimientos juntos') + `<div class="seg"><button class="b" data-a="sub" data-x="sem" aria-pressed="${S.sub === 'sem'}">Semana</button><button class="b" data-a="sub" data-x="mes" aria-pressed="${S.sub === 'mes'}">Mes</button><button class="b" data-a="aHoy">Hoy</button><input id="bu" type="search" placeholder="Buscar" aria-label="Buscar en tu agenda" value="${esc(S.busca)}"></div><div id="res"></div><div id="cal">${c}</div>`;
  },
  pen() {
    const t = pendientes(), nom = new Map(); for (const p of t.concat(S.es === 'ab' ? [] : CER || [])) if (p.a && !nom.has(N(p.a))) nom.set(N(p.a), p.a);
    if (S.area && !nom.has(S.area)) S.area = '';
    const av = S.amb === 'p' ? [] : D?.avisos || [], op = (v, x, k) => `<option value="${v}" ${S[k] === v ? 'selected' : ''}>${x}</option>`;
    return cab('Pendientes', `${t.length === 1 ? '1 abierto' : t.length + ' abiertos'}, los mismos de tu Excel y Telegram`)
      + `<div class="seg"><input id="bp" type="search" placeholder="Buscar en tus pendientes" aria-label="Buscar en tus pendientes" value="${esc(S.bp)}"></div>`
      + `<div class="seg fil"><select id="fi-area" aria-label="Área"><option value="">Todas las áreas</option>${[...nom].sort((a, b) => a[0].localeCompare(b[0])).map(([k, v]) => op(esc(k), esc(v), 'area')).join('')}</select><select id="fi-fe" aria-label="Fecha">${op('', 'Cualquier fecha', 'fe')}${op('atr', 'Atrasados', 'fe')}${op('hoy', 'Hoy', 'fe')}${op('sem', 'Próximos 7 días', 'fe')}${op('mes', 'Este mes', 'fe')}${op('sin', 'Sin fecha', 'fe')}</select><select id="fi-es" aria-label="Estado">${op('ab', 'Abiertos', 'es')}${op('ce', 'Cerrados', 'es')}${op('to', 'Todos', 'es')}</select></div>`
      + `<div id="lp">${listaPen()}</div><p><small>Toca un pendiente para ver sus botones.</small></p>`
      + (av.length ? `<details class="card"><summary>Avisos de Telegram (${av.length})</summary>${av.map((a) => `<div class="r d"><i></i><span>${esc(a.t)}<small>${esc(a.a)}</small></span></div>`).join('')}</details>` : '')
      + (() => { const he = hechos(); return he.length && S.es === 'ab' ? `<details class="card"><summary>Hechos en 7 días (${he.length})</summary>${he.map((a) => rh(a, `${corto(a.h.slice(0, 10), HOY)}, ${hh(a.h.slice(11))}`, 'he')).join('')}</details>` : ''; })();
  },
  res() {
    const p = pendientes(), he = hechos().filter((x) => x.h.slice(0, 10) > mas(HOY, -7)), at = p.filter((x) => x.d && x.d < HOY), vi = p.filter((x) => x.d >= HOY && x.d <= mas(HOY, 7));
    const ci = [1, 2, 3, 4, 5, 6, 7].flatMap((n) => citasDe(mas(HOY, n)).filter((c) => c.d === mas(HOY, n) && c.k !== 'n' && c.k !== 'd')), aj = D?.ajustes?.semana;
    const tj = (n, t, c) => `<div class="${c}"><b>${n}</b><small>${t}</small></div>`, car = (t, l, v) => `<div class="card"><h2>${t}</h2>${l || `<div class="vac">${v}</div>`}</div>`;
    const DN = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    return cab('Resumen', `Del ${corto(mas(HOY, -6), HOY)} a hoy, y lo que viene`)
      + `<div class="tar">${tj(he.length, 'Cerrados', 'c')}${tj(at.length, 'Atrasados', 'v')}${tj(vi.length, 'Por vencer', 'p')}${tj(ci.length, 'Citas', 'd')}</div>`
      + `<div class="cols"><div>${car('Atrasados', at.map((x) => rp(x, 'ra')).join(''), 'Nada atrasado.')}${car('Cerrados en 7 días', he.map((a) => rh(a, `${corto(a.h.slice(0, 10), HOY)}, ${hh(a.h.slice(11))}`, 'rh')).join(''), 'Todavía nada.')}</div><div>${car('Vencen en 7 días', vi.map((x) => rp(x, 'rv')).join(''), 'Nada por vencer.')}${car('Citas de los próximos 7 días', ci.map((c) => rc({ ...c, h: '' }, `${corto(c.d, HOY)}${c.h ? ', ' + hh(c.h) : ''}`, 'rc')).join(''), 'Sin citas.')}</div></div>`
      + (D?.avisa && aj ? `<div class="card"><h2>Resumen por Telegram</h2><label class="ck"><input type="checkbox" id="rs-on" ${aj.on ? 'checked' : ''}><span>Mandármelo cada semana</span></label><div class="two"><label>Día<select id="rs-dia">${DN.map((x, i) => `<option value="${i}" ${i === aj.dia ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label>Hora<select id="rs-hora">${Array.from({ length: 24 }, (_, i) => `<option value="${i}" ${i === aj.hora ? 'selected' : ''}>${i}:00</option>`).join('')}</select></label></div></div>` : '');
  },
};
const FE = { atr: (d) => d && d < HOY, hoy: (d) => d === HOY, sem: (d) => d >= HOY && d <= mas(HOY, 7), mes: (d) => d.slice(0, 7) === HOY.slice(0, 7), sin: (d) => !d };
function listaPen() {
  const q = N(S.bp).split(/\s+/).filter(Boolean), pasa = (p) => (!S.area || N(p.a) === S.area) && (!S.fe || FE[S.fe](p.d || '')) && q.every((w) => N(`${p.t} ${p.n || ''} ${p.a || ''} ${(p.s || []).map((x) => x.t).join(' ')} ${(p.j || []).map((x) => x.n).join(' ')}`).includes(w));
  const l = S.es === 'ce' ? [] : pendientes().filter(pasa), gr = [['Atrasados', (p) => p.d && p.d < HOY], ['Hoy', (p) => p.d === HOY], ['Próximos', (p) => p.d > HOY], ['Sin fecha', (p) => !p.d]];
  const ab = gr.map(([n, x]) => { const g = l.filter(x); return g.length ? `<h2>${n}</h2>${g.map((p) => rp(p)).join('')}` : ''; }).join('');
  let ce = '';
  if (S.es !== 'ab') {
    if (!CER) ce = `<div class="vac">${red ? 'Trayendo los cerrados…' : 'Los cerrados se ven al haber internet.'}</div>`;
    else { const vivos = new Set(pendientes().map((p) => p.id)), c = CER.filter((p) => !vivos.has(p.id) && deAmb(p, ambP(p)) && pasa(p)); ce = c.length ? `<h2>Cerrados (${c.length})</h2>${c.slice(0, 150).map((x) => rh(x, `${x.c ? 'Cancelado' : 'Hecho'} ${/^(hoy|ayer)$/.test(corto(x.h.slice(0, 10), HOY)) ? '' : 'el '}${corto(x.h.slice(0, 10), HOY)}`, 'ce')).join('')}${c.length > 150 ? '<p><small>Hay más. Escribe una palabra para encontrarlos.</small></p>' : ''}` : ''; }
  }
  return `<div class="card">${ab + ce || `<div class="vac">${!D ? 'Todavía no llega tu lista.' : q.length || S.area || S.fe ? 'Nada con ese filtro.' : 'Nada abierto aquí.'}</div>`}</div>`;
}
async function traeCerrados() { const r = await pide('cerrados'); if (r.ok) CER = r.cerrados; else error(r); if (S.v === 'pen') pinta(); }

const enInicio = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const esIphone = () => /iPhone|iPad/.test(navigator.userAgent);
function conecta() {
  const n = lee('nombre', esIphone() ? 'iPhone' : '');
  const forma = `<form id="fe"><label>¿Qué aparato es?<select id="en">${n ? '' : '<option value="">Elige uno</option>'}${['iPhone', 'i7', 'Ryzen'].map((x) => `<option ${x === n ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label>Pega aquí el texto que empieza con DIARIO<textarea id="ep" spellcheck="false" autocapitalize="off" autocorrect="off"></textarea></label><p id="em" class="mal" role="alert" hidden></p><button class="b f" id="eb">Conectar</button></form>`;
  const safari = esIphone() && !enInicio();      // en Safari primero va el ícono; conectar aquí queda guardado abajo
  return `<div class="uno"><img src="icons/alas-192.png" alt=""><h1>Diario</h1>${aviso ? `<p class="mal">${esc(aviso)}</p>` : ''}`
    + (safari ? `<div class="nota"><b>Primero agrégala a tu inicio.</b><ol><li>Toca el botón Compartir de Safari.</li><li>Toca Agregar a inicio y luego Agregar.</li><li>Cierra Safari y abre Diario desde su ícono. Ahí la conectas.</li></ol></div><p><small>Lo que conectes en Safari no pasa al ícono.</small></p><details><summary>Conectarla solo en Safari</summary>${forma}</details>`
      : `<p>Este aparato todavía no está conectado con tu agenda.</p>${forma}`) + '</div>';
}
let ultAb = '';
function pinta(arriba) {
  const a = ahora(); if (a.dia !== HOY) { if (S.sel === HOY) S.sel = a.dia; if (S.sem === lunes(HOY)) S.sem = lunes(a.dia); if (S.mes === HOY.slice(0, 7) + '-01') S.mes = a.dia.slice(0, 7) + '-01'; } HOY = a.dia; HORA = a.hora;
  const con = !!lee('llave'); document.body.classList.toggle('sola', !con); $('n').hidden = !con;
  if (!con) { if (!$('fe') || aviso) { const v = $('ep')?.value || ''; $('m').innerHTML = conecta(); $('ep').value = v; aviso = ''; } return; }
  $('n').innerHTML = Object.keys(K).map((k) => `<button ${k === 'mas' ? 'class="mas" data-a="nueva"' : `data-a="ir" data-x="${k}"`} ${k === S.v ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${G[k]}</svg>${K[k]}</button>`).join('');
  const ab = [...document.querySelectorAll('details')].map((d) => d.open), foco = document.activeElement?.closest?.('#m') ? document.activeElement.id : '', y = scrollY, esc0 = Object.fromEntries(['pf', 'ph', 'pt'].map((i) => [i, $(i)?.value]));
  $('m').innerHTML = V[S.v]();
  if (!arriba) document.querySelectorAll('#m details').forEach((d, i) => { d.open = !!ab[i]; });
  if (S.ab && S.ab === ultAb) for (const [i, v] of Object.entries(esc0)) if (v !== undefined && $(i)) $(i).value = v;      // lo que ibas escribiendo no se pierde al actualizar
  ultAb = S.ab;
  if ($('bu')) busca();
  if (foco && $(foco) && !arriba) { const b = $(foco); b.focus({ preventScroll: true }); if (b.type === 'search') b.setSelectionRange(b.value.length, b.value.length); }
  scrollTo(0, arriba ? 0 : y);
  if ($('con').open) ajustes();
  try { const n = todos().filter((p) => p.d && p.d <= HOY).length; (n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.())?.catch(() => {}); } catch { /* este aparato no pone números en el ícono */ }
}
function busca() {
  const q = N(S.busca.trim()), si = q.length > 1; $('cal').hidden = si; if (!si) { $('res').innerHTML = ''; return; }
  const v = new Map(), z = new Map(cola().filter((c) => c.tipo === 'op' && c.i).map((c) => [c.i, (c.op === 'cita_hecha') !== !!c.quitar])); for (const m of Object.values(D?.citas || {})) for (let c of m) if (deAmb(c, c.b) && N(c.t + ' ' + (c.l || '')).includes(q)) { if (z.has(c.i)) c = { ...c, z: z.get(c.i) }; v.set(c.i + c.d, c); }
  const l = [...v.values()].concat(pendientes().filter((p) => N(p.t).includes(q)).map((p) => ({ p, d: p.d || '', k: 'v' }))).sort((a, b) => a.d.localeCompare(b.d)), i = l.findIndex((x) => x.d >= HOY), o = i < 0 ? l : l.slice(i).concat(l.slice(0, i).reverse());
  $('res').innerHTML = `<div class="card">${o.slice(0, 60).map((c) => (c.k === 'v' ? rp(c.p, 'b') : rc({ ...c, h: '' }, `${largo(c.d)} de ${c.d.slice(0, 4)}${c.h ? ', ' + hh(c.h) : ''}`, 'b'))).join('') || '<div class="vac">No encontré nada con esas palabras en los meses guardados.</div>'}</div>`;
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
  $('tc').textContent = cita ? 'Nueva cita' : nota ? 'Nueva nota' : 'Nuevo pendiente'; for (const i of ['lh', 'lf', 'll', 'lb']) $(i).hidden = !cita; for (const i of ['lp1', 'lr', 'ln']) $(i).hidden = tipo !== 'pen'; $('lw').hidden = tipo !== 'pen' || !D?.avisa; $('mo').hidden = nota; $('la').hidden = tipo !== 'pen'; $('q').placeholder = nota ? 'Se fue la luz dos horas' : cita ? 'Junta en Dirección el jueves a las 10' : 'Llamar al proveedor el martes';
  $('t-cita').setAttribute('aria-pressed', String(cita)); $('t-pen').setAttribute('aria-pressed', String(tipo === 'pen')); $('t-nota').setAttribute('aria-pressed', String(nota)); $('gu').disabled = !N(r.t).replace(/[^a-z0-9$]/g, '') || (tipo !== 'pen' && !d);
  $('lee').innerHTML = r.t ? `<b>${esc(r.t)}</b>${d ? `${largo(d)}${d.slice(0, 4) === HOY.slice(0, 4) ? '' : ' de ' + d.slice(0, 4)}` : tipo !== 'pen' ? 'Falta el día' : 'Sin fecha'}${cita ? (h ? ', ' + hh(h) : ', todo el día') : ''}${d && d < HOY && !nota ? ' <b class="mal">Ese día ya pasó</b>' : ''}` : '<small>Aquí verás lo que entendió, antes de guardar.</small>';
}
function guarda() {
  const r = armado(), dia = $('fd').value; if ($('gu').disabled) return;
  const c = { id: nuevoId(), tipo, titulo: r.t.slice(0, tipo === 'nota' ? 600 : 200), estado: 'local', creado: Date.now() };
  if (tipo === 'cita') Object.assign(c, { dia, hora: $('fh').value, fin: $('fh').value ? $('ff').value : '', lugar: $('fl').value.trim(), amb: $('fb').value }); else if (tipo === 'nota') Object.assign(c, { dia, hora: dia === HOY ? ahora().hora : '' }); else {
    const x = {}; if ($('fp').value) x.prioridad = $('fp').value; if ($('fn').value.trim()) x.nota = $('fn').value.trim(); if ($('fr').value) x.rep = { c: $('fr').value }; if (D?.avisa && $('fw').value) x.rec = $('fw').value;
    if (x.rep && !dia) { avisa('Para que se repita, ponle una fecha.', false); return; }
    Object.assign(c, { limite: dia, area: $('fa').value, extra: x });
  }
  if (!encola(c)) { avisa('Este aparato no tiene espacio para guardarlo. No se perdió lo escrito.', false); return; }
  $('cap').close(); for (const i of ['q', 'ff', 'fl', 'fb', 'fp', 'fn', 'fr', 'fw']) $(i).value = ''; $('mo').open = false; ultima = c;
  if (tipo !== 'pen') { S.sel = dia; S.mes = dia.slice(0, 7) + '-01'; S.sem = lunes(dia); }
  pinta();
  avisa((tipo === 'cita' ? `Cita guardada para ${corto(dia, HOY)}.` : tipo === 'nota' ? 'Nota guardada.' : 'Pendiente guardado.') + (red && navigator.onLine !== false ? '' : ' Se envía al haber internet.'), true);
  sincroniza();
}

// ---------------------------------------------------------------- conexión y aparatos
function ajustes() {
  const abre = !!document.querySelector('.cals')?.open, esc1 = $('nn')?.value;
  const l = lee('llave'), q = cola().filter((c) => !c.quitar), esp = q.filter((c) => c.estado !== 'enviado').length, et = (D?.pendientes || []).filter((p) => p.e).length;
  const ln = (k, t, s) => `<div class="r ${k}"><i></i><span>${t}<small>${s}</small></span></div>`;
  const cu = D?.ahora ? `${corto(D.ahora.slice(0, 10), HOY)}, ${hh(D.ahora.slice(11))}` : 'todavía nada';
  $('cx').innerHTML = `<h2>Conexión</h2><div>${ln(red && !falla ? 'c' : 'v', 'Tu calendario y tus pendientes', (red && !falla ? 'Al día: ' : !red ? 'Sin conexión. Copia de: ' : 'No contestó bien. Copia de: ') + cu)}`
    + ln(pcCallada() ? 'v' : 'c', 'Tu PC, que escribe en el Excel', D?.bandeja ? `Contestó: ${corto(D.bandeja.slice(0, 10), HOY)}, ${hh(D.bandeja.slice(11))}` : 'Sin datos')
    + ln(esp ? 'd' : 'c', 'Capturas', `${esp ? `${esp} por enviar desde este aparato` : 'Todo enviado'}${et ? `, ${et} en espera de tu PC` : ''}`)
    + (D?.sinLeer?.length ? ln('v', 'Calendarios que no contestaron', esc(D.sinLeer.join(', '))) : '') + `</div><div class="acc"><button class="b f" data-a="act">Actualizar</button><button class="b" data-a="cierra">Cerrar</button></div>`
    + `<h2>Aparatos</h2><div>${aparatos ? aparatos.map((a) => `<div class="r c"><i></i><span>${esc(a.nombre)}${a.yo ? ' (este)' : ''}<small>Conectado ${/^(hoy|ayer)$/.test(corto(a.desde, HOY)) ? corto(a.desde, HOY) : 'el ' + corto(a.desde, HOY)}${a.visto ? `, usado ${corto(a.visto.slice(0, 10), HOY)}` : ''}${a.principal ? '. Principal' : ''}</small></span>${l?.principal || a.yo ? `<span class="ap"><button class="b ch" data-a="nom" data-x="${esc(a.id)}">Nombre</button>${l?.principal && !a.yo ? `<button class="b ch no" data-a="saca" data-x="${esc(a.id)}">Quitar</button>` : ''}</span>` : ''}</div>${nomb === a.id ? `<div class="bot"><label class="an">¿Cómo se llama este aparato?<input id="nn" maxlength="30" value="${esc(a.nombre)}"></label>${['iPhone', 'i7', 'Ryzen'].map((x) => `<button class="b" data-a="pnom" data-x="${x}">${x}</button>`).join('')}<button class="b f" data-a="pnom" data-x="">Guardar</button></div>` : ''}`).join('') : `<div class="vac">${red ? 'Preguntando…' : 'Se ven al haber internet.'}</div>`}</div>`
    + (nuevoTexto ? `<label>Pégalo en el otro aparato. Sirve una vez, durante 15 minutos<textarea id="nt" readonly>${esc(nuevoTexto)}</textarea></label><div class="acc"><button class="b f" data-a="copia">Copiar</button></div>` : l?.principal ? '<div class="acc"><button class="b" data-a="agrega">Agregar otro aparato</button></div>' : '<small>Para agregar o quitar aparatos, usa el principal.</small>')
    + (D?.cals?.length ? `<details class="cals"><summary>Trabajo o personal</summary><small>Di de qué es cada calendario. Lo que no tenga marca sale en los dos. Los pendientes personales son los del área Personal.</small>${D.cals.map((c) => `<label>${esc(c.n)}<select data-cal="${esc(c.q)}">${[['', 'Sin marca'], ['t', 'Trabajo'], ['p', 'Personal']].map(([v, t]) => `<option value="${v}" ${v === c.b ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`).join('')}</details>` : '')
    + `<div class="acc"><button class="b no" data-a="olvida">Desconectar este aparato</button></div><small>Diario ${VERSION}</small>`;
  const dc = document.querySelector('.cals'); if (dc) dc.open = abre;
  if (esc1 !== undefined && $('nn')) { $('nn').value = esc1; }
}
async function pideAparatos(acc, d) { const r = await pide(acc, d); if (r.ok) { if (r.aparatos) aparatos = r.aparatos; if (r.texto) nuevoTexto = r.texto; } else error(r); if ($('con').open) ajustes(); if (!lee('llave')) pinta(); return r; }
let seguro = '';
const confirma = (b, k, t) => { if (seguro === k) { seguro = ''; return true; } seguro = k; b.textContent = t; setTimeout(() => { seguro = ''; }, 5000); return false; };   // sin ventanas del sistema: pide un segundo toque

// ---------------------------------------------------------------- cambiar lo que ya existe
const todasCitas = () => Object.values(D?.citas || {}).flat();
const cual = (k) => { const [, t, a, b] = k.split('~'); return t === 'p' ? todos().find((p) => p.id === a) : t === 'h' ? hechos().concat(CER || []).find((p) => p.id === a) : todasCitas().find((c) => c.i === b && c.d === a); };
const DICHO = { cerrar: 'Hecho.', descartar: 'Cancelado.', saltar: 'Listo, esta vez no.', reabrir: 'Abierto otra vez.', editar: 'Guardado.', cita_hecha: 'Hecho.', cita_no: 'Quedó sin hacer.' };
function opera(op, p, campos, dicho) {
  const c = { id: nuevoId(), tipo: 'op', op, k: p.id, p: { ...p }, estado: 'local', creado: Date.now(), h: `${HOY}T${ahora().hora}` };
  if (campos) { c.campos = campos; c.antes = Object.fromEntries(Object.keys(campos).map((q) => [CORTO[q], p[CORTO[q]]])); }
  if (op.startsWith('cita')) { delete c.k; c.i = p.i; c.dia = p.d; }
  if (!encola(c)) { avisa('Este aparato no tiene espacio para guardarlo. No cambié nada.', false); return; }
  ultima = op === 'cita_no' ? null : c; S.ab = S.modo = ''; if (CER && !op.startsWith('cita') && op !== 'editar') CER = op === 'reabrir' ? CER.filter((x) => x.id !== p.id) : [{ id: p.id, t: p.t, a: p.a, n: p.n, d: p.d, h: c.h, c: op === 'cerrar' ? undefined : 1 }, ...CER];
  pinta(); avisa((dicho || DICHO[op]) + (red && navigator.onLine !== false ? '' : ' Se envía al haber internet.'), op !== 'cita_no'); sincroniza();
}
const NOCITA = { red: 'No hubo respuesta. Revisa si se cambió antes de intentarlo otra vez.', cambio: 'Esa cita cambió en otro lado. Ya traje la versión nueva: revísala y vuelve a intentarlo.', noesta: 'Esa cita ya no está en tu calendario.', ajena: 'Tu calendario no deja cambiar esa cita.', muchos: 'Ya tienes 60 avisos de citas. Quita alguno.' };
/** Las citas se cambian directo en tu Google Calendar, así que necesitan internet. */
async function cambiaCita(c, d) {
  if (navigator.onLine === false) { avisa('Para cambiar una cita hace falta internet. No cambié nada.', false); return null; }
  ocupado = 'Guardando…'; pinta(); const r = await pide('cita', { q: c.q, i: c.i, m: c.m, ...d }); ocupado = '';
  if (r.ok) { S.ab = S.modo = ''; for (const k of Object.keys(D.citas)) { if (k < mesMas(HOY, -1).slice(0, 7) || k > mesMas(HOY, 2).slice(0, 7)) delete D.citas[k]; } }
  else { if (r.motivo !== 'red') S.modo = ''; error(r.motivo === 'red' || r.motivo === 'clave' ? r : { motivo: '' }); avisa(NOCITA[r.motivo] || 'No se pudo cambiar. La cita quedó como estaba.', false); }
  pinta(); sincroniza().then(() => { if (S.v === 'age') cubre(); }); return r;
}
function quitaLocal(x) { for (const k of Object.keys(D.citas)) D.citas[k] = D.citas[k].filter((c) => !x(c)); pon('datos', D); }
const antesDe = (c) => ({ t: c.t, l: c.l || '', dia: c.d, h: c.h || '', f: c.f || '' });
async function editaCita(c, d) {
  const r = await cambiaCita(c, { op: 'editar', ...d }); if (!r?.ok) return false;
  const v = Object.fromEntries(Object.entries(antesDe(c)).filter(([k]) => k in d)); if ('b' in d) v.b = c.b || '';
  ultima = () => cambiaCita({ ...c, m: r.m }, { op: 'editar', ...v, ...(d.todas ? { todas: true } : {}) }).then((x) => x?.ok && avisa('Quedó como estaba.', false));
  avisa('Cita cambiada en tu calendario.', true); return true;
}

// ---- ventana para editar
const opc = (l, v) => l.map(([x, t]) => `<option value="${esc(x)}" ${x === v ? 'selected' : ''}>${esc(t)}</option>`).join('');
const AREAS = ['General', 'Recursos financieros', 'Recursos materiales', 'Recursos humanos', 'Dirección', 'Personal'];
function pintaEd() {
  const { x: p, cita, s } = E;
  if (cita) {
    const min = D?.recCitas?.[p.i], t = [['', 'Sin aviso'], ['0', p.h ? 'A la hora' : 'Ese día a las 9:00'], ['10', '10 minutos antes'], ['30', '30 minutos antes'], ['60', '1 hora antes'], ['1440', '1 día antes']];
    $('edx').innerHTML = `<h2>Editar cita</h2><label>Título<input id="e-t" maxlength="200" value="${esc(p.t)}"></label><div class="two">${p.r ? '' : `<label>Día<input type="date" id="e-d" value="${esc(p.d)}"></label>`}<label>Empieza<input type="time" id="e-h" value="${esc(p.h || '')}"></label><label>Termina<input type="time" id="e-f" value="${esc(p.f || '')}"></label></div><label>Lugar<input id="e-l" maxlength="200" value="${esc(p.l || '')}"></label><div class="two"><label>Es de<select id="e-b">${opc([['', 'Sin marca'], ['t', 'Trabajo'], ['p', 'Personal']], p.b || '')}</select></label>${D?.avisa ? `<label>Aviso por Telegram<select id="e-w">${opc(t, min === undefined ? '' : String(min))}</select></label>` : ''}</div>${p.r ? `<label>Esta cita se repite. Cambiar<select id="e-r">${opc([['', 'Solo este día'], ['1', 'Todas las veces']], '')}</select></label>` : ''}${p.g ? `<small>Tiene ${p.g === 1 ? '1 invitado' : p.g + ' invitados'}. Google le${p.g === 1 ? '' : 's'} avisa del cambio.</small>` : ''}<div class="acc"><button class="b f" id="e-g">Guardar</button><button type="button" class="b" data-a="cierra">Cerrar</button></div>`;
    return;
  }
  const ar = AREAS.includes(p.a) || !p.a ? AREAS : [p.a, ...AREAS];
  $('edx').innerHTML = `<h2>Editar pendiente</h2><label>Pendiente<input id="e-t" maxlength="200" value="${esc(p.t)}"></label><div class="two"><label>Fecha límite<input type="date" id="e-d" value="${esc(p.d || '')}"></label><label>Prioridad<select id="e-p">${opc([...(p.p ? [] : [['', 'Sin prioridad']]), ['Alta', 'Alta'], ['Media', 'Media'], ['Baja', 'Baja']], p.p || '')}</select></label><label>Área<select id="e-a">${opc(ar.map((a) => [a, a]), p.a || 'General')}</select></label><label>Se repite<select id="e-r">${opc([['', 'No'], ...Object.entries(REP)], p.r?.c || '')}</select></label></div>${D?.avisa ? `<label>Aviso por Telegram<input type="datetime-local" id="e-w" value="${esc(p.rc || '')}"></label>` : ''}<label>Notas<textarea id="e-n" maxlength="500">${esc(p.n || '')}</textarea></label>`
    + `<fieldset><legend>Subtareas</legend>${s.map((y, i) => `<div class="su"><input type="checkbox" data-es="${i}" ${y.h ? 'checked' : ''} aria-label="Hecha"><input data-et="${i}" maxlength="120" value="${esc(y.t)}" aria-label="Subtarea"><button type="button" class="b q no" data-a="subQ" data-x="${i}" aria-label="Quitar">×</button></div>`).join('')}<button type="button" class="b" data-a="subM">Agregar subtarea</button></fieldset>`
    + `<fieldset><legend>Archivos</legend>${(p.j || []).map((j) => `<div class="su ar"><span>${enlace(j)}</span><button type="button" class="b ch no" data-a="arQ" data-x="${esc(j.i)}">Quitar</button></div>`).join('')}<label class="b sube">${E.sube || 'Agregar foto o archivo'}<input type="file" id="e-arch" ${E.sube ? 'disabled' : ''}></label><small>Se guardan en tu Drive, solo para ti. Hasta 12 MB cada uno.</small></fieldset><div class="acc"><button class="b f" id="e-g">Guardar</button><button type="button" class="b" data-a="cierra">Cerrar</button></div>`;
}
function leeSubs() { document.querySelectorAll('[data-et]').forEach((i) => { E.s[i.dataset.et].t = i.value; }); document.querySelectorAll('[data-es]').forEach((i) => { E.s[i.dataset.es].h = i.checked ? 1 : 0; }); }
function repinta(fn) {                                        // cambia una parte de la ventana sin perder lo escrito en las demás
  leeSubs(); const v = ['e-t', 'e-d', 'e-p', 'e-a', 'e-r', 'e-w', 'e-n'].map((i) => [i, $(i)?.value]); fn(); pintaEd(); for (const [i, x] of v) if ($(i) && x !== undefined) $(i).value = x;
}
async function guardaEd() {
  const p = E.x, v = (i) => ($(i) ? $(i).value.trim() : undefined);
  if (!N(v('e-t')).replace(/[^a-z0-9$]/g, '')) { avisa('Falta el título.', false); return; }
  if (E.cita) {
    const d = {}, h = v('e-h'), fi = h ? v('e-f') : '', mismo = h !== (p.h || '') && fi === (p.f || ''), w = v('e-w'), w0 = D?.recCitas?.[p.i]; if (v('e-t') !== p.t) d.t = v('e-t'); if (v('e-l') !== (p.l || '')) d.l = v('e-l'); if (v('e-b') !== (p.b || '')) d.b = v('e-b');
    const dia = $('e-d') ? v('e-d') : p.d; if (!dia) { avisa('Falta el día.', false); return; } if (!mismo && fi && fi <= h) { avisa('La hora en que termina va después de la que empieza.', false); return; }
    if (dia !== p.d || h !== (p.h || '') || fi !== (p.f || '')) Object.assign(d, { dia, h, f: mismo ? '' : fi });
    $('ed').close(); let q = true; const hay = Object.keys(d).length; if (v('e-r') && hay) d.todas = true;
    if (hay) q = await editaCita(p, d);
    if (q && w !== undefined && w !== (w0 === undefined ? '' : String(w0))) { const r = await cambiaCita(p, { op: 'avisar', min: w === '' ? null : +w }); if (r?.ok && !hay) avisa(w === '' ? 'Aviso quitado.' : 'Te aviso por Telegram.', false); }
    return;
  }
  leeSubs(); const c = {}, su = E.s.map((x) => ({ t: x.t.trim(), h: x.h ? 1 : 0 })).filter((x) => x.t), r = v('e-r');
  if (v('e-t') !== p.t) c.titulo = v('e-t'); if (v('e-d') !== (p.d || '')) c.limite = v('e-d'); if (v('e-p') !== (p.p || '')) c.prioridad = v('e-p'); if (v('e-a') !== (p.a || 'General')) c.area = v('e-a'); if (v('e-n') !== (p.n || '').replace(/\r\n?/g, '\n').trim()) c.nota = v('e-n');
  if (JSON.stringify(su) !== JSON.stringify((p.s || []).map((x) => ({ t: x.t, h: x.h ? 1 : 0 })))) c.subs = su; if (r !== (p.r?.c || '')) c.rep = r ? { c: r } : null; if (v('e-w') !== undefined && v('e-w') !== (p.rc || '')) c.rec = v('e-w');
  if (r && !v('e-d')) { avisa('Para que se repita, ponle una fecha.', false); return; }
  $('ed').close(); if (Object.keys(c).length) opera('editar', p, c); else { S.ab = ''; pinta(); }
}
async function subeArchivo(a) {
  if (!a) return; if (a.size > 12 * 1048576) { avisa('Ese archivo pasa de 12 MB. Súbelo a tu Drive y pega la liga en Notas.', false); return; }
  if (navigator.onLine === false) { avisa('Para agregar un archivo hace falta internet.', false); return; }
  const de = E; repinta(() => { E.sube = 'Subiendo…'; });
  const b64 = await new Promise((si) => { const l = new FileReader(); l.onload = () => si(String(l.result).split(',')[1] || ''); l.onerror = () => si(''); l.readAsDataURL(a); });
  const r = b64 ? await pide('adjunta', { id: nuevoId(), k: de.x.id, nombre: a.name, mime: a.type, b64 }, lee('llave'), 180000) : { ok: false };
  if (r.ok && r.archivo) de.x = { ...de.x, j: [...(de.x.j || []), r.archivo] };
  if (E === de && $('ed').open) repinta(() => { E.sube = ''; }); avisa(r.ok ? 'Archivo guardado en tu Drive.' : r.motivo === 'datos' ? 'Espera a que el pendiente termine de guardarse y vuelve a intentarlo.' : 'No se pudo subir. Intenta otra vez.', false); if (r.ok) sincroniza();
}

const A = {
  abre(x) { S.ab = S.ab === x ? '' : x; S.modo = ''; pinta(); }, modo(x) { S.modo = x; pinta(); },
  op(x) { const p = cual(S.ab); if (p) opera(x, p); },
  fecha(x) { const p = cual(S.ab), d = x === 'pf' ? $('pf').value : x; if (!p) return; if (p.r && !d) { avisa('Este se repite y necesita una fecha.', false); return; } if (d !== (p.d || '')) opera('editar', p, { limite: d }, d ? `Quedó para ${/^(hoy|mañana|ayer)$/.test(corto(d, HOY)) ? '' : 'el '}${corto(d, HOY)}.` : 'Quedó sin fecha.'); else { S.modo = ''; pinta(); } },
  citaH(x) { const c = cual(S.ab); if (c) opera(x, c); },
  async borra(x) {
    const c = cual(S.ab); if (!c) return; const r = await cambiaCita(c, { op: 'borrar', todas: x === 'todas' }); if (!r?.ok) return;
    quitaLocal((y) => y.i === c.i || (x === 'todas' && r.i && y.i.startsWith(r.i + '_'))); pinta();
    ultima = () => cambiaCita({ ...c, i: r.i || c.i, m: undefined }, { op: 'volver' }).then((y) => y?.ok && avisa('La cita volvió a tu calendario.', false)); avisa(c.o ? 'Quitada de tu calendario.' : 'Cita borrada.', !c.o);
  },
  mueve() { const c = cual(S.ab), dia = $('pf').value, h = $('ph').value, fi = h ? $('pt').value : ''; if (!c) return; const mismo = h !== (c.h || '') && fi === (c.f || '');       // solo movió el inicio: dura lo mismo
    if (!dia) { avisa('Falta el día.', false); return; } if (!mismo && fi && fi <= h) { avisa('La hora en que termina va después de la que empieza.', false); return; } if (dia === c.d && h === (c.h || '') && fi === (c.f || '')) { S.modo = ''; pinta(); return; } editaCita(c, { dia, h, f: mismo ? '' : fi }); },
  edita(x) { const p = cual(x); if (!p) return; E = { x: p, cita: x.split('~')[1] === 'c', s: (p.s || []).map((y) => ({ ...y })), sube: '' }; pintaEd(); $('ed').showModal(); },
  subM() { repinta(() => { if (E.s.length < 30) E.s.push({ t: '', h: 0 }); }); const l = document.querySelectorAll('[data-et]'); l[l.length - 1]?.focus(); }, subQ(x) { repinta(() => { E.s.splice(+x, 1); }); },
  async arQ(x, b) { if (!confirma(b, x, '¿Seguro?')) return; const de = E, r = await pide('desadjunta', { id: nuevoId(), k: de.x.id, archivo: x }); if (r.ok) { de.x = { ...de.x, j: de.x.j.filter((j) => j.i !== x) }; if (E === de) repinta(() => {}); sincroniza(); } avisa(r.ok ? 'Quitado. Queda 30 días en la papelera de tu Drive.' : 'No se pudo quitar. Intenta otra vez.', false); },
  amb() { S.amb = { '': 't', t: 'p', p: '' }[S.amb]; pon('amb', S.amb); S.ab = ''; pinta(); },
  ir(x) { S.v = x; S.ab = S.modo = ''; S.busca = ''; pinta(true); sincroniza(); if (x === 'age') cubre(); },
  nueva() { tipo = S.v === 'age' ? 'cita' : 'pen'; $('fa').value = S.amb === 'p' ? 'Personal' : 'General'; $('fb').value = S.amb; $('cap').showModal(); lees(); $('q').focus(); },
  tipo(x) { $('q').value = $('q').value.replace(/^\s*(nuevo|nueva|pendiente|cita|nota)\s*:\s*/i, ''); tipo = x; lees(); }, cierra(_, b) { b.closest('dialog').close(); },
  sub(x) { S.sub = x; pinta(); cubre(); }, aHoy() { S.sel = HOY; S.sem = lunes(HOY); S.mes = HOY.slice(0, 7) + '-01'; S.busca = ''; pinta(); },
  sel(x) { S.sel = x; pinta(); document.querySelector(`[data-x="${x}"]`)?.focus({ preventScroll: true }); },
  pasa(x) { if (S.sub === 'sem') S.sem = mas(S.sem, 7 * x); else { S.mes = mesMas(S.mes, +x); S.sel = S.mes.slice(0, 7) === HOY.slice(0, 7) ? HOY : S.mes; } pinta(); cubre(); },
  des() { if (typeof ultima === 'function') { const fn = ultima; ultima = null; $('av').hidden = true; fn(); return; } if (ultima) { CER = null; deshaz(ultima); if (S.es !== 'ab') traeCerrados(); ultima = null; $('av').hidden = true; pinta(); sincroniza(); } },
  quita(x) { S.ab = ''; deshaz({ id: x, tipo: 'pen' }); pinta(); sincroniza(); },
  con() { nuevoTexto = ''; nomb = ''; ajustes(); $('con').showModal(); pideAparatos('aparatos'); }, act() { sincroniza(); ajustes(); },
  agrega() { pideAparatos('agregar').then((r) => { if (!r.ok) avisa('No se pudo. Revisa tu conexión e intenta otra vez.', false); }); },
  async copia(_, b) { try { await navigator.clipboard.writeText(nuevoTexto); b.textContent = 'Copiado'; } catch { $('nt').focus(); $('nt').select(); } },
  nom(x) { nomb = nomb === x ? '' : x; ajustes(); $('nn')?.focus(); },
  async pnom(x) {
    const n = (x || $('nn').value).trim(), id = nomb; if (!n) return; const r = await pideAparatos('renombra', { id, nombre: n });
    if (!r.ok) { avisa('No se pudo cambiar el nombre. Intenta otra vez.', false); return; }
    const l = lee('llave'); if (l?.id === id) { pon('nombre', n); pon('llave', { ...l, nombre: n }); } nomb = ''; ajustes(); avisa('Nombre cambiado. Sigue conectado igual.', false);
  },
  saca(x, b) { if (confirma(b, x, '¿Seguro?')) pideAparatos('quitar', { id: x }); },
  async olvida(_, b) {
    if (!confirma(b, 'yo', cola().some((c) => c.estado !== 'enviado') ? 'Hay capturas sin enviar. ¿Desconectar?' : '¿Seguro? Toca otra vez')) return;
    const l = lee('llave'); pide('quitar', { id: l.id }, l); olvida(); pon('cola'); D = null; aparatos = null; aviso = 'Este aparato quedó desconectado y se borró su copia.'; $('con').close(); pinta();
  },
};
function cubre() { if (S.sub === 'mes') traeMes(S.mes); else for (const m of new Set([S.sem, mas(S.sem, 6)].map((d) => d.slice(0, 7) + '-01'))) traeMes(m); }
const MOTIVO = { texto: 'Ese texto no está completo. Copia el renglón entero, desde DIARIO.', vencido: 'Ese texto ya venció o ya se usó. Saca uno nuevo.', codigo: 'Ese texto ya no sirve. Saca uno nuevo.', muchos: 'Ya hay 10 aparatos conectados. Quita uno primero.', espacio: 'Este aparato no dejó guardar la conexión. Revisa que no estés en navegación privada.', red: 'No hubo respuesta. Revisa tu internet e intenta otra vez.' };

document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-a]'); if (b) A[b.dataset.a](b.dataset.x, b); else if (ev.target.id === 'con' || ev.target.id === 'ed') $(ev.target.id).close();
});
document.addEventListener('input', (ev) => { const i = ev.target.id; if (i === 'bu') { S.busca = ev.target.value; busca(); } else if (i === 'bp') { S.bp = ev.target.value; $('lp').innerHTML = listaPen(); } else if (i === 'q') lees(); else if (i === 'fd' || i === 'fh') ve(); });
document.addEventListener('change', async (ev) => {
  const e = ev.target, m = /^fi-(area|fe|es)$/.exec(e.id);
  if (m) { S[m[1]] = e.value; S.ab = ''; if (S.es !== 'ab' && !CER) traeCerrados(); pinta(); }
  else if (e.id === 'e-arch') { subeArchivo(e.files[0]); e.value = ''; }
  else if (e.dataset.sub !== undefined) { const p = cual(S.ab), k = S.ab; if (p) { opera('editar', p, { subs: p.s.map((x, i) => ({ t: x.t, h: (i === +e.dataset.sub ? e.checked : x.h) ? 1 : 0 })) }); S.ab = k; pinta(); } }
  else if (e.dataset.cal || /^rs-/.test(e.id)) {
    const r = await pide('ajusta', e.dataset.cal ? { cals: { [e.dataset.cal]: e.value } } : { semana: { on: $('rs-on').checked, dia: +$('rs-dia').value, hora: +$('rs-hora').value } });
    if (r.ok) { D.ajustes = r.ajustes; pon('datos', D); avisa('Guardado.', false); for (const k of Object.keys(D.citas)) if (e.dataset.cal && k > mesMas(HOY, 2).slice(0, 7)) delete D.citas[k]; } else avisa('No se pudo guardar. Revisa tu internet.', false); sincroniza();
  }
});
document.addEventListener('keydown', (ev) => {                 // en la PC: N abre una captura y / lleva a buscar
  if (ev.ctrlKey || ev.metaKey || ev.altKey || /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName) || document.querySelector('dialog[open]') || !lee('llave')) return;
  if (ev.key === 'n' || ev.key === 'N') { ev.preventDefault(); A.nueva(); } else if (ev.key === '/') { ev.preventDefault(); if (S.v !== 'age') A.ir('pen'); ($('bu') || $('bp')).focus(); } else if (ev.key === 'Escape' && S.ab) { S.ab = S.modo = ''; pinta(); }
});
document.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  if (ev.target.id === 'fed') { guardaEd(); return; }
  if (ev.target.id === 'fc') { guarda(); return; }
  if (ev.target.id !== 'fe') return;
  const b = $('eb'), em = $('em'), n = $('en').value; if (!n) { em.textContent = 'Elige qué aparato es.'; em.hidden = false; return; } b.disabled = true; b.textContent = 'Conectando…'; em.hidden = true;
  const r = await empareja($('ep').value, n);
  if (r.ok) { pon('nombre', n); D = null; pinta(true); sincroniza(); return; }
  b.disabled = false; b.textContent = 'Conectar'; em.textContent = MOTIVO[r.motivo] || 'Algo falló. Intenta otra vez.'; em.hidden = false;
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { pinta(); sincroniza(); } });
addEventListener('online', () => { red = true; sincroniza(); }); addEventListener('offline', () => { red = false; pinta(); });
addEventListener('storage', (e) => { if (e.key?.startsWith('diario-')) { D = lee('datos', null); pinta(); } });      // otra ventana de la app en la misma PC
setInterval(() => { if (!document.hidden && !$('cap').open) { if (ahora().dia !== HOY || Date.now() % 300000 < 60000) sincroniza(); else pinta(); } }, 60000);

pinta(true); sincroniza();
if (/[?&]nueva\b/.test(location.search) && lee('llave')) { history.replaceState(null, '', './'); A.nueva(); }
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator) {
  const habia = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then((r) => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (habia && !$('cap').open && !$('con').open && !$('ed').open) location.reload(); });
}
