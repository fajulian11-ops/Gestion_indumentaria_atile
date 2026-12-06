import Card from "../ui/Card";
import HorizontalBar from "../ui/HorizontalBar";
import { unidades } from "../../utils/format";
import type { DatosReportes } from "../../types";

export default function TopProducts({ productos }: { productos: DatosReportes["masVendidos"] }) {
  const maximo = Math.max(1, ...productos.map((p) => p.unidades));
  return (
    <Card>
      <h2 className="mb-4 text-base font-semibold">Productos más vendidos</h2>
      {productos.map((p) => (
        <HorizontalBar key={p.etiqueta} etiqueta={p.etiqueta} porcentaje={Math.round((p.unidades / maximo) * 100)} valor={unidades(p.unidades)} />
      ))}
    </Card>
  );
}
