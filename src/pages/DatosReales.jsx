import { useState } from 'react';
import { configurado, entrar, cargar } from '../lib/real';
import { Tabla, Modal, Chip, COL, Kpi } from '../operaciones/ui';
import '../operaciones/ops.css';

const COLOR = { COINCIDE: COL.verde, REVISAR: COL.naranja, 'SIN COINCIDENCIA': COL.gris, IGUAL: COL.verde, PARECIDA: COL.naranja, NUEVA: COL.rojo };
let guardado = null; // se mantiene al cambiar de pestaña; se pierde al recargar

export default function DatosReales() {
  const [datos, setDatos] = useState(guardado);
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [dep, setDep] = useState('');
  const [cruce, setCruce] = useState('');
  const [texto, setTexto] = useState('');
  const [ver, setVer] = useState(null);

  const ingresar = async (e) => {
    e.preventDefault(); setError(''); setOcupado(true);
    try {
      const d = await cargar(await entrar(correo, clave));
      guardado = d; setDatos(d); setClave('');
    } catch (x) { setError(x.message); } finally { setOcupado(false); }
  };

  if (!configurado) return <div className="card"><h2>Datos reales</h2><p>Falta configurar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en el archivo .env.local y reiniciar.</p></div>;
  if (!datos) return (
    <form className="card form" onSubmit={ingresar} style={{ maxWidth: 420 }}>
      <h2>Datos reales</h2>
      <p>Ingresa con una cuenta autorizada de la base de datos.</p>
      <label className="campo">Correo<input type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} required /></label>
      <label className="campo">Contraseña<input type="password" value={clave} onChange={(e) => setClave(e.target.value)} required /></label>
      {error && <p className="err">{error}</p>}
      <button className="btn" disabled={ocupado}>{ocupado ? 'Cargando…' : 'Ver datos'}</button>
    </form>
  );

  const persona = new Map(datos.personas.map((p) => [p.id, p]));
  const resp = (o) => persona.get(o.responsable_id);
  const estado = (o) => (resp(o) ? resp(o).cruce : 'SIN RESPONSABLE');
  const filas = datos.oficinas
    .filter((o) => (!dep || o.departamento === dep) && (!cruce || estado(o) === cruce) && (o.nombre + ' ' + (resp(o)?.nombre || '')).toLowerCase().includes(texto.toLowerCase()))
    .sort((a, b) => a.departamento.localeCompare(b.departamento) || a.nombre.localeCompare(b.nombre));
  const deps = [...new Set(datos.oficinas.map((o) => o.departamento))].sort();
  const equipos = ver ? datos.inventario.filter((i) => i.oficina_id === ver.id) : [];

  if (!datos.oficinas.length) return <div className="card"><h2>Sin datos</h2><p>La cuenta no está en real_acceso o todavía no ejecutaste el SQL de carga.</p></div>;
  return (
    <>
      <h1>Datos reales</h1>
      <div className="kpis">
        <Kpi t="Oficinas" v={filas.filter((o) => o.tipo !== 'EDA').length} />
        <Kpi t="Puntos EDA" v={filas.filter((o) => o.tipo === 'EDA').length} />
        <Kpi t="Operadores declarados" v={filas.reduce((s, o) => s + (o.operadores || 0), 0)} />
        <Kpi t="Responsables verificados" v={filas.filter((o) => estado(o) === 'COINCIDE').length} s="figuran como operadores" />
      </div>
      <div className="card" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <select value={dep} onChange={(e) => setDep(e.target.value)}><option value="">Todos los departamentos</option>{deps.map((d) => <option key={d}>{d}</option>)}</select>
        <select value={cruce} onChange={(e) => setCruce(e.target.value)}><option value="">Todo responsable</option>{['COINCIDE', 'REVISAR', 'SIN COINCIDENCIA', 'SIN RESPONSABLE'].map((d) => <option key={d}>{d}</option>)}</select>
        <input placeholder="Buscar oficina o responsable" value={texto} onChange={(e) => setTexto(e.target.value)} />
      </div>
      <div className="card">
        <Tabla filas={filas} cols={[
          ['Oficina', (o) => <button type="button" className="btn sec" onClick={() => setVer(o)}>{o.nombre}</button>],
          ['Departamento', (o) => o.departamento],
          ['Responsable', (o) => resp(o)?.nombre || '—'],
          ['Operador', (o) => <Chip t={estado(o)} c={COLOR[estado(o)] || COL.gris} />],
          ['Operadores', (o) => o.operadores ?? '—'],
          ['Servicios', (o) => o.servicios.join(', ') || '—'],
          ['Catálogo', (o) => <Chip t={o.catalogo_estado} c={COLOR[o.catalogo_estado]} />],
        ]} />
      </div>
      <Modal abierto={!!ver} titulo={ver?.nombre || ''} onCerrar={() => setVer(null)} ancho={680}>
        {ver && (<>
          <p><b>{ver.tipo}</b> · {ver.municipio}, {ver.departamento}<br />{ver.direccion}</p>
          <p><b>Responsable:</b> {resp(ver)?.nombre || 'Sin responsable'}<br />
            <b>En los reportes:</b> {resp(ver)?.nombre_en_reportes || 'no aparece'}{resp(ver)?.oficina_en_reportes ? ` (${resp(ver).oficina_en_reportes})` : ''}<br />
            <b>Teléfono:</b> {ver.telefono || '—'} · <b>Cisco:</b> {ver.cisco || '—'} · <b>Mesas:</b> {ver.mesas_texto || '—'}</p>
          <p><b>Catálogo anterior:</b> {ver.catalogo_nombre || 'no existía'}</p>
          {ver.observaciones && <p><b>Observaciones:</b> {ver.observaciones}</p>}
          <Tabla por={20} filas={equipos} vacio="Sin equipos registrados" cols={[['Equipo', (i) => i.equipo], ['Cantidad', (i) => i.cantidad ?? i.texto_original ?? '—'], ['Marca', (i) => i.marca || '—']]} />
        </>)}
      </Modal>
    </>
  );
}
