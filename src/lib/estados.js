// Estados de una asignación (tarea ↔ empleado) y reglas de cambio.
export const E = {
  COLA: 'EN_COLA',
  ENVIADA: 'ENVIADA',
  RECEPCIONADA: 'RECEPCIONADA',
  PROGRESO: 'EN_PROGRESO',
  PAUSADA: 'PAUSADA',
  TERMINADA: 'TERMINADA',
  APROBADA: 'APROBADA',
  DEVUELTA: 'DEVUELTA',
  REASIGNADA: 'REASIGNADA',
  CANCELADA: 'CANCELADA',
};

export const PRIORIDADES = ['BAJA', 'MEDIA', 'ALTA', 'URGENTE'];

// A qué estados se puede pasar desde cada estado.
export const TRANSICIONES = {
  [E.ENVIADA]: [E.RECEPCIONADA, E.CANCELADA, E.REASIGNADA],
  [E.RECEPCIONADA]: [E.PROGRESO, E.CANCELADA, E.REASIGNADA],
  [E.PROGRESO]: [E.PAUSADA, E.TERMINADA, E.CANCELADA, E.REASIGNADA],
  [E.PAUSADA]: [E.PROGRESO, E.CANCELADA, E.REASIGNADA],
  [E.TERMINADA]: [E.APROBADA, E.DEVUELTA],
  [E.DEVUELTA]: [E.PROGRESO, E.CANCELADA, E.REASIGNADA],
  [E.APROBADA]: [],
  [E.REASIGNADA]: [],
  [E.CANCELADA]: [],
};

export const FINALES = [E.APROBADA, E.REASIGNADA, E.CANCELADA];

export const puedePasar = (de, a) => (TRANSICIONES[de] || []).includes(a);
export const esFinal = (estado) => FINALES.includes(estado);
