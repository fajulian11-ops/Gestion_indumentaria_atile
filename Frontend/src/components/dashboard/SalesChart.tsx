import Card from "../ui/Card";
import { pesos } from "../../utils/format";
import type { DatosDashboard } from "../../types";

export default function SalesChart({ ventas }: { ventas: DatosDashboard["ventasSemana"] }) {
  const maximo = Math.max(1, ...ventas.map((v) => v.monto));
  return (
    <Card>
      <h2 className="mb-4 text-base font-semibold">Ventas de los últimos 7 días</h2>
      <div role="img" aria-label="Gráfico de barras con las ventas de los últimos 7 días" className="flex h-45 items-end gap-3.5 pt-2">
        {ventas.map((d) => (
          <div key={d.dia} title={pesos(d.monto)} className="flex h-full flex-1 flex-col items-center justify-end gap-2 text-xs text-apagado">
            <div className={`w-full max-w-11 rounded-t-lg ${d.hoy ? "bg-bordo" : "bg-rosa"}`} style={{ height: `${Math.round((d.monto / maximo) * 100)}%` }} />
            {d.dia}
          </div>
        ))}
      </div>
    </Card>
  );
}
