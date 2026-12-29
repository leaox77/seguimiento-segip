import { useState } from 'react';
import { useApp } from '../hooks.jsx';
import { TIPOS_PROD, DEPTOS } from '../lib/catalogo.js';
import { FORMATOS } from '../lib/formatos.js';
import { Encabezado, Chip, Tabla, Tabs, Aviso } from '../ui.jsx';

// Catalogo de referencia: tipos de produccion, departamentos y formatos de Excel.
export default function Catalogo() {
  const { base } = useApp();
  const [tab, setTab] = useState('tipos');
  const fuente = (t) => FORMATOS.filter((f) => f.grupo !== 'maestro' && ({ CI: [], LC: [], CIE: [], DUP_CI_DIG: ['dup_cedula_digital'], DUP_LC_DIG: ['dup_licencia_digital'], CERT_DIG: ['cert_digital'], CERT_DATOS: ['cert_datos'], BIOM_1: ['biometrizados'], BIOM_ACT: ['biometrizados'] }[t] || []).includes(f.id)).map((f) => f.nombre);
  return (
    <div>
      <Encabezado t="Catalogo" sub="Los tipos de produccion que maneja el sistema, los departamentos y los formatos de Excel." />
      <Tabs val={tab} set={setTab} op={[['tipos', 'Tipos de produccion'], ['deps', 'Departamentos'], ['formatos', 'Formatos de Excel']]} />
      <div className="tarjeta">
        {tab === 'tipos' && <Tabla por={20} filas={Object.entries(TIPOS_PROD)} clave={([k]) => k} cols={[['Codigo', ([k]) => <code>{k}</code>], ['Tipo', ([, t]) => <Chip t={t.nombre} c={t.color} />], ['Activo', ([k]) => (base.params.tiposActivos[k] !== false ? 'Si' : 'No')], ['Oficinas que lo tienen habilitado', ([k]) => base.oficinas.filter((o) => o.habilitados.includes(k)).length, 'n'], ['Se carga desde', ([k]) => <span className="mut">{fuente(k).join(', ') || 'Ingreso del operador o reporte por operador'}</span>]]} />}
        {tab === 'deps' && <Tabla por={20} filas={Object.entries(DEPTOS)} clave={([k]) => k} cols={[['Codigo', ([k]) => <code>{k}</code>], ['Departamento', ([, v]) => v], ['Oficinas', ([k]) => base.oficinas.filter((o) => o.dep === k && o.tipo === 'oficina').length, 'n'], ['Brigadas', ([k]) => base.oficinas.filter((o) => o.dep === k && o.tipo === 'brigada').length, 'n']]} />}
        {tab === 'formatos' && <><Aviso tipo="info">Estos son los reportes que "Cargar Excel" reconoce solo. El detalle de columnas esta en la misma pantalla.</Aviso><Tabla por={20} filas={FORMATOS} clave={(f) => f.id} cols={[['Formato', (f) => f.nombre], ['Tipo', (f) => ({ eda: 'EDA', operador: 'Por operador', nacional: 'Nacional', maestro: 'Lista maestra' }[f.grupo])], ['Descripcion', (f) => <span className="mut">{f.descripcion}</span>]]} /></>}
      </div>
    </div>
  );
}
