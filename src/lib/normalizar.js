export const norm = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
export function lev(a, b) {
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let p = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
  return p[n];
}
// Similitud 0..1: compara tal cual y con las palabras ordenadas (AP AM nombres vs nombres AP AM)
export function sim(a, b) {
  if (!a || !b) return 0;
  const t = (x) => x.split(' ').sort().join(' ');
  const s1 = 1 - lev(a, b) / Math.max(a.length, b.length);
  const ta = t(a), tb = t(b);
  const s2 = 1 - lev(ta, tb) / Math.max(ta.length, tb.length);
  return Math.max(s1, s2);
}
export function mejores(texto, lista, k = 3) {
  const n = norm(texto);
  return lista.map(x => ({ id: x.id, nombre: x.nombre, score: sim(n, x.n || norm(x.nombre)) })).sort((a, b) => b.score - a.score).slice(0, k);
}
export const leerAlias = () => { try { return JSON.parse(localStorage.getItem('alias') || '{"oficina":{},"operador":{}}'); } catch { return { oficina: {}, operador: {} }; } };
export function guardarAlias(tipo, texto, id) { const a = leerAlias(); a[tipo][norm(texto)] = id; try { localStorage.setItem('alias', JSON.stringify(a)); } catch {} }
export const borrarAlias = () => { try { localStorage.removeItem('alias'); } catch {} };
