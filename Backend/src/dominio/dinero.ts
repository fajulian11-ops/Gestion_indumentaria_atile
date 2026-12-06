// Todo el cálculo comercial se hace en centavos enteros para no arrastrar errores de redondeo.

export const aCentavos = (pesos: number | string | { toString(): string }): number => Math.round(Number(pesos.toString()) * 100);
export const dePesos = (centavos: number): number => centavos / 100;

/**
 * Reparte `totalCentavos` en partes proporcionales a `pesos`, sin perder ni sobrar ningún centavo
 * (método del mayor resto). Se usa para repartir el envío entre lotes y el descuento entre renglones.
 */
export function repartir(totalCentavos: number, pesos: number[]): number[] {
  const suma = pesos.reduce((s, p) => s + p, 0);
  if (pesos.length === 0) return [];
  if (suma <= 0) {
    // Sin pesos: se reparte en partes iguales.
    return repartir(totalCentavos, pesos.map(() => 1));
  }
  const exactos = pesos.map((p) => (totalCentavos * p) / suma);
  const base = exactos.map(Math.floor);
  let resto = totalCentavos - base.reduce((s, b) => s + b, 0);
  const orden = exactos.map((e, i) => ({ i, f: e - Math.floor(e) })).sort((a, b) => b.f - a.f || a.i - b.i);
  for (const { i } of orden) {
    if (resto <= 0) break;
    base[i] += 1;
    resto -= 1;
  }
  return base;
}
