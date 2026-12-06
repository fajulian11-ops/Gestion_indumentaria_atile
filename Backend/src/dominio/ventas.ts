// Reglas puras de las ventas (sin base de datos), para poder probarlas solas.

export const TURNOS = ["Mañana", "Tarde"];
export const CONCEPTO_PAGO = { total: "Pago", sena: "Seña", saldo: "Saldo", parcial: "Pago parcial", ajuste: "Ajuste" } as const;

type Renglon = { varianteId: number; cantidad: number };

/** Junta los renglones de la misma prenda (talle y color) en uno solo y ordena por prenda. */
export function agruparRenglones(renglones: Renglon[]): Renglon[] {
  const porPrenda = new Map<number, number>();
  for (const r of renglones) porPrenda.set(r.varianteId, (porPrenda.get(r.varianteId) ?? 0) + r.cantidad);
  return [...porPrenda].map(([varianteId, cantidad]) => ({ varianteId, cantidad })).sort((a, b) => a.varianteId - b.varianteId);
}

/** Dos listas son iguales si llevan las mismas prendas en las mismas cantidades, sin importar el orden ni cómo estén repartidas en renglones. */
export function mismasPrendas(a: Renglon[], b: Renglon[]): boolean {
  const x = agruparRenglones(a);
  const y = agruparRenglones(b);
  return x.length === y.length && x.every((r, i) => r.varianteId === y[i].varianteId && r.cantidad === y[i].cantidad);
}

/** Cómo se llama el primer pago de una venta según cubra o no el total. */
export const conceptoPrimerPago = (pagadoCentavos: number, totalCentavos: number) =>
  pagadoCentavos >= totalCentavos ? CONCEPTO_PAGO.total : CONCEPTO_PAGO.sena;
