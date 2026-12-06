// Tipos del dominio: reflejan el schema de Prisma.
// Los montos (Decimal en la base) se manejan en pesos como number en el frontend.
// Las fechas llegan como string ISO desde la API.

export type Money = number;

export interface Wholesaler {
  id: number;
  name: string;
  contact: string | null;
  carrier: string | null; // transporte que usa (Andreani u otro)
}

export interface Shipment {
  id: number;
  wholesalerId: number;
  date: string;
  freight: Money; // flete
  packaging: Money; // embalaje
  handling: Money; // traslado al transporte
}

// Lote = una prenda con su nombre (ej. "Pollera Alexa") que ingresa en un envío.
export interface Lot {
  id: number;
  shipmentId: number;
  name: string;
  salePrice: Money; // precio de venta actual (lo pone ella)
  archived: boolean; // oculto en Stock y Ventas, pero sus ventas siguen contando
}

// Color + talle dentro de un lote.
export interface LotVariant {
  id: number;
  lotId: number;
  color: string;
  size: string;
  unitCost: Money; // costo del mayorista por prenda
  initialQty: number; // cantidad que ingresó
}

export type SaleType = 'SALE' | 'EXCHANGE';
export type PaymentStatus = 'PAID' | 'PENDING';

export interface Sale {
  id: number;
  date: string;
  type: SaleType;
  status: PaymentStatus;
  pendingAmount: Money | null; // lo que falta cobrar: lo escribe ella, no se calcula
  // Solo en cambios: el ítem de la venta original que se anula y cuántas unidades se devuelven.
  originalItemId: number | null;
  returnedQuantity: number | null;
}

export interface SaleItem {
  id: number;
  saleId: number;
  lotId: number;
  lotVariantId: number;
  quantity: number;
  unitPrice: Money; // precio realmente cobrado
}

export interface PriceHistory {
  id: number;
  lotId: number;
  price: Money;
  changedAt: string;
}

export interface Settings {
  suggestedMarkupPct: number; // suggested_markup_pct, valor inicial 50
}
