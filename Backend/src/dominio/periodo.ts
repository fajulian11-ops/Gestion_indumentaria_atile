export const PERIODOS = ["Este mes", "Mes anterior", "Últimos 3 meses", "Este año"] as const;
export type Periodo = (typeof PERIODOS)[number];

const ZONA = "America/Argentina/Tucuman"; // UTC-3, sin horario de verano

/** Fecha y hora "de pared" en Argentina para un instante dado. */
export function partesArgentina(d: Date) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  return { anio: +p.year, mes: +p.month, dia: +p.day, hora: +p.hour, minuto: +p.minute };
}

/** Instante en que empieza el día `dia` del mes `mes` (1-12) en Argentina. */
export const inicioDeMes = (anio: number, mes: number) => new Date(Date.UTC(anio, mes - 1, 1, 3, 0, 0));
export const inicioDeDia = (anio: number, mes: number, dia: number) => new Date(Date.UTC(anio, mes - 1, dia, 3, 0, 0));

export type Rango = { desde: Date; hasta: Date };

/**
 * Rango entre dos días "aaaa-mm-dd" (incluye los dos), en hora argentina.
 * `hasta` del resultado es exclusivo (el comienzo del día siguiente), igual que en `rangoDePeriodo`.
 * Devuelve null si alguna fecha no existe o si "desde" es posterior a "hasta".
 */
export function rangoEntreFechas(desdeISO: string, hastaISO: string): Rango | null {
  const leer = (t: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
    if (!m) return null;
    const [a, me, d] = [+m[1], +m[2], +m[3]];
    const prueba = new Date(Date.UTC(a, me - 1, d));
    return prueba.getUTCFullYear() === a && prueba.getUTCMonth() === me - 1 && prueba.getUTCDate() === d ? { a, me, d } : null;
  };
  const x = leer(desdeISO);
  const y = leer(hastaISO);
  if (!x || !y) return null;
  const desde = inicioDeDia(x.a, x.me, x.d);
  const hasta = inicioDeDia(y.a, y.me, y.d + 1);
  return desde < hasta ? { desde, hasta } : null;
}

export function rangoDePeriodo(periodo: string, ahora = new Date()): { desde: Date; hasta: Date } {
  const { anio, mes } = partesArgentina(ahora);
  const sumarMeses = (m: number) => {
    const total = anio * 12 + (mes - 1) + m;
    return inicioDeMes(Math.floor(total / 12), (total % 12) + 1);
  };
  switch (periodo) {
    case "Mes anterior":
      return { desde: sumarMeses(-1), hasta: sumarMeses(0) };
    case "Últimos 3 meses":
      return { desde: sumarMeses(-2), hasta: sumarMeses(1) };
    case "Este año":
      return { desde: inicioDeMes(anio, 1), hasta: inicioDeMes(anio + 1, 1) };
    default:
      return { desde: sumarMeses(0), hasta: sumarMeses(1) };
  }
}
