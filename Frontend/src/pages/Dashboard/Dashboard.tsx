import { useNavigate } from "react-router-dom";
import Aviso from "../../components/ui/Aviso";
import Button from "../../components/ui/Button";
import KpiCard from "../../components/ui/KpiCard";
import SalesChart from "../../components/dashboard/SalesChart";
import LowStockList from "../../components/dashboard/LowStockList";
import RecentMovements from "../../components/dashboard/RecentMovements";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";
import { useDatos } from "../../store/DatosContext";
import { pesos, unidades } from "../../utils/format";

export default function Dashboard() {
  const navigate = useNavigate();
  const { errorCarga } = useDatos();
  const { datos, error, cargando } = useApi(api.dashboard);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight">Dashboard</h1>
          <p className="mt-1 text-xs text-apagado">Resumen del negocio</p>
        </div>
        <Button onClick={() => navigate("/ventas")}>Registrar venta</Button>
      </header>

      {/* Si el servidor no responde, el aviso general ya está arriba: no se repite. */}
      {error && !errorCarga && <Aviso tipo="error">{error}</Aviso>}
      {cargando && !datos && <p role="status" className="text-sm text-apagado">Cargando resumen…</p>}

      {datos && (
        <>
          <section aria-label="Indicadores" className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(min(210px,100%),1fr))] gap-4">
            {datos.indicadores.map((i) => (
              <KpiCard key={i.etiqueta} etiqueta={i.etiqueta} valor={i.formato === "pesos" ? pesos(i.valor) : unidades(i.valor)} detalle={i.detalle} destacado={i.destacado} />
            ))}
          </section>

          <section className="grid grid-cols-[repeat(auto-fit,minmax(min(340px,100%),1fr))] gap-4">
            <SalesChart ventas={datos.ventasSemana} />
            <LowStockList alertas={datos.alertasStock} />
          </section>

          <RecentMovements registros={datos.ultimosMovimientos} />
        </>
      )}
    </div>
  );
}
