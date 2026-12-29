// Utilidades pequenas: fechas, texto, numeros.
const dos = (n) => String(n).padStart(2, '0');
export const iso = (d) => d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate());
export const hoy = () => iso(new Date());
export const sumarDias = (f, n) => { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
export const ayer = () => sumarDias(hoy(), -1);
export const diaSemana = (f) => new Date(f + 'T12:00:00').getDay();
export const fechaCorta = (f) => (f ? f.slice(8) + '/' + f.slice(5, 7) + '/' + f.slice(0, 4) : '');
export const NOM_DIA = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
export const rangoFechas = (desde, hasta) => { const r = []; for (let f = desde; f <= hasta && r.length < 800; f = sumarDias(f, 1)) r.push(f); return r; };
export const horaAhora = () => { const d = new Date(); return dos(d.getHours()) + ':' + dos(d.getMinutes()); };

// Etiqueta de una fecha respecto de hoy: sirve para avisar si se esta cargando produccion de ayer, de hoy o historica.
export function tipoFecha(f) {
  if (!f) return { clave: 'sin', texto: 'Sin fecha', color: '#C0392B' };
  const h = hoy();
  if (f > h) return { clave: 'futura', texto: 'Fecha futura', color: '#C0392B' };
  if (f === h) return { clave: 'hoy', texto: 'Hoy (parcial)', color: '#F18624' };
  if (f === ayer()) return { clave: 'ayer', texto: 'Ayer', color: '#1E8E5A' };
  return { clave: 'historica', texto: 'Historica', color: '#6C4DB8' };
}

// texto sin tildes, mayusculas y espacios simples
export const norm = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}\s.-]/gu, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
export const soloCI = (v) => { const m = String(v == null ? '' : v).trim().match(/^\d{5,10}/); return m ? m[0] : ''; };
const PARTICULAS = new Set(['DE', 'DEL', 'LA', 'LAS', 'LOS', 'EL', 'Y']);
export const tokensNombre = (s) => norm(s).replace(/[.-]/g, ' ').split(' ').filter((t) => t && !PARTICULAS.has(t));
// parecido entre dos nombres de persona: 1 = mismas palabras en cualquier orden
export function parecido(a, b) {
  const A = new Set(tokensNombre(a)), B = new Set(tokensNombre(b));
  if (!A.size || !B.size) return 0;
  let i = 0; A.forEach((t) => { if (B.has(t)) i++; });
  const j = i / (A.size + B.size - i);
  const menor = Math.min(A.size, B.size);
  return Math.max(j, i >= 3 && i === menor ? 0.85 : 0);
}
export const nombreBonito = (s) => String(s || '').toLowerCase().replace(/(^|\s)\p{L}/gu, (m) => m.toUpperCase());
export const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
export const miles = (n) => Number(n || 0).toLocaleString('es-BO');
export const pct = (a, b) => (b ? Math.round((a * 100) / b) : 0);

export function descargarCSV(nombre, filas) {
  const esc = (v) => { const s = v == null ? '' : String(v); return /[";\n,]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const txt = '\ufeff' + filas.map((f) => f.map(esc).join(';')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
  a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
}
export const fechaPorDefecto = (params) => (params && params.ingresoPorDefecto === 'hoy' ? hoy() : ayer());
