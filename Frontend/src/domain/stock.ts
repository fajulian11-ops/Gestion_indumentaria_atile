import type { LotVariant, Money, Sale, SaleItem } from './types';
import { sum } from './costs';

// Un ítem vendido ya "neto" de las devoluciones por cambio.
export interface EffectiveLine {
  saleItemId: number;
  lotId: number;
  lotVariantId: number;
  saleDate: Date; // fecha de la venta del ítem (en una anulación, la de la venta ORIGINAL)
  quantity: number; // quantity − unidades devueltas en cambios
  unitPrice: Money;
}

// Vendido efectivo = quantity − Σ returnedQuantity de los cambios que anularon ese ítem.
export function effectiveLines(sales: Sale[], items: SaleItem[]): EffectiveLine[] {
  const saleById = new Map(sales.map((s) => [s.id, s]));
  const returned = new Map<number, number>();
  for (const s of sales) {
    if (s.type === 'EXCHANGE' && s.originalItemId != null && s.returnedQuantity) {
      returned.set(s.originalItemId, (returned.get(s.originalItemId) ?? 0) + s.returnedQuantity);
    }
  }
  return items.flatMap((it) => {
    const sale = saleById.get(it.saleId);
    if (!sale) return [];
    return [
      {
        saleItemId: it.id,
        lotId: it.lotId,
        lotVariantId: it.lotVariantId,
        saleDate: new Date(sale.date),
        quantity: it.quantity - (returned.get(it.id) ?? 0),
        unitPrice: it.unitPrice,
      },
    ];
  });
}

// stock de una variante = initialQty − vendido efectivo (nunca se guarda: se calcula al leer)
export const variantStock = (
  variant: Pick<LotVariant, 'id' | 'initialQty'>,
  lines: EffectiveLine[],
): number =>
  variant.initialQty -
  sum(lines.filter((l) => l.lotVariantId === variant.id).map((l) => l.quantity));

export const lotSoldQty = (lotId: number, lines: EffectiveLine[]): number =>
  sum(lines.filter((l) => l.lotId === lotId).map((l) => l.quantity));
