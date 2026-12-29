import { createPortal } from 'react-dom';
import { useState, useSyncExternalStore, useEffect, createContext, useContext } from 'react';
import { suscribir, versionOps, perfil, actorId, puedeVer, ACCESOS, PUESTOS, NOMBRE_RUTA, RUTAS_OPS, paises, getParams, hoy, sumarDias, corteActual, cortePendiente, horaAhora } from './store';
import { DEPTOS } from './catalogo';
import './ops.css';

// se vuelve a pintar cuando cambia el almacen
export const useOps = () => useSyncExternalStore(suscribir, versionOps, versionOps);

// ---------- quien usa el sistema ----------
// La persona y el puesto se eligen al ingresar (pantalla de login) y se guardan en la sesion.
const Ctx = createContext(null);
export function ActorProvider({ children }) {
  useOps();
  const id = actorId();
  const pf = id ? perfil(id) : null;
  return <Ctx.Provider value={{ pf }}>{children}</Ctx.Provider>;
}
export const useActor = () => useContext(Ctx) || { pf: null };

// acceso por puesto: si el puesto no tiene la seccion, no se muestra
function Guardia({ clave, children }) {
  const { pf } = useActor();
  if (!pf) return <div className="ops-card"><b>Tu sesion no tiene un puesto asignado.</b><p className="ops-mut">Cierra sesion e ingresa eligiendo tu puesto y tu nombre.</p><a className="btn" href="#/login">Ir al ingreso</a></div>;
  if (clave && !puedeVer(pf, clave)) {
    return (
      <div className="ops-card">
        <b>Tu puesto no tiene acceso a esta seccion.</b>
        <p className="ops-mut">Como {PUESTOS[pf.puesto]} puedes entrar a: {pf.rutas.map((r) => NOMBRE_RUTA[r]).join(', ')}.</p>
        <a className="btn" href={'#' + RUTAS_OPS.produccion}>Ir a ingresos</a>
      </div>
    );
  }
  return children;
}

// ---------- piezas comunes ----------
export const Chip = ({ t, c = '#044C7E' }) => <span className="ops-chip" style={{ background: c + '1f', color: c }}>{t}</span>;
export const COL = { azul: '#044C7E', naranja: '#F18624', verde: '#1E8E5A', rojo: '#C0392B', morado: '#6C4DB8', gris: '#6b7280' };
export const colorNivel = { Cumple: COL.verde, Parcial: COL.naranja, Bajo: COL.rojo, Critico: '#7B1E16', Alto: COL.rojo, Medio: COL.naranja, BUENO: COL.verde, REGULAR: COL.naranja, MALO: COL.rojo };

export function Kpi({ t, v, s, c }) {
  return <div className="ops-kpi" style={c ? { borderTopColor: c } : null}><div className="ops-kpi-v">{v}</div><div className="ops-kpi-t">{t}</div>{s && <div className="ops-mut">{s}</div>}</div>;
}

// seccion desplegable con animacion (altura con grid 0fr -> 1fr)
export function Desplegable({ titulo, resumen, inicial = false, children, acento }) {
  const [on, setOn] = useState(inicial);
  const [visto, setVisto] = useState(inicial);
  return (
    <section className={'ops-desp' + (on ? ' on' : '')} style={acento ? { borderLeftColor: acento } : null}>
      <button className="ops-desp-cab" onClick={() => { setOn(!on); setVisto(true); }} aria-expanded={on}>
        <span className="ops-flecha">&#9656;</span>
        <span className="ops-desp-t">{titulo}</span>
        {resumen && <span className="ops-desp-r">{resumen}</span>}
      </button>
      <div className="ops-plegable"><div><div className="ops-desp-cuerpo">{visto && children}</div></div></div>
    </section>
  );
}

export function Tabs({ val, set, op }) {
  return <div className="ops-tabs">{op.filter(Boolean).map(([k, t]) => <button key={k} className={val === k ? 'on' : ''} onClick={() => set(k)}>{t}</button>)}</div>;
}

// filtro de ambito: nacional / exterior, pais, departamento, oficina, fechas
export function useFiltro(extra = {}) {
  const [f, setF] = useState({ ambito: '', pais: '', dep: '', oficinaId: '', desde: sumarDias(hoy(), -6), hasta: hoy(), ...extra });
  return [f, (k, v) => setF((x) => ({ ...x, [k]: v, ...(k === 'ambito' ? { pais: '', dep: '', oficinaId: '' } : k === 'pais' || k === 'dep' ? { oficinaId: '' } : {}) }))];
}
export function FiltroAmbito({ f, set, oficinas, sinFechas, children }) {
  const ps = paises().filter((p) => (f.ambito === 'nacional' ? p === 'Bolivia' : f.ambito === 'exterior' ? p !== 'Bolivia' : true));
  const deps = Object.keys(DEPTOS).filter((d) => (f.ambito === 'exterior' ? d === 'EXT' : f.ambito === 'nacional' ? d !== 'EXT' : true));
  const ofs = (oficinas || []).filter((o) => (!f.dep || o.dep === f.dep) && (!f.pais || o.pais === f.pais) && (!f.ambito || (f.ambito === 'nacional') === (o.pais === 'Bolivia')));
  return (
    <div className="ops-filtros">
      <label>Ambito<select value={f.ambito} onChange={(e) => set('ambito', e.target.value)}><option value="">Nacional y exterior</option><option value="nacional">Nacional (Bolivia)</option><option value="exterior">Exterior</option></select></label>
      <label>Pais<select value={f.pais} onChange={(e) => set('pais', e.target.value)}><option value="">Todos</option>{ps.map((p) => <option key={p}>{p}</option>)}</select></label>
      {f.ambito !== 'exterior' && <label>Departamento<select value={f.dep} onChange={(e) => set('dep', e.target.value)}><option value="">Todos</option>{deps.map((d) => <option key={d} value={d}>{DEPTOS[d]}</option>)}</select></label>}
      {oficinas && <label>Oficina<select value={f.oficinaId} onChange={(e) => set('oficinaId', e.target.value)}><option value="">Todas</option>{ofs.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select></label>}
      {!sinFechas && <><label>Desde<input type="date" value={f.desde} max={f.hasta} onChange={(e) => set('desde', e.target.value)} /></label>
        <label>Hasta<input type="date" value={f.hasta} min={f.desde} onChange={(e) => set('hasta', e.target.value)} /></label></>}
      {children}
    </div>
  );
}
// el ambito visible depende de quien usa el sistema
export const ambitoDe = (pf, f) => ({ ...f, ids: pf && !pf.nacional ? pf.oficinaIds : undefined });

export function Mensaje({ m }) { return m ? <div className={'ops-msg ' + (m.ok ? 'ok' : 'err')}>{m.t}</div> : null; }
export const useMensaje = () => { const [m, setM] = useState(null); useEffect(() => { if (!m) return undefined; const t = setTimeout(() => setM(null), 4000); return () => clearTimeout(t); }, [m]); return [m, (err, ok) => setM(err ? { t: err } : { ok: true, t: ok })]; };

// ---------- alarma de corte de monitoreo ----------
// suena y avisa cuando empieza una ventana de reporte y la oficina aun no reporto
export function AlarmaCorte({ oficinaIds, onIr }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 60000); return () => clearInterval(t); }, []);
  const p = getParams();
  const c = corteActual();
  const pend = c ? (oficinaIds || []).filter((id) => cortePendiente(id)) : [];
  useEffect(() => {
    if (!p.alarmas || !c || !pend.length) return;
    const clave = 'ops_alarma_' + hoy() + c.id;
    try { if (sessionStorage.getItem(clave)) return; sessionStorage.setItem(clave, '1'); } catch { /* sin almacenamiento */ }
    try { const ac = new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(); o.frequency.value = 880; o.connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.25); } catch { /* sin audio */ }
    try { if (window.Notification && Notification.permission === 'granted') new Notification('SEGIP - reporte de ' + c.nombre, { body: 'Faltan ' + pend.length + ' reporte(s) de monitoreo' }); } catch { /* sin notificaciones */ }
  }, [c && c.id, pend.length]);
  if (!c || !pend.length) return null;
  return (
    <div className="ops-alarma">
      <b>Hora de reportar: {c.nombre} ({c.desde} a {c.id === 'cierre' ? 'fin del dia' : c.hasta})</b>
      <span>{pend.length === 1 ? 'Tu oficina aun no envio este corte.' : pend.length + ' oficinas aun no enviaron este corte.'} Son las {horaAhora()}.</span>
      {onIr && <button className="btn" onClick={onIr}>Reportar ahora</button>}
      {typeof window !== 'undefined' && window.Notification && Notification.permission === 'default' && <button className="ops-link" onClick={() => Notification.requestPermission()}>activar avisos del navegador</button>}
    </div>
  );
}

export function Barra({ v, max, c = COL.azul }) {
  const w = max ? Math.min(100, Math.round((v / max) * 100)) : 0;
  return <div className="ops-barra"><span style={{ width: w + '%', background: c }} /></div>;
}

export function Tabla({ cols, filas, vacio = 'Sin datos', por = 15, clave }) {
  const [pag, setPag] = useState(0);
  const n = Math.max(1, Math.ceil(filas.length / por));
  const p = Math.min(pag, n - 1);
  const vis = filas.slice(p * por, p * por + por);
  return (
    <div className="ops-tabla">
      <table><thead><tr>{cols.map((c) => <th key={c[0]}>{c[0]}</th>)}</tr></thead>
        <tbody>{vis.length ? vis.map((f, i) => <tr key={clave ? clave(f) : i}>{cols.map((c) => <td key={c[0]}>{c[1](f)}</td>)}</tr>) : <tr><td colSpan={cols.length} className="ops-mut">{vacio}</td></tr>}</tbody></table>
      {filas.length > por && <div className="ops-pager"><button disabled={p === 0} onClick={() => setPag(p - 1)}>Anterior</button><span>{p * por + 1}-{Math.min(filas.length, p * por + por)} de {filas.length}</span><button disabled={p >= n - 1} onClick={() => setPag(p + 1)}>Siguiente</button></div>}
    </div>
  );
}

export function Encabezado({ t, sub, children }) {
  return <div className="ops-head"><div><h1>{t}</h1>{sub && <p className="sub">{sub}</p>}</div>{children}</div>;
}

// envuelve una pagina con la sesion y el control de acceso por puesto
export const conActor = (C, clave) => function PaginaOps() { return <ActorProvider><Guardia clave={clave}><C /></Guardia></ActorProvider>; };

// descarga CSV (Excel lo abre)
export function descargarCSV(nombre, filas) {
  const esc = (v) => { const s = v == null ? '' : String(v); return /[";\n,]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const txt = '\ufeff' + filas.map((f) => f.map(esc).join(';')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
  a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
}

// ---------- ventana emergente (para editar, registrar o confirmar) ----------
export function Modal({ abierto, titulo, onCerrar, children, pie, ancho }) {
  useEffect(() => {
    if (!abierto) return undefined;
    const k = (e) => { if (e.key === 'Escape') onCerrar(); };
    document.addEventListener('keydown', k);
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = antes; };
  }, [abierto]);
  if (!abierto) return null;
  return createPortal(
    <div className="ops-modal-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="ops-modal" role="dialog" aria-modal="true" aria-label={titulo} style={ancho ? { maxWidth: ancho } : null}>
        <div className="ops-modal-cab"><h3>{titulo}</h3><button className="ops-modal-x" onClick={onCerrar} aria-label="Cerrar">&times;</button></div>
        <div className="ops-modal-cuerpo">{children}</div>
        {pie && <div className="ops-modal-pie">{pie}</div>}
      </div>
    </div>
  , document.body);
}
// resumen de lo que puede hacer un puesto (para el ingreso y la ayuda)
export const resumenPuesto = (p) => (ACCESOS[p] || {}).resumen || '';
