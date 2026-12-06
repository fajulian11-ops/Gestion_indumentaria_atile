import { BrowserRouter, Route, Routes } from "react-router-dom";
import MainLayout from "../layouts/MainLayout";
import Dashboard from "../pages/Dashboard/Dashboard";
import Productos from "../pages/Productos/Productos";
import Configuracion from "../pages/Configuracion/Configuracion";
import Costos from "../pages/Costos/Costos";
import Ventas from "../pages/Ventas/Ventas";
import Devoluciones from "../pages/Ventas/Devoluciones";
import Retiros from "../pages/Retiros/Retiros";
import Reportes from "../pages/Reportes/Reportes";
import Historial from "../pages/Historial/Historial";
import ComprasLayout from "../pages/Compras/ComprasLayout";
import NuevaCompra from "../pages/Compras/NuevaCompra";
import Lotes from "../pages/Compras/Lotes";
import Proveedores from "../pages/Compras/Proveedores";
import NotFound from "../pages/Errors/NotFound";
import Login from "../pages/Login/Login";
import RequiereSesion from "./RequiereSesion";

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="login" element={<Login />} />
        <Route element={<RequiereSesion />}>
          <Route element={<MainLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="productos" element={<Productos />} />
            <Route path="configuracion" element={<Configuracion />} />
            <Route path="costos" element={<Costos />} />
            <Route path="historial" element={<Historial />} />
            <Route path="reportes" element={<Reportes />} />
            <Route path="ventas" element={<Ventas />} />
            <Route path="ventas/devoluciones" element={<Devoluciones />} />
            <Route path="retiros" element={<Retiros />} />
            <Route path="compras" element={<ComprasLayout />}>
              <Route index element={<NuevaCompra />} />
              <Route path="lotes" element={<Lotes />} />
              <Route path="proveedores" element={<Proveedores />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
