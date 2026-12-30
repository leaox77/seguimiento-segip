import Eda from './pages/Eda';
import Parametros from './pages/Parametros';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './lib/auth';
import Layout from './components/Layout';
import Login from './pages/Login';
import Panel from './pages/Panel';
import Oficinas from './pages/Oficinas';
import Historico from "./pages/Historico";
import Catalogo from './pages/Catalogo';
import CargarExcel from "./pages/Cargar";
import DetalleOficina from './pages/DetalleOficina';
import OpsProduccion from './pages/Ingresos';
import OpsRed from './pages/Mapa';
import OpsPersonal from './pages/Personal';
import OpsBrigadas from './pages/Brigadas';
import OpsConfigOps from './operaciones/configuracion';
import Operadores from './pages/Operadores';
import OperadorDetalle from './pages/OperadorDetalle';
import DatosReales from './pages/DatosReales';
export default function App() {
  return (
    <AuthProvider><HashRouter><Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Layout />}>
        <Route path="/panel" element={<Panel />} />
        <Route path="/oficinas" element={<Oficinas />} />
        <Route path="/oficinas/:id" element={<DetalleOficina />} />
        <Route path="/produccion-diaria" element={<OpsProduccion />} />
        <Route path="/red" element={<OpsRed />} />
        <Route path="/red/:id" element={<OpsRed />} />
        <Route path="/personal" element={<OpsPersonal />} />
        <Route path="/brigadas" element={<OpsBrigadas />} />
        <Route path="/config-ops" element={<OpsConfigOps />} />
        <Route path="/operadores" element={<Operadores />} />
        <Route path="/operadores/:id" element={<OperadorDetalle />} />
        <Route path="/datos-reales" element={<DatosReales />} />
        <Route path="/eda" element={<Eda />} />
        <Route path="/historico" element={<Historico />} />
        <Route path="/cargar" element={<CargarExcel />} />
        <Route path="/catalogo" element={<Catalogo />} /><Route path="/parametros" element={<Parametros />} />
        <Route path="/mi-dia" element={<OperadorDetalle propio />} />
      </Route>
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes></HashRouter></AuthProvider>
  );
}
