// Elegir prendas para vender: se busca por nombre, color o talle (sin mayorista).
// Si la misma prenda llegó en varios envíos, se descuenta primero del más viejo.
import { normalize } from '../lib/format';
import { compareSizes, matchesQuery } from '../lib/search';
import type { AppState, Id } from '../types/models';
import type { Derived } from './derive';
import { shipmentDateOfLot } from './joins';

export interface PickSource { variantId: Id; lotId: Id; available: number; price: number; order: string }
export interface PickRow { key: string; name: string; color: string; size: string; stock: number; price: number; sources: PickSource[] }
export interface PickedLine { lotId: Id; variantId: Id; quantity: number; unitPrice: number }

// `cart`: unidades que ya están en la venta en curso (por variante), para no pasarse del stock.
export function pickRows(s: AppState, d: Derived, cart: Map<Id, number>, query: string): PickRow[] {
  const rows = new Map<string, PickRow>();
  for (const lot of s.lots) {
    if (lot.archived) continue;
    const order = `${shipmentDateOfLot(s, lot)}|${String(lot.id).padStart(8, '0')}`;
    for (const v of s.variants.filter((x) => x.lotId === lot.id)) {
      const available = (d.variants.get(v.id)?.quedan ?? 0) - (cart.get(v.id) ?? 0);
      if (available <= 0) continue;
      if (!matchesQuery(query, `${lot.name} ${v.color} ${v.size}`)) continue;
      const key = [lot.name, v.color, v.size].map(normalize).join('|');
      const row = rows.get(key) ?? { key, name: lot.name, color: v.color, size: v.size, stock: 0, price: 0, sources: [] };
      row.sources.push({ variantId: v.id, lotId: lot.id, available, price: lot.salePrice, order });
      row.stock += available;
      rows.set(key, row);
    }
  }
  return [...rows.values()]
    .map((r) => {
      const sources = [...r.sources].sort((a, b) => a.order.localeCompare(b.order));
      return { ...r, sources, price: sources[0].price };
    })
    .sort((a, b) => a.name.localeCompare(b.name) || a.color.localeCompare(b.color) || compareSizes(a.size, b.size));
}

// Reparte la cantidad entre los envíos, del más viejo al más nuevo. No pasa del stock disponible.
export function allocate(row: PickRow, quantity: number): PickedLine[] {
  const out: PickedLine[] = [];
  let left = quantity;
  for (const src of row.sources) {
    if (left <= 0) break;
    const take = Math.min(left, src.available);
    out.push({ lotId: src.lotId, variantId: src.variantId, quantity: take, unitPrice: src.price });
    left -= take;
  }
  return out;
}
