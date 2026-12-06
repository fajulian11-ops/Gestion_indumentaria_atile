// Operaciones de alta, baja y modificación sobre los datos locales.
// Son funciones puras (estado -> estado nuevo). Los costos, el stock y la ganancia no se
// guardan: se calculan en src/data/derive.ts.
import { garmentCost, shipmentCost, shippingPerGarment, suggestedPrice } from '../domain/costs';
import { isValidSize } from '../domain/sizes';
import type { AppState, Id, Lot, PaymentStatus, Sale, SaleItem, SaleType, Variant, Wholesaler } from '../types/models';
import { derive } from './derive';

// Precio recomendado: costo + % de Configuración, redondeado a $100.
export const recommendedPrice = (cost: number, markupPct: number) => Math.round(suggestedPrice(cost, markupPct) / 100) * 100;

export const newId = (xs: { id: number }[]): Id => xs.reduce((m, x) => Math.max(m, x.id), 0) + 1;

// ---- mayoristas
export const upsertWholesaler = (s: AppState, w: Wholesaler): AppState => ({
  ...s,
  wholesalers: s.wholesalers.some((x) => x.id === w.id)
    ? s.wholesalers.map((x) => (x.id === w.id ? w : x))
    : [...s.wholesalers, w],
});

export const wholesalerHasShipments = (s: AppState, id: Id) => s.shipments.some((x) => x.wholesalerId === id);

// Un mayorista con envíos no se elimina (así no se pierde el historial).
export const removeWholesaler = (s: AppState, id: Id): AppState =>
  wholesalerHasShipments(s, id) ? s : { ...s, wholesalers: s.wholesalers.filter((w) => w.id !== id) };

export const setMarkup = (s: AppState, pct: number): AppState => ({ ...s, settings: { ...s.settings, suggestedMarkupPct: pct } });

// ---- ventas
export interface SaleDraft {
  date: string;
  type: SaleType;
  status: PaymentStatus;
  pendingAmount: number | null; // solo si está pendiente: lo que falta cobrar, lo escribe ella
  originalItemId: Id | null;
  returnedQuantity: number | null;
  lines: { lotId: Id; variantId: Id; quantity: number; unitPrice: number }[];
}

export function addSale(s: AppState, d: SaleDraft): AppState {
  let itemId = s.sales.flatMap((x) => x.items).reduce((m, i) => Math.max(m, i.id), 0) + 1;
  const sale: Sale = {
    id: newId(s.sales),
    date: d.date,
    type: d.type,
    status: d.status,
    pendingAmount: d.status === 'PENDING' ? d.pendingAmount : null,
    originalItemId: d.originalItemId,
    returnedQuantity: d.returnedQuantity,
    items: d.lines.map((l) => ({ id: itemId++, ...l })),
  };
  return { ...s, sales: [...s.sales, sale] };
}

// Lo único que se puede corregir de una venta: por cada prenda, la prenda (con su color y talle), la cantidad y el
// precio cobrado; y el estado de pago. La fecha no se toca.
export interface SaleEdit {
  status: PaymentStatus;
  pendingAmount: number | null;
  items: { id: Id; lotId: Id; variantId: Id; quantity: number; unitPrice: number }[];
}

// Unidades de un ítem que ya se devolvieron en cambios.
export const returnedOfItem = (s: AppState, itemId: Id) =>
  s.sales.filter((x) => x.type === 'EXCHANGE' && x.originalItemId === itemId).reduce((a, x) => a + (x.returnedQuantity ?? 0), 0);

// Dentro de una misma venta, las líneas de la misma prenda, color y talle (misma variante) se suman en una sola:
// cantidad total y, si los precios eran distintos, el precio promedio (el total de la venta no cambia).
// Si dos de esas líneas ya tuvieron cambios no se pueden unir (cada cambio apunta a su línea), y quedan como están.
export function mergeSameLines(s: AppState, items: SaleItem[]): SaleItem[] {
  const out: SaleItem[] = [];
  for (const it of items) {
    const group = items.filter((x) => x.variantId === it.variantId);
    if (group.length === 1 || group.filter((x) => returnedOfItem(s, x.id) > 0).length > 1) { out.push(it); continue; }
    const keep = group.find((x) => returnedOfItem(s, x.id) > 0) ?? group[0]; // la línea con cambios es la que queda
    if (it.id !== keep.id) continue;
    const quantity = group.reduce((a, x) => a + x.quantity, 0);
    const amount = group.reduce((a, x) => a + x.quantity * x.unitPrice, 0);
    out.push({ ...keep, quantity, unitPrice: amount / quantity });
  }
  return out;
}

const applySaleEdit = (s: AppState, id: Id, e: SaleEdit): AppState => ({
  ...s,
  sales: s.sales.map((x) =>
    x.id !== id ? x : {
      ...x,
      status: e.status,
      pendingAmount: e.status === 'PENDING' ? e.pendingAmount : null,
      items: mergeSameLines(s, x.items.map((i) => {
        const n = e.items.find((y) => y.id === i.id);
        return n ? { ...i, lotId: n.lotId, variantId: n.variantId, quantity: n.quantity, unitPrice: n.unitPrice } : i;
      })),
    },
  ),
});

// Devuelve el motivo por el que la corrección no se puede guardar, o null si está bien.
// Regla de los talles: la prenda tiene que existir con ese color y ese talle, el talle tiene que ser uno de la
// lista definida y la cantidad no puede pasarse del stock.
export function validateSaleEdit(s: AppState, id: Id, e: SaleEdit): string | null {
  const sale = s.sales.find((x) => x.id === id);
  if (!sale) return 'No se encontró la venta.';
  for (const n of e.items) {
    const cur = sale.items.find((i) => i.id === n.id);
    if (!cur) return 'No se encontró una de las prendas de la venta.';
    const variant = s.variants.find((v) => v.id === n.variantId);
    if (!variant || variant.lotId !== n.lotId) return 'Elegí una prenda, color y talle que existan.';
    const changed = n.variantId !== cur.variantId;
    if (changed && !isValidSize(variant.size)) return `El talle "${variant.size}" no está en la lista de talles.`;
    if (changed && s.lots.find((l) => l.id === n.lotId)?.archived) return 'Esa prenda está archivada.';
    if (!Number.isInteger(n.quantity) || n.quantity < 1) return 'La cantidad tiene que ser 1 o más.';
    if (!(n.unitPrice > 0)) return 'Falta el precio cobrado de alguna prenda.';
    const returned = returnedOfItem(s, cur.id);
    if (returned > 0 && changed) return 'Esa prenda ya tuvo un cambio: no se puede cambiar de prenda ni de talle.';
    if (returned > 0 && n.quantity < returned) return `Ya se devolvieron ${returned} en un cambio: la cantidad no puede ser menor.`;
  }
  if (e.status === 'PENDING') {
    const total = e.items.reduce((a, i) => a + i.quantity * i.unitPrice, 0);
    if (!(e.pendingAmount != null && e.pendingAmount > 0)) return 'Escribí cuánto falta cobrar.';
    if (e.pendingAmount > total) return 'Lo que falta cobrar no puede ser más que el total de la venta.';
  }
  // el stock se controla con el estado ya corregido, solo en las prendas que toca esta corrección
  const touched = new Set([...sale.items.map((i) => i.variantId), ...e.items.map((i) => i.variantId)]);
  const d = derive(applySaleEdit(s, id, e));
  if ([...touched].some((v) => (d.variants.get(v)?.quedan ?? 0) < 0)) return 'Hay prendas que superan el stock disponible.';
  return null;
}

// Si la corrección no es válida, el estado queda igual (la pantalla muestra el motivo con validateSaleEdit).
export const updateSale = (s: AppState, id: Id, e: SaleEdit): AppState =>
  validateSaleEdit(s, id, e) ? s : applySaleEdit(s, id, e);

// Anular una venta la saca del historial; los cambios que apuntaban a ella también se van.
export function removeSale(s: AppState, id: Id): AppState {
  const sales = s.sales.filter((x) => x.id !== id);
  const ids = new Set(sales.flatMap((x) => x.items.map((i) => i.id)));
  return { ...s, sales: sales.filter((x) => x.originalItemId == null || ids.has(x.originalItemId)) };
}

// ---- prendas (lotes) y envíos: con ventas no se borra, se archiva
export const lotHasSales = (s: AppState, lotId: Id) => s.sales.some((x) => x.items.some((i) => i.lotId === lotId));
export const variantHasSales = (s: AppState, variantId: Id) => s.sales.some((x) => x.items.some((i) => i.variantId === variantId));
export const shipmentHasSales = (s: AppState, shipmentId: Id) =>
  s.lots.filter((l) => l.shipmentId === shipmentId).some((l) => lotHasSales(s, l.id));

export const updateLot = (s: AppState, id: Id, patch: Pick<Lot, 'name' | 'salePrice'>): AppState => ({
  ...s,
  lots: s.lots.map((l) => (l.id === id ? { ...l, ...patch } : l)),
});

export const setLotArchived = (s: AppState, id: Id, archived: boolean): AppState => ({
  ...s,
  lots: s.lots.map((l) => (l.id === id ? { ...l, archived } : l)),
});

export const setShipmentArchived = (s: AppState, id: Id, archived: boolean): AppState => ({
  ...s,
  lots: s.lots.map((l) => (l.shipmentId === id ? { ...l, archived } : l)),
});

// Solo se elimina lo que no tiene ventas. Si las tiene, el estado queda igual (hay que archivarlo).
export function removeLot(s: AppState, id: Id): AppState {
  if (lotHasSales(s, id)) return s;
  return { ...s, lots: s.lots.filter((l) => l.id !== id), variants: s.variants.filter((v) => v.lotId !== id) };
}

export function removeShipment(s: AppState, id: Id): AppState {
  if (shipmentHasSales(s, id)) return s;
  const lotIds = new Set(s.lots.filter((l) => l.shipmentId === id).map((l) => l.id));
  return {
    ...s,
    shipments: s.shipments.filter((x) => x.id !== id),
    lots: s.lots.filter((l) => !lotIds.has(l.id)),
    variants: s.variants.filter((v) => !lotIds.has(v.lotId)),
  };
}

// ---- envíos (con sus prendas y variantes)
export interface ShipmentRow {
  key: string;
  variantId: Id | null; // null = prenda nueva
  lotId: Id | null;
  name: string; // nombre de la prenda, ej. "Pollera Mini"
  color: string;
  size: string;
  initialQty: number;
  unitCost: number;
  // Precio de venta de la prenda. Si no se toca (null) arranca en el recomendado: costo + el % de Configuración.
  salePrice: number | null;
}

export interface ShipmentInput {
  id: Id | null; // null = envío nuevo
  wholesalerId: Id;
  date: string;
  freight: number;
  packaging: number;
  handling: number;
  rows: ShipmentRow[];
}

// Las filas con el mismo nombre forman una prenda (distintos colores y talles). Al editar se
// conservan los ids que ya existían. Si se quita una fila que ya tiene ventas no se guarda nada:
// hay que archivarla (la pantalla ya no deja quitarla).
export function saveShipment(s: AppState, input: ShipmentInput): AppState {
  const id = input.id ?? newId(s.shipments);
  const shipment = {
    id, wholesalerId: input.wholesalerId, date: input.date,
    freight: input.freight, packaging: input.packaging, handling: input.handling,
  };
  const shipments = input.id ? s.shipments.map((x) => (x.id === id ? shipment : x)) : [...s.shipments, shipment];

  const oldLots = s.lots.filter((l) => l.shipmentId === id);
  const oldLotIds = new Set(oldLots.map((l) => l.id));
  const oldVariants = s.variants.filter((v) => oldLotIds.has(v.lotId));

  const groups = new Map<string, ShipmentRow[]>();
  for (const r of input.rows) {
    const k = r.name.trim().toLowerCase();
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }

  // El precio de una prenda nueva arranca en el recomendado; si ella escribe otro, se usa ese.
  const garments = input.rows.reduce((a, r) => a + (r.initialQty > 0 ? r.initialQty : 0), 0);
  const perGarment = shippingPerGarment(shipmentCost(input), garments);
  const startPrice = (r: ShipmentRow) => recommendedPrice(garmentCost(r.unitCost, perGarment), s.settings.suggestedMarkupPct);

  let nextLot = newId(s.lots);
  let nextVariant = newId(s.variants);
  const usedLots = new Set<Id>();
  const newLots: Lot[] = [];
  const newVariants: Variant[] = [];

  for (const rows of groups.values()) {
    const wanted = rows.find((r) => r.lotId != null && !usedLots.has(r.lotId))?.lotId ?? null;
    const old = wanted != null ? oldLots.find((l) => l.id === wanted) : undefined;
    const lotId = old?.id ?? nextLot++;
    usedLots.add(lotId);
    newLots.push({ id: lotId, shipmentId: id, name: rows[0].name.trim(), salePrice: rows[0].salePrice != null && rows[0].salePrice > 0 ? rows[0].salePrice : (old?.salePrice ?? startPrice(rows[0])), archived: old?.archived ?? false });
    for (const r of rows) {
      const oldV = r.variantId != null ? oldVariants.find((v) => v.id === r.variantId) : undefined;
      newVariants.push({ id: oldV?.id ?? nextVariant++, lotId, color: r.color.trim(), size: r.size.trim(), unitCost: r.unitCost, initialQty: r.initialQty });
    }
  }

  const kept = new Set(newVariants.map((v) => v.id));
  if (oldVariants.some((v) => !kept.has(v.id) && variantHasSales(s, v.id))) return s;

  // si una variante pasó a otra prenda del mismo envío, sus ventas la siguen
  const lotOfVariant = new Map(newVariants.map((v) => [v.id, v.lotId]));
  return {
    ...s,
    shipments,
    lots: [...s.lots.filter((l) => l.shipmentId !== id), ...newLots],
    variants: [...s.variants.filter((v) => !oldLotIds.has(v.lotId)), ...newVariants],
    sales: s.sales.map((x) => ({ ...x, items: x.items.map((i) => ({ ...i, lotId: lotOfVariant.get(i.variantId) ?? i.lotId })) })),
  };
}
