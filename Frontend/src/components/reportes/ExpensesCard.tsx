import Card from "../ui/Card";
import { pesos } from "../../utils/format";
import type { DatosReportes } from "../../types";

export default function ExpensesCard({ gastos }: { gastos: DatosReportes["gastos"] }) {
  const fila = "flex items-center justify-between gap-3 border-t border-linea py-3 text-sm first:border-t-0";
  return (
    <Card>
      <h2 className="mb-4 text-base font-semibold">Compras y encomiendas</h2>
      {gastos.map((g) => (
        <div key={g.etiqueta} className={fila}><span>{g.etiqueta}</span><b>{pesos(g.monto)}</b></div>
      ))}
      <div className={fila}><span>Total gastado</span><b>{pesos(gastos.reduce((s, g) => s + g.monto, 0))}</b></div>
    </Card>
  );
}
