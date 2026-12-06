// Vista de Stock: prendas agrupadas por talle y color, con búsqueda por nombre, color o talle.
import { compareSizes, matchesQuery } from '../lib/search';
import type { AppState, Id, Lot, Variant, Wholesaler } from '../types/models';
import type { Derived } from './derive';
import { shipmentDateOfLot, wholesalerOfLot } from './joins';

export interface StockFilters { query: string; wholesalerId: Id | 'all'; onlyInStock: boolean; showArchived: boolean }
export interface StockCard {
  lot: Lot;
  wholesaler?: Wholesaler;
  date: string; // fecha del envío
  sizes: { size: string; items: { variant: Variant; quedan: number }[] }[];
  unitsShown: number;
}

export function stockCards(s: AppState, d: Derived, f: StockFilters): StockCard[] {
  const cards: StockCard[] = [];
  for (const lot of s.lots) {
    if (lot.archived && !f.showArchived) continue;
    const wholesaler = wholesalerOfLot(s, lot);
    if (f.wholesalerId !== 'all' && wholesaler?.id !== f.wholesalerId) continue;
    const shown = s.variants
      .filter((v) => v.lotId === lot.id)
      .map((variant) => ({ variant, quedan: d.variants.get(variant.id)?.quedan ?? 0 }))
      .filter((x) => !f.onlyInStock || x.quedan > 0)
      .filter((x) => matchesQuery(f.query, `${lot.name} ${x.variant.color} ${x.variant.size}`));
    if (shown.length === 0) continue;
    const sizes = [...new Set(shown.map((x) => x.variant.size))]
      .sort(compareSizes)
      .map((size) => ({ size, items: shown.filter((x) => x.variant.size === size).sort((a, b) => a.variant.color.localeCompare(b.variant.color)) }));
    cards.push({ lot, wholesaler, date: shipmentDateOfLot(s, lot), sizes, unitsShown: shown.reduce((a, x) => a + x.quedan, 0) });
  }
  return cards.sort((a, b) => a.lot.name.localeCompare(b.lot.name) || a.date.localeCompare(b.date));
}
