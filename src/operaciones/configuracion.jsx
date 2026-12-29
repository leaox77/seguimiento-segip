import { useState } from 'react';
import Parametros from '../pages/Parametros';
import ConfigOps from '../pages/Configuracion';
import { Tabs } from './ui';
import './ops.css';

// una sola entrada de menu para las dos configuraciones
export default function Configuraciones() {
  const [tab, setTab] = useState('produccion');
  return (
    <div>
      <Tabs val={tab} set={setTab} op={[['produccion', 'Produccion y documentos'], ['indicadores', 'Indicadores y metas']]} />
      {tab === 'produccion' ? <ConfigOps /> : <Parametros />}
    </div>
  );
}
