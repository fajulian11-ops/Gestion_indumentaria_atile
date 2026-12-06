import type { LineaCompra } from "../../types";

// Sumas PROVISIONALES para mostrar mientras se completa el formulario.
// El subtotal, el reparto de gastos y el total definitivos los calcula y devuelve el servidor.
export const subtotalProvisional = (items: LineaCompra[]) => items.reduce((s, i) => s + i.cantidad * i.precio, 0);
export const prendasProvisional = (items: LineaCompra[]) => items.reduce((s, i) => s + i.cantidad, 0);
