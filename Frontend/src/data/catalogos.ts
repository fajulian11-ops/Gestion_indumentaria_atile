// Listas fijas que usan los formularios y filtros.
import type { ChipTipo } from "../components/ui/Chip";

export const mediosPago = ["Efectivo", "Transferencia", "Tarjeta", "QR"];
export const motivosAjuste = ["Mercadería dañada", "Pérdida", "Diferencia de inventario", "Corrección de carga", "Otro"];
export const motivosDevolucion = ["Talle incorrecto", "Falla de fábrica", "Cambio de opinión", "Otro"];
export const destinosPrenda = ["Vuelve al inventario", "Queda fuera de stock (dañada)"];
export const periodos = ["Este mes", "Mes anterior", "Últimos 3 meses", "Este año"];

export const tiposHistorial = ["Todos", "Venta", "Envío", "Compra", "Devolución", "Cambio", "Ajuste", "Precio"];

export const chipPorTipo: Record<string, ChipTipo> = {
  Venta: "venta",
  Envío: "venta",
  Compra: "compra",
  Ajuste: "ajuste",
  Precio: "precio",
  Devolución: "aviso",
  Cambio: "aviso",
};
