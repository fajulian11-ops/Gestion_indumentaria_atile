import type { Money } from './types';
import type { EffectiveLine } from './stock';
import { sum } from './costs';

// Vendido de un lote con ventas anteriores a `before` (exclusive).
export function soldAmount(lotId: number, lines: EffectiveLine[], before?: Date): Money {
  return sum(
    lines
      .filter((l) => l.lotId === lotId && (!before || l.saleDate < before))
      .map((l) => l.quantity * l.unitPrice),
  );
}

// Ganancia del lote = lo vendido − costo del lote, solo si es positivo.
export const lotProfit = (cost: Money, sold: Money): Money => Math.max(0, sold - cost);

export const recoveredPct = (cost: Money, sold: Money): number =>
  cost > 0 ? Math.min(100, (sold / cost) * 100) : 0;

// Rango del mes en hora local: [start, end)
export const monthRange = (year: number, monthIndex: number) => ({
  start: new Date(year, monthIndex, 1),
  end: new Date(year, monthIndex + 1, 1),
});

export interface LotMonthly {
  soldInMonth: Money;
  accumulated: Money; // vendido acumulado hasta el fin del mes
  profit: Money; // ganancia que cuenta en este mes
}

// Cuenta en el mes lo que supera el costo del lote:
// ganancia(M) = max(0, acumulado fin de M − costo) − max(0, acumulado fin de M-1 − costo)
export function lotMonthly(
  lotId: number,
  cost: Money,
  lines: EffectiveLine[],
  month: { start: Date; end: Date },
): LotMonthly {
  const before = soldAmount(lotId, lines, month.start);
  const accumulated = soldAmount(lotId, lines, month.end);
  return {
    soldInMonth: accumulated - before,
    accumulated,
    profit: lotProfit(cost, accumulated) - lotProfit(cost, before),
  };
}
