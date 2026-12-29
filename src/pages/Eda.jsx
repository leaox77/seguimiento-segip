import { useState } from 'react';
import { Icon, Select, Modal, Pag, useToast } from '../components/ui';
import ChartPro from '../components/ChartPro';
import { Link } from 'react-router-dom';
import { useEDA, limpiarEDA, fechasEDA, filtrarEDA, porCajero, porHora, porTramite, resumenEDA, fmtDur } from '../lib/eda';

export default function Eda() {
  const eda = useEDA(); const toast = useToast();
  const [f, setF] = useState({});
  const [sel, setSel] = useState(null); const [borrar, setBorrar] = useState(false);
  const fechas = fechasEDA(eda.tx);
  const fecha = f.fecha === undefined ? (fechas[fechas.length - 1] || '') : f.fecha;
  const deps = [...new Set(eda.tx.map(t => t.depto))].sort();
  const tx = filtrarEDA(eda.tx, { ...f, fecha });
  const R = resumenEDA(tx); const cajeros = porCajero(tx); const horas = porHora(tx); const tramites = porTramite(tx);
  const set = (k) => (e) => setF({ ...f, fecha, [k]: e.target.value });

  if (!eda.tx.length) return (
    <div>
      <h1>Cajeros EDA</h1><p className="sub">Panel de emision documental automatizada: produccion por cajero, sin operador.</p>
      <div className="card"><h3 style={{ marginTop: 0 }}>Aun no hay reportes EDA</h3><Link className="btn" to="/cargar">Cargar Excel</Link></div>
    </div>
  );

  const delSel = sel ? tx.filter(t => t.oficina === sel.oficina).sort((a, b) => (b.hora || '').localeCompare(a.hora || '')) : [];
  return (
    <div>
      <h1>Cajeros EDA</h1>
      <p className="sub">Emision documental automatizada: produccion por cajero (sin operador). {eda.cargas.length} reporte(s) cargado(s), {eda.tx.length} emisiones en total.</p>
      <div className="card" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label>Fecha<Select value={fecha} onChange={set('fecha')}><option value="">Todas las fechas</option>{fechas.map(d => <option key={d} value={d}>{d}</option>)}</Select></label>
        <label>Departamento<Select value={f.dep || ''} onChange={set('dep')}><option value="">Todos</option>{deps.map(d => <option key={d} value={d}>{d}</option>)}</Select></label>
        <label>Documento<Select value={f.doc || ''} onChange={set('doc')}><option value="">Todos</option><option value="CI">CI (cedulas)</option><option value="LC">LC (licencias)</option></Select></label>
        <label>Cajero<input value={f.q || ''} onChange={set('q')} placeholder="Nombre o codigo" /></label>
        <button className="btn" onClick={() => setF({})}>Limpiar filtros</button>
        <Link className="btn" to="/cargar"><Icon n="upload" s={15} /> Subir otro reporte</Link>
      </div>
      <div className="kpis">
        <div className="card kpi"><b>{R.cajeros}</b><span>Cajeros con emision</span></div>
        <div className="card kpi"><b>{R.total.toLocaleString()}</b><span>Total emitido</span></div>
        <div className="card kpi"><b>{R.ci.toLocaleString()}</b><span>CI (cedulas)</span></div>
        <div className="card kpi"><b>{R.lc.toLocaleString()}</b><span>LC (licencias)</span></div>
        <div className="card kpi"><b>{fmtDur(R.durProm)}</b><span>Tiempo promedio por tramite</span></div>
        <div className="card kpi"><b>{R.horaPico}</b><span>Hora de mayor emision</span></div>
      </div>
      {tx.length === 0 ? <p className="sub">Sin emisiones para este filtro.</p> : <>
        <ChartPro titulo="Emisiones por hora" data={horas} xKey="hora" series={[{ key: 'ci', name: 'CI (cedulas)' }, { key: 'lc', name: 'LC (licencias)', color: '#F18624' }, { key: 'total', name: 'Total', on: false }]} />
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Produccion por cajero</h3>
          <Pag><table><thead><tr><th>Cajero</th><th>Depto.</th><th>Codigo</th><th>CI</th><th>LC</th><th>Total</th><th>Tiempo prom.</th><th>Primera</th><th>Ultima</th></tr></thead>
            <tbody>{cajeros.map(c => <tr key={c.oficina} onClick={() => setSel(c)} style={{ cursor: 'pointer' }}><td><b>{c.oficina}</b></td><td>{c.depto}</td><td>{c.codigos.join(', ') || '-'}</td><td>{c.ci}</td><td>{c.lc}</td><td><b>{c.total}</b></td><td>{fmtDur(c.durProm)}</td><td>{c.primera || '-'}</td><td>{c.ultima || '-'}</td></tr>)}</tbody></table></Pag>
          <p className="sub" style={{ marginBottom: 0 }}>Toca un cajero para ver sus emisiones.</p>
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Por tipo de tramite</h3>
          <Pag><table><thead><tr><th>Documento</th><th>Tramite</th><th>Categoria</th><th>Cantidad</th></tr></thead>
            <tbody>{tramites.map(t => <tr key={t.doc + t.tramite + t.categoria}><td>{t.doc}</td><td>{t.tramite}</td><td>{t.categoria || '-'}</td><td>{t.n}</td></tr>)}</tbody></table></Pag>
        </div>
      </>}
      <div style={{ marginTop: 12 }}>
        {!borrar ? <button className="btn" onClick={() => setBorrar(true)}>Eliminar reportes EDA cargados</button>
          : <span>Se borran todas las emisiones EDA cargadas. <button className="btn" onClick={() => { limpiarEDA(); setBorrar(false); setF({}); toast.ok('Reportes EDA eliminados'); }}>Si, eliminar</button> <button className="btn" onClick={() => setBorrar(false)}>Cancelar</button></span>}
      </div>
      {sel && <Modal titulo={sel.oficina} sub={sel.depto + (sel.codigos.length ? ' - ' + sel.codigos.join(', ') : '')} onClose={() => setSel(null)} ancho={760}>
        <p className="sub">{delSel.length} emisiones. CI {delSel.filter(t => t.doc === 'CI').length} - LC {delSel.filter(t => t.doc === 'LC').length} - tiempo promedio {fmtDur(sel.durProm)}</p>
        <Pag><table><thead><tr><th>Fecha</th><th>Hora</th><th>Doc.</th><th>Tramite</th><th>Cat.</th><th>Cedula</th><th>Valorada</th><th>Serie</th><th>Modulo</th><th>Duracion</th><th>Transaccion</th></tr></thead>
          <tbody>{delSel.map((t, i) => <tr key={t.trans || i}><td>{t.fecha}</td><td>{t.hora}</td><td>{t.doc}</td><td>{t.tramite}</td><td>{t.categoria || '-'}</td><td>{t.cedula || '-'}</td><td>{t.valorada || '-'}</td><td>{t.serie || '-'}</td><td>{t.modulo || '-'}</td><td>{fmtDur(t.dur)}</td><td>{t.trans}</td></tr>)}</tbody></table></Pag>
      </Modal>}
    </div>
  );
}
