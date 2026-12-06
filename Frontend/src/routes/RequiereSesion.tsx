import { Navigate, Outlet, useLocation } from "react-router-dom";
import { DatosProvider } from "../store/DatosContext";
import { VentaEnCursoProvider } from "../store/VentaEnCurso";
import { useSesion } from "../store/Sesion";

/**
 * Todo lo que está adentro exige sesión: sin ella se va a /login (y al entrar se vuelve a donde se quería ir).
 * Los datos y la venta en curso viven acá adentro: al cerrar sesión se desmontan y no queda nada en memoria.
 */
export default function RequiereSesion() {
  const { sesion } = useSesion();
  const location = useLocation();
  if (sesion.estado === "cargando") {
    return <p role="status" className="grid min-h-screen place-items-center bg-fondo text-sm text-apagado">Cargando…</p>;
  }
  if (sesion.estado !== "activa") return <Navigate to="/login" replace state={{ desde: location.pathname + location.search }} />;
  return (
    <DatosProvider>
      <VentaEnCursoProvider>
        <Outlet />
      </VentaEnCursoProvider>
    </DatosProvider>
  );
}
