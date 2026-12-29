// Quien puede hacer que. La sesion es { personaId, nombre, puesto, rol, dep, oficinaId }.
// El rol sale del puesto (catalogo editable en Personal > Puestos y roles).
export const ACCIONES = {
  'operadores.editar': ['nacional', 'departamental'],       // crear, editar y eliminar operadores
  'oficinas.editar': ['nacional', 'departamental'],
  'personal.editar': ['nacional', 'departamental'],
  'memorandos.subir': ['nacional', 'departamental'],
  'excel.cargar': ['nacional', 'departamental'],
  'ingreso.otros': ['nacional', 'departamental', 'oficina'], // registrar produccion de otra persona
  'ingreso.propio': ['operador'],
  'config.editar': ['nacional'],
  'puestos.editar': ['nacional'],
  'datos.reiniciar': ['nacional'],
};

export const puede = (sesion, accion) => !!sesion && (ACCIONES[accion] || []).includes(sesion.rol);

// el departamental solo toca lo de su departamento (el nacional, todo)
export function puedeEnDep(sesion, accion, dep) {
  if (!puede(sesion, accion)) return false;
  return sesion.rol === 'nacional' || !dep || sesion.dep === dep;
}

// que oficinas ve cada rol
export function oficinasVisibles(sesion, oficinas) {
  if (!sesion) return [];
  if (sesion.rol === 'departamental') return oficinas.filter((o) => o.dep === sesion.dep);
  if (sesion.rol === 'oficina' || sesion.rol === 'operador') return oficinas.filter((o) => o.id === sesion.oficinaId);
  return oficinas;
}

export function crearSesion(persona, asignacion, puesto) {
  return { personaId: persona.id, nombre: persona.nombre, puesto: asignacion.puesto, puestoNombre: puesto ? puesto.nombre : asignacion.puesto, rol: puesto ? puesto.rol : 'consulta', dep: asignacion.dep || null, oficinaId: asignacion.oficina_id || null };
}
