import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { oficinas, oficina, encargadoDe, operadoresDe, direccionVigente, quienTrabajo, st, hoy, sumarDias, puede, totalReg, comisionadosDe, brigadas, nombreDe, PUESTOS, filtrarOficinas, paises } from '../operaciones/store';
import { DEPTOS } from '../operaciones/catalogo';
import MapaOps from '../operaciones/mapa';
import EditarOficina from '../operaciones/editarOficina';
import { useOps, useActor, conActor, Chip, COL, Kpi, Desplegable, Tabla, Encabezado, FiltroAmbito, useFiltro, ambitoDe } from '../operaciones/ui';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const prodAyer = (id) => st().produccion.filter((r) => r.oficinaId === id && r.fecha === sumarDias(hoy(), -1)).reduce((a, r) => a + totalReg(r), 0);

function Ficha({ o, pf }) {
  const enc = encargadoDe(o.id);
  const ops = operadoresDe(o.id);
  const hist = quienTrabajo({ desde: sumarDias(hoy(), -365), hasta: hoy(), oficinaId: o.id });
  const encargados = hist.filter((a) => a.puesto === 'resp_oficina');
  const com = st().asignaciones.filter((a) => a.puesto === 'comision_brigada' && a.oficinaId === o.id && a.desde <= hoy() && a.hasta >= hoy());
  const ayer = prodAyer(o.id);
  const edita = puede(pf, 'editarOficina') && pf.oficinaIds.includes(o.id);
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="ops-card">
      <h2 style={{ margin: '0 0 4px' }}>{o.nombre}</h2>
      <p className="ops-mut">{o.pais === 'Bolivia' ? DEPTOS[o.dep] + ', Bolivia' : o.pais} {o.principal && <Chip t="principal" />} {o.extranjeria && <Chip t="atiende extranjeria" c={COL.morado} />}</p>
      <div className="ops-kpis">
        <Kpi t="Encargado de oficina" v={<span style={{ fontSize: 15 }}>{enc ? enc.nombre : 'Sin encargado'}</span>} c={enc ? COL.verde : COL.rojo} />
        <Kpi t="Operadores hoy" v={ops.length} s={com.length ? com.length + ' comisionado(s) a brigada' : ''} />
        <Kpi t="Produccion de ayer" v={ayer} s={ayer ? '' : 'sin produccion'} c={ayer ? COL.verde : COL.rojo} />
      </div>
      <p><b>Direccion vigente:</b> {direccionVigente(o)}</p>
        {edita && <button className="btn" style={{ marginTop: 10 }} onClick={() => setAbierto(true)}>Editar oficina</button>}
        {abierto && <EditarOficina oficina={o} por={pf.persona.nombre + ' (' + PUESTOS[pf.puesto] + ')'} onCerrar={() => setAbierto(false)} />}
      <Desplegable titulo="Direccion y ubicacion" resumen={o.direcciones.length + ' direccion(es) registradas'}>
        <Tabla filas={[...o.direcciones].reverse()} cols={[['Direccion', (d) => d.direccion], ['Desde', (d) => d.desde], ['Hasta', (d) => d.hasta || 'vigente'], ['Registrado por', (d) => d.por]]} />
      </Desplegable>
      <Desplegable titulo="Encargados de la oficina en el tiempo" resumen={encargados.length + ' en el ultimo ano'}>
        <Tabla filas={encargados} cols={[['Encargado', (a) => a.persona.nombre], ['Desde', (a) => a.desde], ['Hasta', (a) => a.hasta || 'vigente']]} />
      </Desplegable>
      <Desplegable titulo="Quien trabajo aqui (ultimo ano)" resumen={hist.length + ' periodos'}>
        <Tabla por={12} filas={hist} cols={[['Persona', (a) => a.persona.nombre], ['Puesto', (a) => PUESTOS[a.puesto] || 'Comision a brigada'], ['Desde', (a) => a.desde], ['Hasta', (a) => a.hasta || 'vigente'], ['Nota', (a) => a.brigada ? a.brigada.nombre : a.motivo || '']]} />
      </Desplegable>
      <Desplegable titulo="Operadores de hoy" resumen={ops.map((p) => p.nombre.split(' ')[0]).join(', ')}>
        {ops.map((p) => <div key={p.id}>{p.nombre} {com.some((c) => c.personaId === p.id) && <Chip t={'en brigada: ' + (brigadas().find((b) => b.id === com.find((c) => c.personaId === p.id).brigadaId) || {}).nombre} c={COL.naranja} />}</div>)}
      </Desplegable>
    </div>
  );
}

function Red() {
  useOps();
  const { pf } = useActor();
  const { id } = useParams();
  const nav = useNavigate();
  const [f, set] = useFiltro({ q: '' });
  if (!pf) return null;
  const amb = ambitoDe(pf, f);
  const lista = filtrarOficinas(amb).filter((o) => !f.q || (o.nombre + ' ' + direccionVigente(o)).toLowerCase().includes(f.q.toLowerCase()));
  const sel = id ? oficina(Number(id)) : null;
  const puntos = lista.filter((o) => Number.isFinite(o.lat)).map((o) => { const n = prodAyer(o.id); const enc = encargadoDe(o.id); return { id: o.id, lat: o.lat, lng: o.lng, color: n ? COL.verde : COL.rojo, radio: sel && sel.id === o.id ? 11 : 7, popup: '<b>' + esc(o.nombre) + '</b><br>' + esc(direccionVigente(o)) + '<br>Encargado: ' + esc(enc ? enc.nombre : '-') + '<br>Produccion de ayer: ' + n + '<br><a href="#/red/' + o.id + '">ver ficha</a>' }; });
  brigadas().filter((b) => b.estado === 'Activa' && b.lat && (!amb.dep || b.dep === amb.dep) && amb.ambito !== 'exterior').forEach((b) => puntos.push({ id: 'b' + b.id, lat: b.lat, lng: b.lng, color: COL.naranja, radio: 9, popup: '<b>Brigada: ' + esc(b.nombre) + '</b><br>' + esc(b.lugar) + '<br>' + b.desde + ' a ' + b.hasta + '<br>' + comisionadosDe(b.id).map((c) => esc(nombreDe(c.personaId))).join(', ') }));
  const foco = sel && Number.isFinite(sel.lat) ? { punto: [sel.lat, sel.lng], dep: sel.dep } : f.oficinaId && Number.isFinite(oficina(f.oficinaId).lat) ? { punto: [oficina(f.oficinaId).lat, oficina(f.oficinaId).lng] } : f.dep && f.dep !== 'EXT' ? { dep: f.dep } : f.pais ? { pais: f.pais } : f.ambito === 'exterior' ? { bounds: lista.filter((o) => Number.isFinite(o.lat)).map((o) => [o.lat, o.lng]) } : !pf.nacional && lista.length ? { bounds: lista.filter((o) => Number.isFinite(o.lat)).map((o) => [o.lat, o.lng]), dep: pf.dep } : null;
  return (
    <div>
      <Encabezado t="Oficinas y mapa" sub="Los departamentos de Bolivia y los paises con oficinas estan marcados en azul. Elige un departamento, pais u oficina para acercarte hasta la direccion exacta." />
      <FiltroAmbito f={f} set={(k, v) => { set(k, v); if (id) nav('/red'); }} oficinas={oficinas().filter((o) => !amb.ids || amb.ids.includes(o.id))} sinFechas>
        <label>Buscar<input value={f.q} onChange={(e) => set('q', e.target.value)} placeholder="nombre o direccion" /></label>
      </FiltroAmbito>
      <MapaOps puntos={puntos} foco={foco} paisesResaltados={paises().filter((p) => p !== 'Bolivia')} onDep={(d) => { if (d) { set('ambito', 'nacional'); set('dep', d); if (id) nav('/red'); } }} />
      <p className="ops-mut">Color del punto: verde subio produccion ayer, rojo produccion en cero. Naranja grande: brigada activa. Coordenadas aproximadas hasta que cada oficina registre la suya.</p>
      {sel && <Ficha o={sel} pf={pf} />}
      <Desplegable titulo="Lista de oficinas" resumen={lista.length + ' oficinas'} inicial={!sel}>
        <Tabla por={15} filas={lista} clave={(o) => o.id} cols={[
          ['Oficina', (o) => <button className="ops-link" onClick={() => nav('/red/' + o.id)}>{o.nombre}</button>],
          ['Lugar', (o) => o.pais === 'Bolivia' ? DEPTOS[o.dep] : o.pais],
          ['Direccion', (o) => direccionVigente(o)],
          ['Encargado', (o) => (encargadoDe(o.id) || {}).nombre || <Chip t="sin encargado" c={COL.rojo} />],
          ['Operadores', (o) => operadoresDe(o.id).length],
          ['Ayer', (o) => { const n = prodAyer(o.id); return n ? n : <Chip t="en cero" c={COL.rojo} />; }],
        ]} />
      </Desplegable>
    </div>
  );
}
export default conActor(Red, 'red');
