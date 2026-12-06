// Datos del cobro de una venta (descuento, seña, medio de pago, clienta, turno, retiro y notas) y sus cuentas provisionales.
// El servidor vuelve a calcular y validar todo al confirmar.
import { mediosPago } from "../../data/catalogos";
import { aEntero, hoyISO } from "../../utils/format";
import type { NuevaVenta } from "../../types";

export const turnos = ["Mañana", "Tarde"];

/** Turno que corresponde a esta hora: hasta las 14 es mañana. Es solo el valor inicial; se puede cambiar. */
export const turnoActual = () => (new Date().getHours() < 14 ? turnos[0] : turnos[1]);

export type DatosCobro = {
  descuento: string;
  /** "total": paga todo. "parcial": abona `abonado` (una seña) y queda saldo. En la edición siempre es "parcial": se escribe lo cobrado. */
  modoPago: "total" | "parcial";
  abonado: string;
  medio: string;
  clienta: string;
  turno: string;
  /** Reservada para retiro: la bolsa queda en el local a nombre de la clienta. */
  retiro: boolean;
  nota: string;
  /** Día de la venta ("aaaa-mm-dd"). Vacío = hoy: así una venta a medio armar de ayer no queda con la fecha de ayer sin querer. */
  fecha: string;
};

export const cobroInicial = (): DatosCobro => ({ descuento: "", modoPago: "total", abonado: "", medio: mediosPago[0], clienta: "", turno: turnoActual(), retiro: false, nota: "", fecha: "" });

export type LineaVista = {
  varianteId: number;
  producto: string;
  codigo: string;
  talle: string;
  color: string;
  hex: string;
  /** Precio unitario con el que se vende (el actual, o el original si ya estaba en una venta que se edita). */
  precio: number;
  cantidad: number;
  /** Máximo que se puede llevar: el stock disponible. */
  max: number;
};

export const subtotalDe = (lineas: Pick<LineaVista, "precio" | "cantidad">[]) => lineas.reduce((s, l) => s + l.precio * l.cantidad, 0);

export function calcularCobro(subtotal: number, d: DatosCobro) {
  const descuento = aEntero(d.descuento) || 0;
  const total = subtotal - descuento;
  const abonado = d.modoPago === "total" ? total : aEntero(d.abonado);
  return { descuento, total, abonado, saldo: total - (abonado || 0) };
}

/**
 * Errores que se muestran junto a cada campo (vacío si está todo bien).
 * `edicion`: se edita una venta ya hecha; las ventas viejas pueden no tener turno, y eso no impide guardar.
 */
export function validarCobro(lineas: LineaVista[], d: DatosCobro, edicion = false): Record<string, string> {
  const e: Record<string, string> = {};
  const c = calcularCobro(subtotalDe(lineas), d);
  if (lineas.length === 0) e.items = "Agregá al menos una prenda.";
  const pasada = lineas.find((l) => l.cantidad > l.max);
  if (pasada) e.items = `Solo quedan ${pasada.max} u. de ${pasada.producto} ${pasada.talle} ${pasada.color}: bajá la cantidad.`;
  if (c.descuento > subtotalDe(lineas)) e.descuento = "El descuento no puede superar el subtotal.";
  if (d.modoPago === "parcial") {
    if (Number.isNaN(c.abonado)) e.abonado = edicion ? "Escribí lo cobrado hasta ahora (0 si no se cobró nada)." : "Escribí cuánto abona ahora (0 si todavía no pagó nada).";
    else if (c.abonado > c.total) e.abonado = "Lo abonado no puede superar el total.";
  }
  if (!d.clienta.trim() && (c.saldo > 0 || d.retiro)) {
    e.clienta = d.retiro ? "Anotá el nombre de la clienta para reservar su bolsa." : "Anotá el nombre de la clienta: queda saldo pendiente.";
  }
  if (!d.turno && !edicion) e.turno = "Elegí el turno.";
  if (d.fecha > hoyISO()) e.fecha = "La fecha de la venta no puede ser futura.";
  return e;
}

export function armarVenta(lineas: LineaVista[], d: DatosCobro): NuevaVenta {
  const c = calcularCobro(subtotalDe(lineas), d);
  return {
    items: lineas.map((l) => ({ varianteId: l.varianteId, cantidad: l.cantidad })),
    descuento: c.descuento,
    medioPago: d.medio,
    nota: d.nota.trim(),
    clienta: d.clienta.trim(),
    turno: d.turno,
    pagado: c.abonado,
    retiroPendiente: d.retiro,
    ...(d.fecha ? { fecha: d.fecha } : {}),
  };
}
