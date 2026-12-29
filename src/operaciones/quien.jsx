import { actorActual, PUESTOS } from './store';
import { ROLES } from '../lib/auth';

// quien inicio sesion, para la barra superior
export default function QuienOps({ rol }) {
  const pf = actorActual();
  if (!pf) return <span className="quien"><i className="av">{String(ROLES[rol] || rol)[0]}</i><span className="rol">{ROLES[rol]}</span></span>;
  const n = pf.persona.nombre;
  return <span className="quien" title={PUESTOS[pf.puesto]}><i className="av">{n[0]}</i><span className="rol">{n} - {PUESTOS[pf.puesto]}</span></span>;
}
