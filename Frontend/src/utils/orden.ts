import type { Producto } from "../types";

// Orden del catálogo. Lo que se vendió más cerca de hoy va primero; lo que nunca se vendió, al final (por nombre).
export const CRITERIOS_ORDEN = ["Últimas ventas", "Más pedidos (30 días)", "Alfabético (A-Z)"] as const;
export type CriterioOrden = (typeof CRITERIOS_ORDEN)[number];

const porNombre = (a: Producto, b: Producto) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" });
const cuando = (p: Producto) => (p.ultimaVenta ? new Date(p.ultimaVenta).getTime() : 0);

export function ordenarProductos(productos: Producto[], criterio: CriterioOrden): Producto[] {
  const copia = [...productos];
  switch (criterio) {
    case "Alfabético (A-Z)":
      return copia.sort(porNombre);
    case "Más pedidos (30 días)":
      return copia.sort((a, b) => b.vendidas30 - a.vendidas30 || cuando(b) - cuando(a) || porNombre(a, b));
    default:
      return copia.sort((a, b) => cuando(b) - cuando(a) || b.vendidas30 - a.vendidas30 || porNombre(a, b));
  }
}
