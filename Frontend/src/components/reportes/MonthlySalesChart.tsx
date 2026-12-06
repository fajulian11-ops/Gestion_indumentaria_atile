import Card from "../ui/Card";
import { millones } from "../../utils/format";
import type { DatosReportes } from "../../types";

export default function MonthlySalesChart({ meses }: { meses: DatosReportes["ventasPorMes"] }) {
  const maximo = Math.max(1, ...meses.map((m) => m.monto));
  return (
    <Card>
      <h2 className="mb-4 text-base font-semibold">Ventas por mes</h2>
      <div role="img" aria-label="Gráfico de barras con las ventas de los últimos meses" className="flex h-55 items-end gap-3.5 pt-2">
        {meses.map((m) => (
          <div key={m.mes} className="flex h-full flex-1 flex-col items-center justify-end gap-2 text-xs text-apagado">
            <span>{millones(m.monto)}</span>
            <div className={`w-full max-w-11 rounded-t-lg ${m.actual ? "bg-bordo" : "bg-rosa"}`} style={{ height: `${Math.round((m.monto / maximo) * 100)}%` }} />
            {m.mes}
          </div>
        ))}
      </div>
    </Card>
  );
}
