export const norm = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
export const soloCI = (s) => String(s == null ? '' : s).trim().toUpperCase().replace(/\.0$/, '').replace(/[^0-9A-Z-]/g, '');
export const num = (v) => { const n = Number(String(v == null ? '' : v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };
export const miles = (n) => Number(n || 0).toLocaleString('es-BO');
const dos = (n) => String(n).padStart(2, '0');
const iso = (d) => d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate());
export const hoy = () => iso(new Date());
export const ayer = () => { const d = new Date(); d.setDate(d.getDate() - 1); return iso(d); };
export const fechaCorta = (f) => (f ? f.slice(8, 10) + '/' + f.slice(5, 7) + '/' + f.slice(0, 4) : '-');
export function tipoFecha(f) {
  if (f === ayer()) return { clave: 'ayer', texto: 'de ayer', color: '#1E8E5A' };
  if (f === hoy()) return { clave: 'hoy', texto: 'de hoy', color: '#044C7E' };
  return f > hoy() ? { clave: 'futura', texto: 'fecha futura', color: '#C0392B' } : { clave: 'historica', texto: 'historica', color: '#F18624' };
}
export function nombreBonito(s) { return String(s || '').toLowerCase().replace(/(^|\s|-)\S/g, (c) => c.toUpperCase()); }
export function parecido(a, b) {
  const t = (x) => norm(x).replace(/[.-]/g, ' ').split(' ').filter(Boolean);
  const A = new Set(t(a)), B = new Set(t(b));
  if (!A.size || !B.size) return 0;
  let i = 0; A.forEach((w) => { if (B.has(w)) i++; });
  return i / (A.size + B.size - i);
}
