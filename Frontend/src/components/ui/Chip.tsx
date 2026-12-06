import type { ReactNode } from "react";

export type ChipTipo = "aviso" | "compra" | "venta" | "ajuste" | "error" | "precio" | "pendiente";

const estilos: Record<ChipTipo, string> = {
  aviso: "bg-aviso-bg text-aviso-fg",
  compra: "bg-compra-bg text-compra-fg",
  venta: "bg-venta-bg text-venta-fg",
  ajuste: "bg-ajuste-bg text-ajuste-fg",
  error: "bg-[#f6dddd] text-[#8c2323]",
  precio: "bg-[#ebe4f3] text-[#4b3480]",
  pendiente: "bg-[#fbf1c7] text-[#6f5300]",
};

export default function Chip({ tipo, children }: { tipo: ChipTipo; children: ReactNode }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${estilos[tipo]}`}>
      {children}
    </span>
  );
}
