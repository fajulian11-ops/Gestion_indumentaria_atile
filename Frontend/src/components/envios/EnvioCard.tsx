import { MapPin } from "lucide-react";
import Button from "../ui/Button";
import Chip from "../ui/Chip";
import { colorEstado } from "./estados";
import { pesos } from "../../utils/format";
import type { Envio } from "../../types";

type Props = {
  envio: Envio;
  onEntregar: (e: Envio) => void;
  onEditar: (e: Envio) => void;
  onCancelar: (e: Envio) => void;
};

/** Estado del cobro, en pocas palabras. */
function cobro(e: Envio): { texto: string; clase: string } {
  if (e.estado === "Cancelado") return { texto: "Venta anulada", clase: "bg-ajuste-bg text-ajuste-fg" };
  if (e.estado === "Entregado") return { texto: "Pagado", clase: "bg-venta-bg text-venta-fg" };
  if (e.pagado > 0 && e.saldo > 0) return { texto: `Señado: ${pesos(e.pagado)}`, clase: "bg-aviso-bg text-aviso-fg" };
  if (e.saldo === 0) return { texto: "Cobrar envío", clase: "bg-aviso-bg text-aviso-fg" };
  return { texto: "Sin pagar", clase: "bg-aviso-bg text-aviso-fg" };
}

/**
 * El número grande es lo que importa en cada momento: mientras está pendiente, lo que le falta pagar
 * (si ya pagó una seña o las prendas, no el total); entregado, lo que pagó; cancelado, el total tachado.
 */
function importe(e: Envio): { etiqueta: string; valor: number } {
  if (e.estado === "Pendiente" && e.pagado > 0) return { etiqueta: "Resta pagar", valor: e.aCobrar };
  if (e.estado === "Entregado") return { etiqueta: "Total pagado", valor: e.totalAPagar };
  if (e.estado === "Cancelado") return { etiqueta: "Total", valor: e.totalAPagar };
  return { etiqueta: "Total a pagar", valor: e.totalAPagar };
}

// Tarjeta compacta de un envío: clienta, dirección, prendas, lo que paga y cómo va el cobro. El desglose está al editar.
export default function EnvioCard({ envio: e, onEntregar, onEditar, onCancelar }: Props) {
  const c = cobro(e);
  const i = importe(e);
  const cancelado = e.estado === "Cancelado";
  const prendas = e.items.map((i) => `${i.producto} ${i.talle} ${i.color}${i.cantidad > 1 ? ` ×${i.cantidad}` : ""}`).join(" · ");

  return (
    <article aria-label={`Envío de ${e.clienta}`} className={`flex flex-none flex-col gap-2 rounded-[14px] border border-borde bg-white px-4 py-3.5 ${cancelado ? "opacity-85" : ""}`}>
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="truncate text-base font-semibold">{e.clienta}</span>
          <span className="shrink-0 text-xs text-apagado">{e.codigo}</span>
        </div>
        <Chip tipo={colorEstado[e.estado].chip}>{e.estado}</Chip>
      </div>

      <div className="flex gap-1.5 text-[13px] leading-snug text-tinta-suave">
        <MapPin size={15} strokeWidth={1.8} aria-hidden="true" className="mt-px shrink-0 text-apagado" />
        <span>{e.direccion}</span>
      </div>
      <div className="text-[13px] leading-snug text-apagado">{prendas}</div>
      <div className="text-xs text-apagado">Registró {e.responsable}{e.registradoEn && ` · ${e.registradoEn}`}</div>

      <div className="flex items-center justify-between gap-2.5 border-t border-linea pt-2">
        <div className="min-w-0">
          <div className="text-xs text-apagado">{i.etiqueta}</div>
          <div className={`text-lg font-bold tracking-tight ${cancelado ? "line-through" : ""}`}>{pesos(i.valor)}</div>
        </div>
        <span className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold ${c.clase}`}>{c.texto}</span>
      </div>

      {e.estado === "Pendiente" && (
        <div className="flex gap-2">
          <Button className="flex-1 px-3" aria-label={`Marcar como entregado el envío de ${e.clienta}`} onClick={() => onEntregar(e)}>Entregado</Button>
          <Button variante="secundario" className="px-3.5" aria-label={`Editar el envío de ${e.clienta}`} onClick={() => onEditar(e)}>Editar</Button>
          <button
            type="button"
            aria-label={`Cancelar el envío de ${e.clienta}`}
            onClick={() => onCancelar(e)}
            className="min-h-11 cursor-pointer rounded-[10px] border border-[#e8c9c9] bg-white px-3.5 text-sm font-semibold text-[#8c2323] hover:bg-[#fbf0f0]"
          >
            Cancelar
          </button>
        </div>
      )}
      {e.estado === "Entregado" && <p className="text-xs text-venta-fg">Entregado y cobrado{e.entregadoPor && ` · lo marcó ${e.entregadoPor}`}{e.entregadoEn && ` el ${e.entregadoEn}`}</p>}
      {cancelado && (
        <p className="text-xs leading-relaxed text-ajuste-fg">
          <b>Cancelado{e.canceladoPor && ` por ${e.canceladoPor}`}:</b> {e.motivoCancelacion} La venta quedó anulada y las prendas volvieron al stock.
        </p>
      )}
    </article>
  );
}
