export type EstadoStock = "normal" | "bajo" | "sin";

export const estadoStock = (stock: number, minimo: number): EstadoStock => (stock === 0 ? "sin" : stock <= minimo ? "bajo" : "normal");
