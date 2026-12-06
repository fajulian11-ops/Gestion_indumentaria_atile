import { Outlet } from "react-router-dom";
import Aviso from "../components/ui/Aviso";
import Button from "../components/ui/Button";
import Sidebar from "../components/layout/Sidebar";
import { useDatos } from "../store/DatosContext";
import { modoDemo } from "../services/http";

export default function MainLayout() {
  const { errorCarga, cargandoInicial, recargar } = useDatos();
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Sidebar />
      <main className="min-w-0 flex-1 p-5 md:px-6 md:py-8 lg:px-10">
        {modoDemo && (
          <Aviso tipo="aviso" className="mb-5">
            Modo demostración: los datos son de ejemplo y el servidor no está conectado, por eso los cambios no se guardan.
          </Aviso>
        )}
        {errorCarga && (
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <Aviso tipo="error" className="flex-1">{errorCarga}</Aviso>
            <Button variante="secundario" onClick={() => void recargar()}>Reintentar</Button>
          </div>
        )}
        {cargandoInicial ? <p role="status" className="py-8 text-sm text-apagado">Cargando datos…</p> : <Outlet />}
      </main>
    </div>
  );
}
