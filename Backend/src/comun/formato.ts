import { BadRequestException } from "@nestjs/common";
import { partesArgentina } from "../dominio/periodo";

const dos = (n: number) => String(n).padStart(2, "0");
const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });

export const num = (d: unknown) => Number(d);
export const pesosTexto = (n: number) => `${n < 0 ? "− " : ""}$ ${miles.format(Math.abs(n))}`;
/** Clave para comparar nombres: sin mayúsculas, sin tildes y sin ningún espacio
 *  («remeraBasiCa», «Remera básica» y «Remera  basica» son el mismo nombre). */
export const normalizar = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "");
/** Nombre para guardar: sin espacios al principio ni al final, y uno solo entre palabras. */
export const limpiarNombre = (t: string) => t.trim().replace(/\s+/g, " ");
export const codigoVenta = (id: number) => `V-${String(id).padStart(4, "0")}`;
export const codigoLote = (n: number) => `L-${String(n).padStart(4, "0")}`;

/** Columnas @db.Date: se guardan a medianoche UTC. */
export const fechaCorta = (d: Date) => `${dos(d.getUTCDate())}/${dos(d.getUTCMonth() + 1)}`;
export const fechaLarga = (d: Date) => `${fechaCorta(d)}/${d.getUTCFullYear()}`;

/** Instantes: se muestran en hora argentina. Si no son de este año, se agrega el año (para ventas cargadas con fecha vieja). */
export function fechaHora(d: Date) {
  const p = partesArgentina(d);
  const anio = p.anio === partesArgentina(new Date()).anio ? "" : `/${p.anio}`;
  return `${dos(p.dia)}/${dos(p.mes)}${anio} · ${dos(p.hora)}:${dos(p.minuto)}`;
}
export function fechaLargaArgentina(d: Date) {
  const p = partesArgentina(d);
  return `${dos(p.dia)}/${dos(p.mes)}/${p.anio}`;
}

/** "dd/mm/aaaa" → Date a medianoche UTC (para columnas @db.Date). */
export function parseFecha(texto: string): Date {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  const d = m ? new Date(Date.UTC(+m[3], +m[2] - 1, +m[1])) : null;
  if (!m || !d || d.getUTCDate() !== +m[1] || d.getUTCMonth() !== +m[2] - 1) {
    throw new BadRequestException("La fecha no es válida. Usá el formato dd/mm/aaaa.");
  }
  return d;
}

/** Día de un instante en hora argentina, como "aaaa-mm-dd" (el formato del selector de fecha del front). */
export function fechaISO(d: Date) {
  const p = partesArgentina(d);
  return `${p.anio}-${dos(p.mes)}-${dos(p.dia)}`;
}

/**
 * Fecha con la que se registra una venta. `texto` es "aaaa-mm-dd" (lo que manda el selector de fecha).
 * - Sin fecha, o si es hoy: queda el instante actual.
 * - Otro día pasado: queda al mediodía de ese día (hora argentina), así cae dentro del día y del mes que se eligieron.
 * - Una fecha inexistente se rechaza. Una futura también, salvo con `permitirFutura` (los envíos se coordinan para
 *   un día que todavía no llegó, y la venta cuenta ese día): entonces queda al mediodía de ese día, igual que una pasada.
 */
export function fechaDeVenta(texto: string | undefined, ahora = new Date(), permitirFutura = false): Date {
  if (!texto) return ahora;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  const [anio, mes, dia] = m ? [+m[1], +m[2], +m[3]] : [0, 0, 0];
  const prueba = new Date(Date.UTC(anio, mes - 1, dia));
  if (!m || prueba.getUTCFullYear() !== anio || prueba.getUTCMonth() !== mes - 1 || prueba.getUTCDate() !== dia) {
    throw new BadRequestException("La fecha de la venta no es válida.");
  }
  const hoy = fechaISO(ahora);
  if (texto > hoy && !permitirFutura) throw new BadRequestException("La fecha de la venta no puede ser futura.");
  if (texto === hoy) return ahora;
  return new Date(Date.UTC(anio, mes - 1, dia, 15, 0, 0)); // 12:00 en Argentina (UTC-3)
}
