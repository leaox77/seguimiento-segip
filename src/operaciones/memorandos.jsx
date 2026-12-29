import { useState } from 'react';
import { memorandosDe, agregarMemorando, hoy } from './store';
import { guardarArchivo, verArchivo } from '../lib/archivos';
import { useOps, Modal, Chip, COL, Tabla } from './ui';

export default function Memorandos({ personaId, edita }) {
  useOps();
  const [f, setF] = useState(null);
  const [err, setErr] = useState('');
  const guardar = async () => {
    if (!f.nro.trim() || !f.archivo) return setErr('Escribe el numero y elige el archivo');
    const clave = 'memo_' + personaId + '_' + Date.now();
    try { await guardarArchivo(clave, f.archivo); } catch { return setErr('No se pudo guardar el archivo'); }
    agregarMemorando(personaId, { nro: f.nro.trim(), fecha: f.fecha, detalle: f.detalle.trim(), archivo: f.archivo.name, clave });
    setF(null);
  };
  return (
    <div className="ops-card">
      <b>Memorandum de asignacion</b>
      <Tabla filas={memorandosDe(personaId)} vacio="Sin memorandum registrado" cols={[
        ['Numero', (m) => m.nro], ['Fecha', (m) => m.fecha], ['Detalle', (m) => m.detalle || '-'],
        ['Estado', (m) => <Chip t={m.vigente ? 'Vigente' : 'No vigente'} c={m.vigente ? COL.verde : COL.gris} />],
        ['Archivo', (m) => <button className="ops-link" onClick={() => verArchivo(m.clave)}>{m.archivo}</button>],
      ]} />
      {edita && <button className="btn" style={{ marginTop: 8 }} onClick={() => { setErr(''); setF({ nro: '', fecha: hoy(), detalle: '', archivo: null }); }}>Subir memorandum</button>}
      <Modal abierto={!!f} titulo="Subir memorandum" ancho={480} onCerrar={() => setF(null)} pie={<><button className="btn sec" onClick={() => setF(null)}>Cancelar</button><button className="btn" onClick={guardar}>Guardar como vigente</button></>}>
        {f && <div className="ops-form">
          <label>Numero<input value={f.nro} onChange={(e) => setF({ ...f, nro: e.target.value })} /></label>
          <label>Fecha<input type="date" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></label>
          <label className="ancho">Detalle (puesto u oficina de destino)<input value={f.detalle} onChange={(e) => setF({ ...f, detalle: e.target.value })} /></label>
          <label className="ancho">Archivo (PDF, escaneado o Word)<input type="file" accept=".pdf,.doc,.docx,image/*" onChange={(e) => setF({ ...f, archivo: e.target.files[0] })} /></label>
          {err && <p className="ops-msg err">{err}</p>}
          <p className="ops-mut ancho">El memorandum anterior queda como "No vigente".</p>
        </div>}
      </Modal>
    </div>
  );
}
