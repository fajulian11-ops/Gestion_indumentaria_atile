import type { Lot, LotVariant, Money, Shipment } from './types';

export const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

// costo del envío = flete + embalaje + traslado
export const shipmentCost = (s: Pick<Shipment, 'freight' | 'packaging' | 'handling'>): Money =>
  s.freight + s.packaging + s.handling;

export const garmentsIn = (variants: Pick<LotVariant, 'initialQty'>[]): number =>
  sum(variants.map((v) => v.initialQty));

// el costo del envío se reparte parejo entre todas las prendas del envío
export const shippingPerGarment = (cost: Money, garments: number): Money =>
  garments > 0 ? cost / garments : 0;

// costo de una prenda = costo del mayorista + envío por prenda
export const garmentCost = (unitCost: Money, perGarment: Money): Money => unitCost + perGarment;

// precio recomendado = costo de la prenda + markup (50% por defecto, configurable)
export const suggestedPrice = (cost: Money, markupPct: number): Money =>
  cost * (1 + markupPct / 100);

export interface LotCost {
  lotId: number;
  garments: number;
  garmentsCost: Money; // Σ(unitCost × initialQty)
  shipmentShare: Money; // envío por prenda × prendas del lote
  totalCost: Money; // garmentsCost + shipmentShare
}

export function lotCost(
  lotId: number,
  variants: Pick<LotVariant, 'unitCost' | 'initialQty'>[],
  perGarment: Money,
): LotCost {
  const garments = garmentsIn(variants);
  const garmentsCost = sum(variants.map((v) => v.unitCost * v.initialQty));
  const shipmentShare = perGarment * garments;
  return { lotId, garments, garmentsCost, shipmentShare, totalCost: garmentsCost + shipmentShare };
}

export interface ShipmentSummary {
  shipmentCost: Money;
  garments: number;
  perGarment: Money;
  lots: LotCost[];
  total: Money;
}

// Resumen de un envío: sirve para la vista previa del formulario "Nuevo envío"
// (en un lote que todavía no se guardó, usar un id temporal negativo).
export function summarizeShipment(
  shipment: Pick<Shipment, 'freight' | 'packaging' | 'handling'>,
  lots: Pick<Lot, 'id'>[],
  variants: Pick<LotVariant, 'lotId' | 'unitCost' | 'initialQty'>[],
): ShipmentSummary {
  const cost = shipmentCost(shipment);
  const garments = garmentsIn(variants);
  const perGarment = shippingPerGarment(cost, garments);
  const lotCosts = lots.map((l) =>
    lotCost(l.id, variants.filter((v) => v.lotId === l.id), perGarment),
  );
  return {
    shipmentCost: cost,
    garments,
    perGarment,
    lots: lotCosts,
    total: sum(lotCosts.map((l) => l.totalCost)),
  };
}
