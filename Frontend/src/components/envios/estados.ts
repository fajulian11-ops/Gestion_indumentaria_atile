import type { ChipTipo } from "../ui/Chip";
import type { EstadoEnvio } from "../../types";

export const ESTADOS_ENVIO: EstadoEnvio[] = ["Pendiente", "Entregado", "Cancelado"];

/** Pendiente en amarillo, entregado en verde y cancelado en gris: en el calendario, las tarjetas y el filtro. */
export const colorEstado: Record<EstadoEnvio, { chip: ChipTipo; fondo: string; texto: string; punto: string }> = {
  Pendiente: { chip: "pendiente", fondo: "#fbf1c7", texto: "#6f5300", punto: "#d4a514" },
  Entregado: { chip: "venta", fondo: "#e2f0e6", texto: "#1f6638", punto: "#2f8a4f" },
  Cancelado: { chip: "ajuste", fondo: "#eee9e4", texto: "#5a514d", punto: "#9a908a" },
};

export const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

const dos = (n: number) => String(n).padStart(2, "0");

/** Date local → "aaaa-mm-dd". */
export const aISO = (d: Date) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;

/** "aaaa-mm-dd" → Date local (al mediodía, para no correrse de día). */
export const deISO = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(a, m - 1, d, 12);
};

/** "aaaa-mm" del día. */
export const mesDe = (iso: string) => iso.slice(0, 7);

/** "2026-12-07" → "Lunes 7 de diciembre". */
export const diaLargo = (iso: string) => {
  const f = deISO(iso);
  const dia = DIAS[f.getDay()];
  return `${dia[0].toUpperCase()}${dia.slice(1)} ${f.getDate()} de ${MESES[f.getMonth()]}`;
};

/** "2026-12" → "Diciembre 2026". */
export const tituloMes = (mes: string) => {
  const [a, m] = mes.split("-").map(Number);
  return `${MESES[m - 1][0].toUpperCase()}${MESES[m - 1].slice(1)} ${a}`;
};

/** Mes corrido `n` meses ("aaaa-mm"). */
export const moverMes = (mes: string, n: number) => {
  const [a, m] = mes.split("-").map(Number);
  return aISO(new Date(a, m - 1 + n, 1, 12)).slice(0, 7);
};

export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** "Lucía Paz" → "Lucía P." (para que entre en el calendario). */
export const nombreCorto = (nombre: string) => {
  const [n, a] = nombre.trim().split(/\s+/);
  return a ? `${n} ${a[0]}.` : n;
};
