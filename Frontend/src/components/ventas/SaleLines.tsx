import { Trash2 } from "lucide-react";
import Cantidad from "../ui/Cantidad";
import ColorDot from "../ui/ColorDot";
import Foto from "../ui/Foto";
import { useDatos } from "../../store/DatosContext";
import Vacio from "../ui/Vacio";
import { pesos } from "../../utils/format";
import type { LineaVista } from "./cobro";

type Props = {
  lineas: LineaVista[];
  onCantidad: (varianteId: number, cantidad: number) => void;
  onQuitar: (varianteId: number) => void;
  /** Texto cuando no hay prendas (puede ser el error de validación). */
  vacio?: string;
  /** Solo lectura: no se pueden cambiar cantidades ni quitar prendas. */
  bloqueada?: boolean;
};

// Las prendas de la venta: imagen, variante, precio, cantidad con − / + y botón para quitarla.
export default function SaleLines({ lineas, onCantidad, onQuitar, vacio = "Todavía no agregaste prendas a la venta.", bloqueada = false }: Props) {
  const { productos } = useDatos();
  // La foto se busca en el catálogo de ahora, así una venta en curso muestra la foto vigente.
  const fotoDe = (varianteId: number) => productos.find((p) => p.variantes.some((v) => v.id === varianteId))?.foto ?? null;
  if (lineas.length === 0) return <Vacio>{vacio}</Vacio>;
  return (
    <ul aria-label="Prendas de la venta" className="divide-y divide-linea">
      {lineas.map((l) => {
        const nombre = `${l.producto} ${l.talle} ${l.color}`;
        return (
          <li key={l.varianteId} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
            <Foto src={fotoDe(l.varianteId)} className="size-14 shrink-0 text-[10px]" />
            <div className="min-w-36 flex-1">
              <div className="text-sm font-semibold leading-snug">{l.producto}</div>
              <div className="text-xs text-apagado"><ColorDot hex={l.hex} />{l.talle} · {l.color}</div>
              <div className="text-xs text-apagado">{pesos(l.precio)} c/u</div>
              {l.cantidad > l.max && <div className="mt-0.5 text-xs font-medium text-[#8c2323]">Solo quedan {l.max} u.: bajá la cantidad.</div>}
            </div>
            {bloqueada ? (
              <span className="text-sm font-semibold">× {l.cantidad}</span>
            ) : (
              <Cantidad compacto valor={l.cantidad} max={Math.max(l.max, l.cantidad)} onCambiar={(n) => onCantidad(l.varianteId, n)} etiqueta={nombre} />
            )}
            <div className="w-24 text-right text-sm font-bold">{pesos(l.precio * l.cantidad)}</div>
            {!bloqueada && (
              <button
                type="button"
                aria-label={`Quitar ${nombre} de la venta`}
                onClick={() => onQuitar(l.varianteId)}
                className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-[10px] border border-[#d9d0c7] bg-white text-[#8c2323] hover:bg-[#fff1f1]"
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
