import type { ChipTipo } from "../components/ui/Chip";
import type { EstadoStock } from "../types";

// El estado de cada variante (normal, bajo, sin stock) lo informa la API; acá solo se elige cómo se muestra.
export const chipStock: Record<EstadoStock, { tipo: ChipTipo; texto: string }> = {
  normal: { tipo: "venta", texto: "Normal" },
  bajo: { tipo: "aviso", texto: "Stock bajo" },
  sin: { tipo: "error", texto: "Sin stock" },
};
