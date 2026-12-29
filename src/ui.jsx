import { useState, useEffect } from 'react';
import { DEPTOS } from './lib/catalogo.js';

export const COL = { azul: '#044C7E', naranja: '#F18624', verde: '#1E8E5A', rojo: '#C0392B', morado: '#6C4DB8', gris: '#6b7280' };
export const Chip = ({ t, c = COL.azul }) => <span className="chip" style={{ background: c + '1f', color: c }}>{t}</span>;
export const Kpi = ({ t, v, s, c }) => <div className="kpi" style={c ? { borderTopColor: c } : null}><b>{v}</b><span>{t}</span>{s && <small>{s}</small>}</div>;
export const Encabezado = ({ t, sub, children }) => <div className="cabecera"><div><h1>{t}</h1>{sub && <p className="sub">{sub}</p>}</div><div className="acciones">{children}</div></div>;
export const Aviso = ({ tipo = 'info', children }) => <div className={'aviso ' + tipo}>{children}</div>;
export const Cargando = () => <p className="sub">Cargando...</p>;
export const Error = ({ e }) => <Aviso tipo="error">{String(e)}</Aviso>;

export function Barra({ v, max, c = COL.azul }) {
  const w = max ? Math.min(100, Math.round((v / max) * 100)) : 0;
  return <div className="barra"><span style={{ width: w + '%', background: c }} /></div>;
}

export function Desplegable({ titulo, resumen, inicial = false, acento, children }) {
  const [on, setOn] = useState(inicial); const [visto, setVisto] = useState(inicial);
  return (
    <section className={'desp' + (on ? ' on' : '')} style={acento ? { borderLeftColor: acento } : null}>
      <button className="desp-cab" onClick={() => { setOn(!on); setVisto(true); }} aria-expanded={on}>
        <span className="flecha">&#9656;</span><span>{titulo}</span>{resumen && <span className="desp-res">{resumen}</span>}
      </button>
      <div className="plegable"><div><div className="desp-cuerpo">{visto && children}</div></div></div>
    </section>
  );
}

export const Tabs = ({ val, set, op }) => (
  <div className="tabs">{op.filter(Boolean).map(([k, t, n]) => <button key={k} className={val === k ? 'on' : ''} onClick={() => set(k)}>{t}{n != null && <span className="n">{n}</span>}</button>)}</div>
);

export function Tabla({ cols, filas, vacio = 'Sin datos', por = 15, clave, onClic }) {
  const [pag, setPag] = useState(0);
  const n = Math.max(1, Math.ceil(filas.length / por)); const p = Math.min(pag, n - 1);
  const vis = filas.slice(p * por, p * por + por);
  return (
    <div className="tabla">
      <table>
        <thead><tr>{cols.map((c) => <th key={c[0]} className={c[2] === 'n' ? 'n' : ''}>{c[0]}</th>)}</tr></thead>
        <tbody>{vis.length ? vis.map((f, i) => <tr key={clave ? clave(f) : i} className={onClic ? 'clic' : ''} onClick={onClic ? () => onClic(f) : undefined}>{cols.map((c) => <td key={c[0]} className={c[2] === 'n' ? 'n' : ''}>{c[1](f)}</td>)}</tr>) : <tr><td colSpan={cols.length} className="mut">{vacio}</td></tr>}</tbody>
      </table>
      {filas.length > por && <div className="pager"><button disabled={p === 0} onClick={() => setPag(p - 1)}>Anterior</button><span>{p * por + 1}-{Math.min(filas.length, p * por + por)} de {filas.length}</span><button disabled={p >= n - 1} onClick={() => setPag(p + 1)}>Siguiente</button></div>}
    </div>
  );
}

export function Modal({ abierto = true, titulo, onCerrar, children, pie, ancho }) {
  useEffect(() => {
    if (!abierto) return undefined;
    const k = (e) => { if (e.key === 'Escape') onCerrar(); };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [abierto]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!abierto) return null;
  return (
    <div className="modal-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={titulo} style={ancho ? { maxWidth: ancho } : null}>
        <div className="modal-cab"><h3>{titulo}</h3><button className="modal-x" onClick={onCerrar} aria-label="Cerrar">&times;</button></div>
        <div className="modal-cuerpo">{children}</div>
        {pie && <div className="modal-pie">{pie}</div>}
      </div>
    </div>
  );
}

export function Confirmar({ titulo, texto, si = 'Confirmar', peligro, onSi, onNo }) {
  return <Modal titulo={titulo} onCerrar={onNo} ancho={460} pie={<><button className="sec" onClick={onNo}>Cancelar</button><button className={peligro ? 'peligro' : ''} onClick={onSi}>{si}</button></>}><p>{texto}</p></Modal>;
}

export const OpcionesDep = ({ incluirExt = true }) => Object.entries(DEPTOS).filter(([k]) => incluirExt || k !== 'EXT').map(([k, v]) => <option key={k} value={k}>{v}</option>);
export const nombreDep = (d) => DEPTOS[d] || d || '-';
