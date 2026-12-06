import type { AppState, Id, Lot, Variant } from '../types/models';

// Cruces simples de datos que usan varias pantallas.
export const wholesalerOfLot = (s: AppState, lot: Lot) =>
  s.wholesalers.find((w) => w.id === s.shipments.find((x) => x.id === lot.shipmentId)?.wholesalerId);

export const shipmentDateOfLot = (s: AppState, lot: Lot) =>
  s.shipments.find((x) => x.id === lot.shipmentId)?.date ?? '';

export const lotsOfWholesaler = (s: AppState, wholesalerId: Id): Lot[] =>
  s.lots
    .filter((l) => s.shipments.find((x) => x.id === l.shipmentId)?.wholesalerId === wholesalerId)
    .sort((a, b) => shipmentDateOfLot(s, a).localeCompare(shipmentDateOfLot(s, b)) || a.id - b.id);

export const variantsOfLot = (s: AppState, lotId: Id): Variant[] => s.variants.filter((v) => v.lotId === lotId);

export function variantInfo(s: AppState, variantId: Id) {
  const variant = s.variants.find((v) => v.id === variantId);
  const lot = variant && s.lots.find((l) => l.id === variant.lotId);
  const wholesaler = lot && wholesalerOfLot(s, lot);
  return { variant, lot, wholesaler, label: variant && lot ? `${lot.name} · ${variant.color} · ${variant.size}` : 'Prenda eliminada' };
}
