import Chip from "../ui/Chip";
import Foto from "../ui/Foto";
import { pesos } from "../../utils/format";
import type { Producto } from "../../types";

type Props = { producto: Producto; seleccionado: boolean; onSeleccionar: () => void };

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export default function ProductCard({ producto, seleccionado, onSeleccionar }: Props) {
  const talles = new Set(producto.variantes.map((v) => v.talle)).size;
  const colores = new Set(producto.variantes.map((v) => v.color)).size;
  const alerta = producto.variantes.some((v) => v.estado !== "normal");
  return (
    <button
      type="button"
      aria-pressed={seleccionado}
      onClick={onSeleccionar}
      className={`flex cursor-pointer flex-col gap-2.5 rounded-2xl border bg-white p-3.5 text-left ${
        seleccionado ? "border-bordo ring-2 ring-[#e8cbd5]" : "border-borde hover:border-rosa"
      }`}
    >
      <Foto src={producto.foto} className="h-32.5 w-full" />
      <div>
        <div className="text-[15px] font-semibold">{producto.nombre}</div>
        <div className="mt-0.5 text-xs text-apagado">
          {producto.categoria} · {plural(talles, "talle", "talles")} · {plural(colores, "color", "colores")}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className="whitespace-nowrap font-bold">{producto.precio > 0 ? pesos(producto.precio) : "Sin precio"}</span>
        {alerta && <Chip tipo="aviso">Stock bajo</Chip>}
      </div>
    </button>
  );
}
