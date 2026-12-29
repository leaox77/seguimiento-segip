import { useEffect as useEf } from 'react';
import { createPortal as portal } from 'react-dom';
import { Children as Hijos, cloneElement as clonar, useState as useEst } from 'react';
import { createContext, useContext, useState, useCallback, useMemo, useRef, useEffect, Children, isValidElement } from 'react';
import { createPortal } from 'react-dom';

const P = {
  home: 'M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M9 22V12h6v10',
  building: 'M3 21h18 M5 21V7l8-4v18 M19 21V11l-6-4 M9 9v.01 M9 12v.01 M9 15v.01 M9 18v.01',
  users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M23 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 2',
  upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M17 8l-5-5-5 5 M12 3v12',
  download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3',
  book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20 M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z',
  login: 'M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4 M10 17l5-5-5-5 M15 12H3',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9',
  trend: 'M23 6l-9.5 9.5-5-5L1 18 M17 6h6v6',
  calendar: 'M19 4H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z M16 2v4 M8 2v4 M3 10h18',
  swap: 'M17 1l4 4-4 4 M3 11V9a4 4 0 0 1 4-4h14 M7 23l-4-4 4-4 M21 13v2a4 4 0 0 1-4 4H3',
  check: 'M20 6L9 17l-5-5',
  x: 'M18 6L6 18 M6 6l12 12',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.35-4.35',
  chevron: 'M6 9l6 6 6-6',
  alert: 'M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z M12 9v4 M12 17h.01',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 16v-4 M12 8h.01',
  ok: 'M22 11.08V12a10 10 0 1 1-5.93-9.14 M22 4L12 14.01l-3-3',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  menu: 'M3 12h18 M3 6h18 M3 18h18',
  pin: 'M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  refresh: 'M23 4v6h-6 M1 20v-6h6 M3.51 9a9 9 0 0 1 14.85-3.36L23 10 M1 14l4.64 4.36A9 9 0 0 0 20.49 15',
  database: 'M12 8c4.97 0 9-1.34 9-3s-4.03-3-9-3-9 1.34-9 3 4.03 3 9 3z M21 12c0 1.66-4 3-9 3s-9-1.34-9-3 M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5',
  arrow: 'M5 12h14 M12 5l7 7-7 7',
  card: 'M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z M6 10h4 M6 14h7 M15 10h3',
};

export function Icon({ n, s = 18, sw = 1.8, className = '' }) {
  return (
    <svg className={'ico ' + className} width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[n] || P.info} />
    </svg>
  );
}

export function Esqueleto() {
  return (
    <div className="pagina">
      <div className="skel" style={{ height: 34, width: '38%', marginBottom: 10 }} />
      <div className="skel" style={{ height: 16, width: '55%', marginBottom: 22 }} />
      <div className="kpis">{[0, 1, 2, 3].map(i => <div key={i} className="skel" style={{ height: 78 }} />)}</div>
      <div className="skel" style={{ height: 260, marginTop: 16 }} />
    </div>
  );
}

/* ---------- Toasts ---------- */
const TCtx = createContext(null);
const ICO = { ok: 'ok', error: 'alert', aviso: 'alert', info: 'info' };
export function ToastProvider({ children }) {
  const [lista, setLista] = useState([]);
  const cont = useRef(0);
  const quitar = useCallback((i) => {
    setLista(l => l.map(t => t.id === i ? { ...t, sale: true } : t));
    setTimeout(() => setLista(l => l.filter(t => t.id !== i)), 260);
  }, []);
  const poner = useCallback((tipo, msg, ms = 4200) => {
    const i = ++cont.current;
    setLista(l => [...l.slice(-3), { id: i, tipo, msg }]);
    setTimeout(() => quitar(i), ms);
  }, [quitar]);
  const api = useMemo(() => ({
    ok: (m, ms) => poner('ok', m, ms), error: (m, ms) => poner('error', m, ms || 6000),
    aviso: (m, ms) => poner('aviso', m, ms), info: (m, ms) => poner('info', m, ms),
  }), [poner]);
  useEffect(() => { window.toast = api; return () => { delete window.toast; }; }, [api]);
  return (
    <TCtx.Provider value={api}>
      {children}
      {createPortal(
        <div className="toasts" aria-live="polite">
          {lista.map(t => (
            <div key={t.id} className={'toast ' + t.tipo + (t.sale ? ' sale' : '')} role="status">
              <Icon n={ICO[t.tipo]} s={19} />
              <span>{t.msg}</span>
              <button className="toast-x" onClick={() => quitar(t.id)} aria-label="Cerrar"><Icon n="x" s={14} /></button>
            </div>
          ))}
        </div>, document.body)}
    </TCtx.Provider>
  );
}
export const useToast = () => useContext(TCtx) || { ok() {}, error() {}, aviso() {}, info() {} };

/* ---------- Select propio (misma API que <select>) ---------- */
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[^\x00-\x7f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function opciones(children, out = []) {
  Children.forEach(children, c => {
    if (!isValidElement(c)) return;
    if (c.type === 'option') out.push({ v: String(c.props.value ?? Children.toArray(c.props.children).join('')), t: Children.toArray(c.props.children).join(''), d: !!c.props.disabled });
    else if (c.props && c.props.children) opciones(c.props.children, out);
  });
  return out;
}
export function Select({ value, onChange, children, className = '', style, disabled, placeholder, buscar, id }) {
  const ops = opciones(children);
  const [abierto, setAbierto] = useState(false);
  const [q, setQ] = useState('');
  const [hl, setHl] = useState(0);
  const [pos, setPos] = useState({});
  const btn = useRef(null), pop = useRef(null), inp = useRef(null);
  const val = String(value ?? '');
  const actual = ops.find(o => o.v === val);
  const conBus = buscar !== undefined ? buscar : ops.length > 7;
  const vis = q ? ops.filter(o => norm(o.t).includes(norm(q))) : ops;
  const cerrar = () => setAbierto(false);
  const abrir = () => {
    if (disabled || !btn.current) return;
    const r = btn.current.getBoundingClientRect();
    const abajo = window.innerHeight - r.bottom;
    const arriba = abajo < 300 && r.top > abajo;
    const ancho = Math.max(r.width, 200);
    setPos({ left: Math.max(8, Math.min(r.left, window.innerWidth - ancho - 8)), minWidth: ancho, ...(arriba ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }) });
    setQ(''); setHl(Math.max(0, ops.findIndex(o => o.v === val))); setAbierto(true);
  };
  const elegir = (o) => {
    if (!o || o.d) return;
    cerrar();
    if (o.v !== val && onChange) onChange({ target: { value: o.v }, currentTarget: { value: o.v } });
    if (btn.current) btn.current.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e) => { if ((pop.current && pop.current.contains(e.target)) || (btn.current && btn.current.contains(e.target))) return; cerrar(); };
    const scroll = (e) => { if (pop.current && pop.current.contains(e.target)) return; cerrar(); };
    document.addEventListener('mousedown', fuera); window.addEventListener('scroll', scroll, true); window.addEventListener('resize', cerrar);
    const t = setTimeout(() => { const el = inp.current || pop.current; if (el) el.focus({ preventScroll: true }); }, 0);
    return () => { clearTimeout(t); document.removeEventListener('mousedown', fuera); window.removeEventListener('scroll', scroll, true); window.removeEventListener('resize', cerrar); };
  }, [abierto]);
  useEffect(() => {
    if (!abierto || !pop.current) return;
    const el = pop.current.querySelector('.hl');
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  }, [hl, abierto]);
  const tecla = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); cerrar(); if (btn.current) btn.current.focus({ preventScroll: true }); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setHl(h => Math.min(vis.length - 1, h + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHl(h => Math.max(0, h - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); elegir(vis[hl]); }
  };
  return (
    <>
      <button type="button" id={id} ref={btn} className={'sel ' + className} style={style} disabled={disabled} aria-haspopup="listbox" aria-expanded={abierto}
        onClick={abierto ? cerrar : abrir}
        onKeyDown={e => { if (!abierto && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); abrir(); } }}>
        <span className={'sel-t' + (actual && actual.v !== '' ? '' : ' ph')}>{actual ? actual.t : (placeholder || 'Seleccionar')}</span>
        <Icon n="chevron" s={16} className="sel-ch" />
      </button>
      {abierto && createPortal(
        <div ref={pop} className="sel-pop" style={pos} tabIndex={-1} onKeyDown={tecla} role="listbox">
          {conBus && <div className="sel-bus"><Icon n="search" s={15} /><input ref={inp} value={q} onChange={e => { setQ(e.target.value); setHl(0); }} placeholder="Buscar..." /></div>}
          <div className="sel-lis">
            {vis.length ? vis.map((o, i) => (
              <div key={o.v + '|' + i} role="option" aria-selected={o.v === val} className={'sel-op' + (i === hl ? ' hl' : '') + (o.v === val ? ' on' : '') + (o.d ? ' off' : '')}
                onMouseEnter={() => setHl(i)} onMouseDown={e => e.preventDefault()} onClick={() => elegir(o)}>
                <span>{o.t}</span>{o.v === val && <Icon n="check" s={15} />}
              </div>
            )) : <div className="sel-vacio">Sin resultados</div>}
          </div>
        </div>, document.body)}
    </>
  );
}

export function Drop({ onFiles, texto, ocupado, multiple = true, accept = '.xls,.xlsx' }) {
  const [sobre, setSobre] = useEst(false);
  const dar = fl => { if (fl && fl.length) onFiles({ target: { files: Array.from(fl), value: '' } }); };
  return (
    <label className={'drop' + (sobre ? ' over' : '') + (ocupado ? ' busy' : '')}
      onDragOver={e => { e.preventDefault(); setSobre(true); }} onDragLeave={() => setSobre(false)}
      onDrop={e => { e.preventDefault(); setSobre(false); dar(e.dataTransfer.files); }}>
      <input type="file" accept={accept} multiple={multiple} hidden onChange={e => { dar(e.target.files); e.target.value = ''; }} />
      <span className="dic">{ocupado ? <span className="spin big" /> : <Icon n="upload" s={24} />}</span>
      <b>{ocupado ? 'Procesando archivos...' : texto}</b>
      <small>Archivos {accept.split(',').join(', ')}</small>
      <span className="btn sec"><Icon n="file" s={15} />Seleccionar archivo</span>
    </label>
  );
}

export function Pag({ children, por = 10 }) {
  const [p, setP] = useEst(0);
  const [n, setN] = useEst(por);
  const t = children;
  const hijos = Hijos.toArray(t.props.children);
  const tb = hijos.find(c => c && c.type === 'tbody');
  if (!tb) return t;
  const filas = Hijos.toArray(tb.props.children);
  if (filas.length <= por) return t;
  const pags = Math.ceil(filas.length / n);
  const pg = Math.min(p, pags - 1);
  const ini = pg * n;
  const fin = Math.min(ini + n, filas.length);
  const tabla = clonar(t, {}, hijos.map(c => (c === tb ? clonar(tb, {}, filas.slice(ini, fin)) : c)));
  return (
    <>
      {tabla}
      <div className="pager">
        <span>{ini + 1}-{fin} de {filas.length}</span>
        <span className="pager-n">Filas: {[10, 25, 50].map(x => <button key={x} className={'btn sec' + (n === x ? ' on' : '')} onClick={() => { setN(x); setP(0); }}>{x}</button>)}</span>
        <span className="pager-b">
          <button className="btn sec" disabled={pg === 0} onClick={() => setP(0)}>Primera</button>
          <button className="btn sec" disabled={pg === 0} onClick={() => setP(pg - 1)}>Anterior</button>
          <b>{pg + 1} / {pags}</b>
          <button className="btn sec" disabled={pg >= pags - 1} onClick={() => setP(pg + 1)}>Siguiente</button>
          <button className="btn sec" disabled={pg >= pags - 1} onClick={() => setP(pags - 1)}>Ultima</button>
        </span>
      </div>
    </>
  );
}

export function Modal({ titulo, sub, onClose, children, pie, ancho = 560 }) {
  useEf(() => {
    const k = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [onClose]);
  return portal(
    <div className="modal-velo" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" style={{ maxWidth: ancho }} role="dialog" aria-modal="true">
        <div className="modal-cab"><div><h3>{titulo}</h3>{sub && <p className="mut">{sub}</p>}</div><button className="toast-x" onClick={onClose} aria-label="Cerrar"><Icon n="x" s={18} /></button></div>
        <div className="modal-cuerpo">{children}</div>
        {pie && <div className="modal-pie">{pie}</div>}
      </div>
    </div>, document.body);
}
