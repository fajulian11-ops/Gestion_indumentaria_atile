export type Id = number;

export interface Wholesaler { id: Id; name: string; contact: string; carrier: string }
export interface Shipment {
  id: Id;
  wholesalerId: Id;
  date: string; // YYYY-MM-DD
  freight: number; // puede ser 0
  packaging: number; // puede ser 0
  handling: number; // puede ser 0
}

export type LotStatus = 'NO_SALES' | 'RECOVERING' | 'RECOVERED';

// Lote = una prenda con su nombre (ej. "Pollera Alexa") dentro de un envío.
// En pantalla no se habla de "lotes": se habla de la prenda y del envío en que llegó.
export interface Lot {
  id: Id;
  shipmentId: Id;
  name: string;
  salePrice: number;
  archived: boolean;
}

export interface Variant {
  id: Id;
  lotId: Id;
  color: string;
  size: string;
  unitCost: number;
  initialQty: number;
}

export interface SaleItem { id: Id; lotId: Id; variantId: Id; quantity: number; unitPrice: number }
export type SaleType = 'SALE' | 'EXCHANGE';
export type PaymentStatus = 'PAID' | 'PENDING';
export interface Sale {
  id: Id;
  date: string; // YYYY-MM-DDTHH:mm
  type: SaleType;
  status: PaymentStatus;
  pendingAmount: number | null; // lo que falta cobrar: lo escribe ella, solo si está pendiente
  originalItemId: Id | null; // solo en cambios
  returnedQuantity: number | null; // solo en cambios
  items: SaleItem[];
}

export interface Settings { suggestedMarkupPct: number }

// Costos, stock y ganancia no se guardan: se calculan al leer (src/data/derive.ts).
export interface AppState {
  wholesalers: Wholesaler[];
  shipments: Shipment[];
  lots: Lot[];
  variants: Variant[];
  sales: Sale[];
  settings: Settings;
}
