import { describe, expect, it } from 'vitest';
import { garmentCost, suggestedPrice, summarizeShipment } from './costs';
import { businessDaysBetween, isExchangeLate } from './dates';
import { lotMonthly, monthRange } from './profit';
import { effectiveLines, variantStock } from './stock';
import type { Sale, SaleItem } from './types';

describe('envío y costos', () => {
  it('reparte el envío parejo y calcula el costo por lote', () => {
    const s = summarizeShipment(
      { freight: 22000, packaging: 1500, handling: 500 },
      [{ id: 1 }, { id: 2 }],
      [
        { lotId: 1, unitCost: 14000, initialQty: 12 }, // Wide Leg
        { lotId: 2, unitCost: 10000, initialQty: 12 }, // Astronova
      ],
    );
    expect(s.shipmentCost).toBe(24000);
    expect(s.garments).toBe(24);
    expect(s.perGarment).toBe(1000);
    expect(s.lots.map((l) => l.totalCost)).toEqual([180000, 132000]);
    expect(s.total).toBe(312000);
    expect(garmentCost(14000, s.perGarment)).toBe(15000);
    expect(suggestedPrice(15000, 50)).toBe(22500);
  });
});

const sale = (id: number, date: string, extra: Partial<Sale> = {}): Sale => ({
  id, date, type: 'SALE', status: 'PAID', pendingAmount: null, originalItemId: null, returnedQuantity: null, ...extra,
});
const item = (id: number, saleId: number, lotVariantId: number, quantity: number, unitPrice: number): SaleItem => ({
  id, saleId, lotId: 1, lotVariantId, quantity, unitPrice,
});

describe('ganancia mensual', () => {
  it('cuenta en el mes solo lo que supera el costo del lote', () => {
    const sales = [1, 2, 3, 4].map((i) => sale(i, `2026-10-${10 + i}T15:00:00`)).concat(sale(5, '2026-11-15T12:00:00'));
    const items = sales.map((s) => item(s.id, s.id, 1, 1, 33000));
    const lines = effectiveLines(sales, items);
    const nov = lotMonthly(1, 160000, lines, monthRange(2026, 10));
    expect(nov).toEqual({ soldInMonth: 33000, accumulated: 165000, profit: 5000 });
    const oct = lotMonthly(1, 160000, lines, monthRange(2026, 9));
    expect(oct.profit).toBe(0);
  });
});

describe('cambios', () => {
  it('anula la venta en el mes original y devuelve el stock', () => {
    const sales = [
      sale(1, '2026-10-30T12:00:00'),
      sale(2, '2026-11-02T12:00:00', { type: 'EXCHANGE', originalItemId: 10, returnedQuantity: 1 }),
    ];
    const items = [item(10, 1, 100, 1, 120), item(11, 2, 200, 1, 110)];
    const lines = effectiveLines(sales, items);
    expect(variantStock({ id: 100, initialQty: 2 }, lines)).toBe(2); // volvió al stock
    expect(variantStock({ id: 200, initialQty: 1 }, lines)).toBe(0);
    expect(lotMonthly(1, 100, lines, monthRange(2026, 9)).profit).toBe(0); // octubre se corrige
    expect(lotMonthly(1, 100, lines, monthRange(2026, 10)).profit).toBe(10);
  });
});

describe('plazo de cambios', () => {
  it('cuenta solo días hábiles', () => {
    const viernes = new Date(2026, 10, 13);
    expect(businessDaysBetween(viernes, new Date(2026, 10, 17))).toBe(2);
    expect(isExchangeLate(viernes, new Date(2026, 10, 17))).toBe(false);
    expect(isExchangeLate(viernes, new Date(2026, 10, 18))).toBe(true);
  });
});
