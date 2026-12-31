// Lo que este aparato guarda y cómo le pregunta a tu programa de Google. La clave nunca va en la dirección ni en un archivo.
const P = 'diario-';
export const lee = (k, d) => { try { const v = localStorage.getItem(P + k); return v ? JSON.parse(v) : d; } catch { return d; } };
export const pon = (k, v) => { try { if (v === undefined) localStorage.removeItem(P + k); else localStorage.setItem(P + k, JSON.stringify(v)); return true; } catch { return false; } };
export const nuevoId = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function pide(accion, datos = {}, llave = lee('llave'), ms = 45000) {
  if (!llave) return { ok: false, motivo: 'sin llave' };
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(`https://script.google.com/macros/s/${llave.puerta}/exec`, {
      method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: c.signal,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...datos, accion, clave: llave.clave }),
    });
    const j = JSON.parse(await r.text());
    return j && typeof j === 'object' ? j : { ok: false, motivo: 'red' };
  } catch { return { ok: false, motivo: 'red' }; } finally { clearTimeout(t); }
}
export async function empareja(texto, nombre) {
  const m = /DIARIO\.([\w-]{20,200})\.([0-9a-f]{16})/.exec(String(texto).replace(/\s+/g, ''));
  if (!m) return { ok: false, motivo: 'texto' };
  const r = await pide('emparejar', { codigo: m[2], nombre }, { puerta: m[1] });
  if (r.ok) { if (!pon('llave', { puerta: m[1], clave: r.clave, id: r.id, nombre, principal: r.principal })) return { ok: false, motivo: 'espacio' }; }
  return r;
}

// ---------------------------------------------------------------- lo capturado que todavía no está confirmado
export const cola = () => lee('cola', []);
export const encola = (c) => pon('cola', [...cola(), c]);
const cambia = (id, v) => pon('cola', cola().flatMap((c) => (c.id !== id ? [c] : v ? [{ ...c, ...v }] : [])));

let turno = Promise.resolve();
/** Manda lo que espera. Solo una ventana a la vez; un reintento con el mismo id no duplica nada. */
export function envia(ver) {
  const f = async () => {
    for (const { id } of cola()) {
      const c = cola().find((x) => x.id === id);
      if (!c) continue;
      if (c.quitar) {
        const r = await pide('deshacer', { id, tipo: c.tipo });
        if (r.ok || r.motivo === 'tarde' || r.motivo === 'datos') cambia(id, null); else if (r.motivo !== 'error') return r;
        if (r.motivo === 'tarde') ver?.('tarde', c);
        continue;
      }
      if (c.estado === 'enviado' || c.estado === 'mal') continue;
      cambia(id, { intento: true });
      if (c.tipo === 'op') {                                         // un cambio a algo que ya existe
        const r = await pide('cambia', { id, k: c.k, op: c.op, campos: c.campos, i: c.i, dia: c.dia });
        if (r.ok) cambia(id, { estado: 'enviado', en: Date.now() });
        else if (r.motivo === 'datos' || r.motivo === 'existe') { cambia(id, null); ver?.('nocambio', c, r); }
        else if (r.motivo !== 'error') return r;
        ver?.('cola'); continue;
      }
      const r = await pide('captura', { captura: { id, tipo: c.tipo, titulo: c.titulo, area: c.area, limite: c.limite, dia: c.dia, hora: c.hora, extra: c.extra, fin: c.fin, lugar: c.lugar, amb: c.amb } });
      if (r.ok && r.k) pon('cola', cola().map((x) => (x.tipo === 'op' && x.k === id ? { ...x, k: r.k } : x)));       // sus cambios ya usan el nombre que le dio la puerta
      if (r.ok && r.ya) { cambia(id, null); ver?.('ya', c, r); }
      else if (r.ok) cambia(id, c.tipo !== 'pen' ? { estado: 'enviado', listo: true } : { estado: 'enviado', k: r.k });
      else if (r.motivo === 'datos') cambia(id, { estado: 'mal' });
      else if (r.motivo !== 'error') return r;                       // sin internet o sin permiso: lo demás también espera
      ver?.('cola');
    }
    return { ok: true };
  };
  const x = () => (navigator.locks ? navigator.locks.request('diario-cola', f) : f());
  turno = turno.then(x, x);
  return turno;
}
/** Quita una captura: si nunca salió de aquí, se borra; si salió, se le pide a la puerta que la deshaga. */
export function deshaz(cap) {
  const { id } = cap, c = cola().find((x) => x.id === id);
  if (!c) encola({ ...cap, estado: 'enviado', quitar: true });       // ya se había confirmado
  else if (!c.intento) cambia(id, null);
  else cambia(id, { quitar: true });
}
/** Con lo que contestó la puerta, saca de la cola lo que ya está en tu lista y vuelve a mandar lo que no llegó. */
export function concilia(est, desde) {
  pon('cola', cola().flatMap((c) => {
    if (c.quitar || c.estado !== 'enviado') return [c];
    if (c.tipo === 'op') return c.en <= desde ? [] : [c];             // lo que contestó la puerta ya trae este cambio
    if (c.listo || est[c.id] === 'lista') return [];
    return [est[c.id] === 'falta' ? { ...c, estado: 'local' } : { ...c, vista: est[c.id] === 'espera' || c.vista }];
  }));
}
export function olvida() { for (const k of ['llave', 'datos']) pon(k); }
