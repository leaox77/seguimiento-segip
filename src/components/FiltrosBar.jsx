import { Select } from './ui';
import { getOficinas, DEPARTAMENTOS, TIPOS, ANIOS } from '../lib/datos';
export default function FiltrosBar({ f, set, anios, sinOficina, sinRango, conDoc }) {
  const ch = (k) => (e) => set({ ...f, [k]: e.target.value, ...(k === 'dep' || k === 'tipo' ? { oficinaId: '' } : {}) });
  const ofs = getOficinas().filter(o => (!f.dep || o.departamento === f.dep) && (!f.tipo || o.tipo === f.tipo) && (!f.q || String(o.nombre).toLowerCase().includes(String(f.q).toLowerCase())));
  return (
    <div className="fila form" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 190px))', alignItems: 'end' }}>
      <label>Departamento<Select value={f.dep || ''} onChange={ch('dep')}><option value="">Todos</option>{DEPARTAMENTOS.map(d => <option key={d}>{d}</option>)}</Select></label>
      <label>Tipo de oficina<Select value={f.tipo || ''} onChange={ch('tipo')}><option value="">Todos</option>{TIPOS.map(t => <option key={t}>{t}</option>)}</Select></label>
      <label>Buscar oficina<input value={f.q || ''} onChange={ch('q')} placeholder="Nombre" /></label>
      {conDoc && <label>Documento<Select value={f.doc || ''} onChange={ch('doc')}><option value="">Todos</option><option value="ci">CI</option><option value="cie">CIE</option><option value="lc">LC</option></Select></label>}
      {!sinOficina && <label>Oficina<Select value={f.oficinaId || ''} onChange={ch('oficinaId')}><option value="">Todas</option>{ofs.map(o => <option key={o.id} value={o.id}>{o.nombre}</option>)}</Select></label>}
      {!sinRango && (anios
        ? <><label>Desde (anio)<Select value={f.desde || ''} onChange={ch('desde')}><option value="">Inicio</option>{ANIOS.map(a => <option key={a}>{a}</option>)}</Select></label>
          <label>Hasta (anio)<Select value={f.hasta || ''} onChange={ch('hasta')}><option value="">Hoy</option>{ANIOS.map(a => <option key={a}>{a}</option>)}</Select></label></>
        : <><label>Desde<input type="date" value={f.desde || ''} onChange={ch('desde')} /></label><label>Hasta<input type="date" value={f.hasta || ''} onChange={ch('hasta')} /></label></>)}
      <div><button className="btn sec" onClick={() => set({})}>Limpiar filtros</button></div>
    </div>
  );
}
