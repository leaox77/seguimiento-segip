import { useState } from 'react';
import { useApp, useAccion } from '../hooks.jsx';
import { guardarParams } from '../lib/servicios.js';
import { PARAMS_BASE, TIPOS_PROD, CLAVES_TIPOS } from '../lib/catalogo.js';
import { NOM_DIA } from '../lib/util.js';
import { Encabezado, Tabs, Aviso, Chip, COL } from '../ui.jsx';

// Las dos configuraciones del sistema, ordenadas por tema. Los cambios no se aplican hasta guardar.
export default function Configuracion() {
  const { base } = useApp();
  const [tab, setTab] = useState('metas');
  const [p, setP] = useState(base.params);
  const [ejecutar, ocupado] = useAccion();
  const sucio = JSON.stringify(p) !== JSON.stringify(base.params);
  const set = (k, v) => setP((x) => ({ ...x, [k]: v }));
  const errores = [];
  if (!(Number(p.metaOperador) > 0)) errores.push('La meta por operador debe ser mayor que cero.');
  if (!(Number(p.umbralCumple) > Number(p.umbralParcial))) errores.push('El umbral de "Cumple" debe ser mayor que el de "Parcial".');
  if (!p.diasLaborables.length) errores.push('Elige al menos un dia laborable.');
  if (!CLAVES_TIPOS.some((t) => p.tiposActivos[t] !== false)) errores.push('Deja al menos un tipo de produccion activo.');
  const guardar = () => ejecutar(() => guardarParams({ ...p, metaOperador: Number(p.metaOperador), umbralCumple: Number(p.umbralCumple), umbralParcial: Number(p.umbralParcial) }), 'Configuracion guardada');
  return (
    <div>
      <Encabezado t="Configuracion" sub="Metas, dias laborables y avisos. Se aplican a todo el sistema cuando guardas." />
      <Tabs val={tab} set={setTab} op={[['metas', 'Produccion y metas'], ['operacion', 'Ingreso y alertas']]} />
      {tab === 'metas' ? (
        <>
          <div className="tarjeta"><h3>Meta diaria por operador</h3><p className="sub">Con esta meta se calcula si un operador cumple, cumple en parte o esta bajo.</p>
            <div className="form"><label>Meta (documentos por dia)<input type="number" min="1" value={p.metaOperador} onChange={(e) => set('metaOperador', e.target.value)} /></label>
              <label>"Cumple" desde (%)<input type="number" value={p.umbralCumple} onChange={(e) => set('umbralCumple', e.target.value)} /></label>
              <label>"Parcial" desde (%)<input type="number" value={p.umbralParcial} onChange={(e) => set('umbralParcial', e.target.value)} /></label></div>
            <p className="mut">Resultado: <Chip t={'Cumple ' + p.umbralCumple + '% o mas'} c={COL.verde} /> <Chip t={'Parcial ' + p.umbralParcial + '% a ' + (p.umbralCumple - 1) + '%'} c={COL.naranja} /> <Chip t={'Bajo menos de ' + p.umbralParcial + '%'} c={COL.rojo} /></p></div>
          <div className="tarjeta"><h3>Tipos de produccion activos</h3><p className="sub">Los que apagues dejan de aparecer en los ingresos y en los cuadros (lo ya guardado se conserva).</p>
            <div className="acciones">{CLAVES_TIPOS.map((t) => <label key={t} className="fila"><input type="checkbox" checked={p.tiposActivos[t] !== false} onChange={(e) => set('tiposActivos', { ...p.tiposActivos, [t]: e.target.checked })} /><Chip t={TIPOS_PROD[t].corto} c={TIPOS_PROD[t].color} /></label>)}</div></div>
        </>
      ) : (
        <>
          <div className="tarjeta"><h3>Dias laborables</h3><p className="sub">Los dias que no marques no cuentan como "produccion en cero".</p>
            <div className="acciones">{[1, 2, 3, 4, 5, 6, 0].map((d) => <label key={d} className="fila"><input type="checkbox" checked={p.diasLaborables.includes(d)} onChange={(e) => set('diasLaborables', e.target.checked ? [...p.diasLaborables, d] : p.diasLaborables.filter((x) => x !== d))} />{NOM_DIA[d]}</label>)}</div></div>
          <div className="tarjeta"><h3>Fecha que se asume al ingresar o cargar</h3><p className="sub">Cuando abres una pantalla de produccion o subes un Excel sin fecha.</p>
            <div className="acciones"><label className="fila"><input type="radio" checked={p.ingresoPorDefecto === 'ayer'} onChange={() => set('ingresoPorDefecto', 'ayer')} />Ayer (recomendado: el dia ya esta completo)</label><label className="fila"><input type="radio" checked={p.ingresoPorDefecto === 'hoy'} onChange={() => set('ingresoPorDefecto', 'hoy')} />Hoy</label></div></div>
          <div className="tarjeta"><h3>Alerta de produccion en cero</h3><label className="fila"><input type="checkbox" checked={p.alertaCero} onChange={(e) => set('alertaCero', e.target.checked)} />Avisar en el panel cuando una oficina, brigada u operador no tiene produccion</label></div>
        </>
      )}
      {errores.map((e) => <Aviso key={e} tipo="error">{e}</Aviso>)}
      <div className="tarjeta" style={{ position: 'sticky', bottom: 10, display: 'flex', gap: 10, alignItems: 'center', background: sucio ? '#fff8ec' : '#fff' }}>
        <span style={{ marginRight: 'auto' }}>{sucio ? <b>Tienes cambios sin guardar</b> : 'Sin cambios'}</span>
        <button className="sec" onClick={() => setP({ ...PARAMS_BASE })}>Valores de fabrica</button>
        <button className="sec" disabled={!sucio} onClick={() => setP(base.params)}>Descartar</button>
        <button disabled={!sucio || ocupado || errores.length > 0} onClick={guardar}>Guardar</button>
      </div>
    </div>
  );
}
