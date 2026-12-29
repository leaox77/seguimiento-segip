// Une los almacenes de la app (operaciones, EDA y parametros) con Supabase.
import { supa, leerTodo, enviar } from './nube.js';
import { nuevoId } from './modoDatos.js';
import { st, suscribir, hidratar, estadoInicial } from '../operaciones/store.js';
import { getEDA, alCambiarEDA, hidratarEDA, claveEDA } from './eda.js';
import { getParams, alCambiar, hidratarParametros } from './parametros.js';

function aTablas() {
  const s = st(), e = getEDA();
  s.nacional.forEach((n) => { if (!n.id) n.id = nuevoId(); });
  return {
    oficinas: s.oficinas, personas: s.personas, brigadas: s.brigadas, asignaciones: s.asignaciones,
    produccion: s.produccion, memorandos: s.memorandos, nacional: s.nacional,
    eda_emisiones: e.tx.map((t) => ({ ...t, clave: claveEDA(t) })),
    eda_cargas: e.cargas.map((c) => ({ ...c, clave: c.clave || c.fecha })),
    configuracion: [{ clave: 'operaciones', valor: s.params }, { clave: 'indicadores', valor: getParams() }],
  };
}

export async function conectar(avisar) {
  const db = supa();
  const { datos, fotos } = await leerTodo(db);
  const conf = Object.fromEntries(datos.configuracion.map((c) => [c.clave, c.valor]));
  const vacia = !datos.oficinas.length;
  hidratar(vacia ? estadoInicial() : { oficinas: datos.oficinas, personas: datos.personas, brigadas: datos.brigadas, asignaciones: datos.asignaciones, produccion: datos.produccion, memorandos: datos.memorandos, nacional: datos.nacional, params: conf.operaciones || {} });
  hidratarEDA({ tx: datos.eda_emisiones, cargas: datos.eda_cargas });
  hidratarParametros(conf.indicadores);

  let ocupado = false, pendiente = false;
  const sincronizar = async () => {
    if (ocupado) { pendiente = true; return; }
    ocupado = true;
    try { do { pendiente = false; await enviar(db, fotos, aTablas()); } while (pendiente); avisar(''); }
    catch (e) { avisar('No se pudo guardar en el servidor: ' + e.message); }
    ocupado = false;
  };
  let reloj = null;
  const programar = () => { clearTimeout(reloj); reloj = setTimeout(sincronizar, 400); };
  suscribir(programar); alCambiarEDA(programar); alCambiar(programar);
  window.addEventListener('beforeunload', (ev) => { if (ocupado || pendiente) ev.preventDefault(); });
  if (vacia) await sincronizar(); // primera vez: sube el catalogo de oficinas
}
