import Card from "../ui/Card";
import Chip from "../ui/Chip";
import Vacio from "../ui/Vacio";

export default function LowStockList({ alertas }: { alertas: { prenda: string; unidades: number }[] }) {
  return (
    <Card>
      <h2 className="mb-4 text-base font-semibold">Alertas de stock bajo</h2>
      {alertas.length === 0 ? (
        <Vacio>No hay alertas de stock.</Vacio>
      ) : (
        <ul>
          {alertas.map((s) => (
            <li key={s.prenda} className="flex items-center justify-between gap-3 border-t border-linea py-3 text-sm first:border-t-0">
              <span>{s.prenda}</span>
              <Chip tipo={s.unidades === 0 ? "error" : "aviso"}>{s.unidades} u.</Chip>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
