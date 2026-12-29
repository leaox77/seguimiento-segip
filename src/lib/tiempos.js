// Cálculo de tiempos de una asignación. Todas las fechas son milisegundos.
// asig.intervalos = [{ inicio, fin }]  (fin = null mientras corre el tiempo)
import { esFinal, E } from './estados';

// Segundos de trabajo real: suma de intervalos, sin contar las pausas.
export function segundosActivos(asig, ahora = Date.now()) {
  return Math.round(
    (asig.intervalos || []).reduce((t, i) => t + ((i.fin ?? ahora) - i.inicio), 0) / 1000
  );
}

const dif = (a, b) => (a != null && b != null ? Math.round((b - a) / 1000) : null);

export const tRecepcion = (a) => dif(a.enviadaAt, a.recepcionadaAt); // enviada → vista
export const tRespuesta = (a) => dif(a.recepcionadaAt, a.iniciadaAt); // vista → iniciada
export const tRevision = (a) => dif(a.terminadaAt, a.revisadaAt); // terminada → revisada
export const tCiclo = (a) => dif(a.enviadaAt, a.revisadaAt); // enviada → revisada

// Vencida: pasó la fecha límite y aún no se entregó.
export function estaVencida(tarea, asig, ahora = Date.now()) {
  if (!tarea.fechaLimite) return false;
  if (esFinal(asig.estado) || asig.estado === E.TERMINADA) return false;
  return ahora > tarea.fechaLimite;
}

export function promedio(lista) {
  const v = lista.filter((x) => x != null);
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
}

// 2532 → "00:42:12"
export function fmtHMS(seg) {
  const s = Math.max(0, Math.round(seg || 0));
  const p = (n) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}

// 6720 → "1 h 52 min" · 240 → "4 min" · null → "—"
export function fmtDur(seg) {
  if (seg == null) return '—';
  const m = Math.round(seg / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
}
