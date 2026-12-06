import { aCentavos, dePesos } from "./dinero";

export type DatosLote = { mayorista: number; cantidad: number; gastosAsignados: number; recaudado: number };

/** Inversión total del lote: mercadería + parte del envío y otros gastos. */
export const inversionLote = (l: Pick<DatosLote, "mayorista" | "cantidad" | "gastosAsignados">) =>
  dePesos(aCentavos(l.mayorista) * l.cantidad + aCentavos(l.gastosAsignados));

/** Costo real por unidad (mayorista + gastos / cantidad), con centavos. */
export const costoRealUnidad = (l: Pick<DatosLote, "mayorista" | "cantidad" | "gastosAsignados">) =>
  dePesos(Math.round(inversionLote(l) * 100 / l.cantidad));

export const gastosPorUnidad = (l: Pick<DatosLote, "cantidad" | "gastosAsignados">) =>
  dePesos(Math.round(aCentavos(l.gastosAsignados) / l.cantidad));

/** Ganancia = máximo entre 0 y (recaudado − inversión). Mientras no se recupera la inversión es 0. */
export const gananciaLote = (l: DatosLote) => Math.max(0, dePesos(aCentavos(l.recaudado) - aCentavos(inversionLote(l))));

export const inversionRecuperada = (l: DatosLote) => aCentavos(l.recaudado) >= aCentavos(inversionLote(l));

export type LoteDisponible = { id: number; quedan: number };
export type Asignacion = { loteId: number; cantidad: number };

/**
 * Toma `cantidad` unidades de los lotes en el orden recibido (el llamador los pasa del más antiguo al más nuevo).
 * Devuelve de qué lote sale cada unidad, o null si no alcanza el stock.
 */
export function tomarDeLotes(lotes: LoteDisponible[], cantidad: number): Asignacion[] | null {
  const salida: Asignacion[] = [];
  let falta = cantidad;
  for (const l of lotes) {
    if (falta <= 0) break;
    if (l.quedan <= 0) continue;
    const toma = Math.min(l.quedan, falta);
    salida.push({ loteId: l.id, cantidad: toma });
    falta -= toma;
  }
  return falta > 0 ? null : salida;
}

export type EventoLote = { fecha: Date; importeCentavos: number };

/** Recaudación acumulada del lote hasta una fecha (las ventas suman, las devoluciones restan). */
export const recaudadoHasta = (eventos: EventoLote[], hasta: Date) =>
  eventos.filter((e) => e.fecha < hasta).reduce((s, e) => s + e.importeCentavos, 0);

/**
 * Ganancia que corresponde a un período: la ganancia acumulada al final menos la acumulada al comienzo.
 * Un lote que recupera su inversión a mitad del período aporta solo el excedente.
 */
export function gananciaPeriodo(inversionCentavos: number, eventos: EventoLote[], desde: Date, hasta: Date) {
  const al = (f: Date) => Math.max(0, recaudadoHasta(eventos, f) - inversionCentavos);
  return {
    recaudadoCentavos: recaudadoHasta(eventos, hasta) - recaudadoHasta(eventos, desde),
    gananciaCentavos: al(hasta) - al(desde),
  };
}
