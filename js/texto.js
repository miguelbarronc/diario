// Fechas y lectura de frases como «llamar al proveedor el martes a las 11».
export const DS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'], DL = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const ML = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const ZONA = 'America/Mexico_City';
/** Siempre la hora del centro de México, aunque el aparato esté en otra zona. */
export function ahora(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
  return { dia: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}
export const f = (s) => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d, 12); };
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const mas = (s, n) => { const d = f(s); d.setDate(d.getDate() + n); return iso(d); };
export const mesMas = (s, n) => { const d = f(s.slice(0, 7) + '-01'); d.setMonth(d.getMonth() + n); return iso(d); };
export const lunes = (s) => mas(s, -((f(s).getDay() + 6) % 7));
export const largo = (s) => { const d = f(s); return `${DL[d.getDay()]} ${d.getDate()} de ${ML[d.getMonth()]}`; };
export const corto = (s, hoy) => { const d = f(s); return s === hoy ? 'hoy' : s === mas(hoy, 1) ? 'mañana' : s === mas(hoy, -1) ? 'ayer' : `${DS[d.getDay()]} ${d.getDate()} ${ML[d.getMonth()].slice(0, 3)}${s.slice(0, 4) === hoy.slice(0, 4) ? '' : ' ' + s.slice(0, 4)}`; };
export const hh = (h) => h.replace(/^0/, '');
export const N = (s) => String(s).toLowerCase().normalize('NFD').replace(/\p{Mn}/gu, '');

export function entiende(s, HOY) {
  let t = ` ${String(s).normalize('NFC').replace(/\s+/g, ' ')} `, d = '', h = '';
  const F = '(?=[\\s,.;]|$)';
  const quita = (r, g) => {
    const n = N(t), m = n.match(r);
    if (!m || n.length !== t.length || g(m) === false) return;       // si quitar acentos cambia el largo, no se arriesga a cortar mal
    t = t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length);
  };
  const hor = (H, M, x) => {
    H = +H; if (H > 23 || +(M || 0) > 59) return false;
    if (/p|tarde|noche/.test(x || '')) { if (H < 12) H += 12; } else if (/am|a\.|manana/.test(x || '')) { if (H === 12) H = 0; } else if (H > 0 && H < 7) H += 12;
    h = `${String(H).padStart(2, '0')}:${M || '00'}`;
  };
  const AP = '(?:\\s?(am|pm|a\\. ?m\\.|p\\. ?m\\.|hrs?|horas|de la manana|de la tarde|de la noche))?';
  quita(new RegExp(`\\s(?:a las?|a partir de las?)\\s(\\d{1,2})(?::(\\d\\d))?${AP}${F}`), (m) => hor(m[1], m[2], m[3]));
  if (!h) quita(new RegExp(`\\s(\\d{1,2}):(\\d\\d)${AP}${F}`), (m) => hor(m[1], m[2], m[3]));
  if (!h) quita(new RegExp(`\\s(\\d{1,2})()\\s?(am|pm|a\\. ?m\\.|p\\. ?m\\.)${F}`), (m) => hor(m[1], m[2], m[3]));
  if (!h) quita(new RegExp(`\\sa ?l? ?mediodia${F}`), () => { h = '12:00'; });
  const PRE = '(?:para el |antes del |el |para )?';
  quita(new RegExp(`\\s(?:para )?pasado manana${F}`), () => { d = mas(HOY, 2); });
  if (!d) quita(new RegExp(`\\s(?:para )?manana${F}`), (m) => { d = mas(HOY, 1); });
  if (!d) quita(new RegExp(`\\s(?:para )?hoy${F}`), () => { d = HOY; });
  const A = +HOY.slice(0, 4), fe = (D, M, Y) => {
    if (!(D >= 1 && D <= 31 && M >= 0 && M < 12)) return false;
    const hace = (y) => { const x = new Date(y, M, D, 12); return x.getDate() === D ? iso(x) : ''; };
    if (Y) { d = hace(Y < 100 ? 2000 + Y : Y); return !!d; }
    // sin año: el próximo que toque. Si acaba de pasar (hasta 60 días), se respeta, como en Telegram
    for (const y of [A, A + 1, A + 2, A + 3, A + 4]) { const x = hace(y); if (x && x >= mas(HOY, -60)) { d = x; return true; } }
    return false;
  };
  const SEM = '(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)';
  if (!d) quita(new RegExp(`\\s${PRE}(?:${SEM} )?(\\d{1,2}) de (${ML.join('|')})(?: del? (20\\d\\d))?${F}`), (m) => fe(+m[1], ML.indexOf(m[2]), +m[3] || 0));
  if (!d) quita(new RegExp(`\\s${PRE}(?:${SEM} )?(\\d{1,2})[/-](\\d{1,2})(?:[/-](20\\d\\d|\\d\\d))?${F}`), (m) => fe(+m[1], m[2] - 1, +m[3] || 0));
  if (!d) quita(new RegExp(`\\s${PRE}(?:proximo |este )?(lunes|martes|miercoles|jueves|viernes|sabado|domingo)(?: (\\d{1,2}))?${F}`), (m) => {
    const w = DL.map(N).indexOf(m[1]), o = t.slice(m.index, m.index + m[0].length + 3);
    if (/\sD(?:omingo|OMINGO)\s\p{Lu}/u.test(o)) return false;       // «Domingo Pérez» es una persona
    if (m[2]) for (let i = 0; i < 370; i++) { const x = mas(HOY, i); if (f(x).getDay() === w && f(x).getDate() === +m[2]) { d = x; return true; } }
    d = mas(HOY, ((w - f(HOY).getDay() + 7) % 7) || 7); return true;
  });
  if (!d) quita(new RegExp(`\\s(?:para |antes d)?el (?:dia )?(\\d{1,2})${F}`), (m) => { for (let i = 0; i < 62; i++) if (f(mas(HOY, i)).getDate() === +m[1]) { d = mas(HOY, i); return true; } return false; });
  if (!d) quita(new RegExp(`\\sen (\\d{1,2}) dias${F}`), (m) => { d = mas(HOY, +m[1]); });
  t = t.replace(/\s+/g, ' ').replace(/ +([,.;:])/g, '$1').replace(/^[\s,.;:]+|[\s,.;:]+$/g, '');
  return { t: t.charAt(0).toUpperCase() + t.slice(1), d, h };
}

/** «cita: …», «nuevo: …», «pendiente: …» o «nota: …». Sin nada delante es un pendiente. Una nota se guarda tal cual, sin quitarle fechas. */
export function registro(s, HOY) {
  const x = String(s).normalize('NFC').replace(/\s+/g, ' ').trim(), m = /^\/?(nuevo|nueva|pendiente|cita|nota)\s*[:：]\s*/i.exec(x) || /^\/?(nuevo|pendiente)\s+/i.exec(x);
  const p = m ? m[1].toLowerCase() : /^cita\b/i.test(x) ? 'cita' : '', resto = m ? x.slice(m[0].length) : x, tipo = p === 'cita' ? 'cita' : p === 'nota' ? 'nota' : 'pen';
  if (tipo === 'nota') return { tipo, marca: true, t: resto.charAt(0).toUpperCase() + resto.slice(1), d: HOY, h: '' };
  return { tipo, marca: !!p, ...entiende(resto, HOY) };
}
