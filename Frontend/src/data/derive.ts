// Todo lo que "se calcula" sale de acá, usando las reglas de src/domain.
// Nada de esto se guarda: se vuelve a calcular cuando cambian los datos.
import { garmentCost, garmentsIn, lotCost, shipmentCost, shippingPerGarment } from '../domain/costs';
import { lotMonthly, lotProfit, monthRange, recoveredPct, soldAmount } from '../domain/profit';
import { effectiveLines, lotSoldQty, variantStock } from '../domain/stock';
import type { EffectiveLine } from '../domain/stock';
import { ymOf } from '../lib/format';
import type { AppState, Id, Lot, LotStatus, Variant } from '../types/models';

export interface ShipmentInfo { cost: number; garments: number; perGarment: number }
export interface LotInfo {
  ingresaron: number; vendidas: number; quedan: number;
  cost: number; sold: number; profit: number; recoveredPct: number; status: LotStatus;
}
export interface VariantInfo { vendidas: number; quedan: number; costPerGarment: number }
export interface Derived {
  lines: EffectiveLine[];
  shipments: Map<Id, ShipmentInfo>;
  lots: Map<Id, LotInfo>;
  variants: Map<Id, VariantInfo>;
  effectiveQty: Map<Id, number>; // por ítem de venta: lo que sigue vendido (sin lo devuelto en cambios)
}

export function derive(s: AppState): Derived {
  const sales = s.sales.map((x) => ({
    id: x.id, date: x.date, type: x.type, status: x.status, pendingAmount: x.pendingAmount,
    originalItemId: x.originalItemId, returnedQuantity: x.returnedQuantity,
  }));
  const items = s.sales.flatMap((x) =>
    x.items.map((i) => ({ id: i.id, saleId: x.id, lotId: i.lotId, lotVariantId: i.variantId, quantity: i.quantity, unitPrice: i.unitPrice })),
  );
  const lines = effectiveLines(sales, items);

  const shipments = new Map<Id, ShipmentInfo>();
  for (const sh of s.shipments) {
    const lotIds = new Set(s.lots.filter((l) => l.shipmentId === sh.id).map((l) => l.id));
    const garments = garmentsIn(s.variants.filter((v) => lotIds.has(v.lotId)));
    const cost = shipmentCost(sh);
    shipments.set(sh.id, { cost, garments, perGarment: shippingPerGarment(cost, garments) });
  }

  const lots = new Map<Id, LotInfo>();
  const variants = new Map<Id, VariantInfo>();
  for (const lot of s.lots) {
    const perGarment = shipments.get(lot.shipmentId)?.perGarment ?? 0;
    const vs = s.variants.filter((v) => v.lotId === lot.id);
    const cost = lotCost(lot.id, vs, perGarment).totalCost;
    const sold = soldAmount(lot.id, lines);
    const ingresaron = garmentsIn(vs);
    const vendidas = lotSoldQty(lot.id, lines);
    const status: LotStatus = sold === 0 ? 'NO_SALES' : sold < cost ? 'RECOVERING' : 'RECOVERED';
    lots.set(lot.id, { ingresaron, vendidas, quedan: ingresaron - vendidas, cost, sold, profit: lotProfit(cost, sold), recoveredPct: recoveredPct(cost, sold), status });
    for (const v of vs) {
      const costPerGarment = garmentCost(v.unitCost, perGarment);
      const q = variantStock(v, lines);
      variants.set(v.id, { vendidas: v.initialQty - q, quedan: q, costPerGarment });
    }
  }
  return { lines, shipments, lots, variants, effectiveQty: new Map(lines.map((l) => [l.saleItemId, l.quantity])) };
}

// ---- ganancia mensual
export interface MonthLot {
  lot: Lot;
  soldInMonth: number; unitsInMonth: number; unitsTotal: number; accumulated: number; profit: number;
  variants: { variant: Variant; unitsInMonth: number; unitsTotal: number; quedan: number }[];
  sales: { date: Date; variant: Variant; quantity: number; unitPrice: number }[];
}
export interface MonthReport { ym: string; soldInMonth: number; units: number; profit: number; lots: MonthLot[] }

export const monthsWithSales = (d: Derived): string[] =>
  [...new Set(d.lines.filter((l) => l.quantity > 0).map((l) => ymOf(l.saleDate)))].sort().reverse();

export function monthReport(s: AppState, d: Derived, ym: string): MonthReport {
  const [y, m] = ym.split('-').map(Number);
  const range = monthRange(y, m - 1);
  const inMonth = (l: EffectiveLine) => l.saleDate >= range.start && l.saleDate < range.end;
  const lots: MonthLot[] = [];
  for (const lot of s.lots) {
    const monthLines = d.lines.filter((l) => l.lotId === lot.id && inMonth(l) && l.quantity > 0);
    if (monthLines.length === 0) continue;
    const info = d.lots.get(lot.id)!;
    const mm = lotMonthly(lot.id, info.cost, d.lines, range);
    const upTo = d.lines.filter((l) => l.lotId === lot.id && l.saleDate < range.end);
    const qty = (ls: EffectiveLine[]) => ls.reduce((a, l) => a + l.quantity, 0);
    const vs = s.variants.filter((v) => v.lotId === lot.id);
    lots.push({
      lot, soldInMonth: mm.soldInMonth, accumulated: mm.accumulated, profit: mm.profit,
      unitsInMonth: qty(monthLines), unitsTotal: qty(upTo),
      variants: vs.map((variant) => ({
        variant,
        unitsInMonth: qty(monthLines.filter((l) => l.lotVariantId === variant.id)),
        unitsTotal: qty(upTo.filter((l) => l.lotVariantId === variant.id)),
        quedan: d.variants.get(variant.id)?.quedan ?? 0,
      })),
      sales: monthLines
        .map((l) => ({ date: l.saleDate, variant: vs.find((v) => v.id === l.lotVariantId)!, quantity: l.quantity, unitPrice: l.unitPrice }))
        .filter((x) => x.variant)
        .sort((a, b) => a.date.getTime() - b.date.getTime()),
    });
  }
  return {
    ym, lots,
    soldInMonth: lots.reduce((a, l) => a + l.soldInMonth, 0),
    units: lots.reduce((a, l) => a + l.unitsInMonth, 0),
    profit: lots.reduce((a, l) => a + l.profit, 0),
  };
}
