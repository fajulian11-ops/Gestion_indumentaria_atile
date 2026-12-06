const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

// Días hábiles transcurridos después de `from` hasta `to` (lunes a viernes; no considera feriados).
export function businessDaysBetween(from: Date, to: Date): number {
  const end = startOfDay(to);
  const cur = startOfDay(from);
  let count = 0;
  while (cur < end) {
    cur.setDate(cur.getDate() + 1);
    const day = cur.getDay();
    if (day !== 0 && day !== 6) count++;
  }
  return count;
}

// El cambio se permite hasta 2 días hábiles después de la venta; si pasa, avisa pero no bloquea.
export const isExchangeLate = (originalSale: Date, exchange: Date, maxBusinessDays = 2): boolean =>
  businessDaysBetween(originalSale, exchange) > maxBusinessDays;
