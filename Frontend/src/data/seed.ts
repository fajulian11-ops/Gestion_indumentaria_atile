import type { AppState, Sale } from '../types/models';

// Datos de ejemplo de la maqueta. Todo lo demás (costos, stock, ganancia) se calcula.
const sale = (id: number, date: string, lotId: number, variantId: number, quantity: number, unitPrice: number): Sale => ({
  id, date, type: 'SALE', status: 'PAID', pendingAmount: null, originalItemId: null, returnedQuantity: null,
  items: [{ id, lotId, variantId, quantity, unitPrice }],
});

export const seed: AppState = {
  settings: { suggestedMarkupPct: 50 },
  wholesalers: [
    { id: 1, name: 'Mayorista A', contact: '', carrier: 'Andreani' },
    { id: 2, name: 'Mayorista B', contact: '', carrier: '' },
    { id: 3, name: 'Mayorista C', contact: '', carrier: '' },
  ],
  shipments: [
    { id: 1, wholesalerId: 1, date: '2026-10-20', freight: 6000, packaging: 1500, handling: 500 },
    { id: 2, wholesalerId: 1, date: '2026-11-03', freight: 8000, packaging: 1500, handling: 500 },
    { id: 3, wholesalerId: 1, date: '2026-11-15', freight: 22000, packaging: 1500, handling: 500 },
    { id: 4, wholesalerId: 2, date: '2026-11-12', freight: 10000, packaging: 2000, handling: 0 },
  ],
  lots: [
    { id: 1, shipmentId: 1, name: 'Pollera Alexa', salePrice: 33000, archived: false },
    { id: 2, shipmentId: 2, name: 'Top Vanina', salePrice: 16500, archived: false },
    { id: 3, shipmentId: 3, name: 'Pantalón Wide Leg', salePrice: 22500, archived: false },
    { id: 4, shipmentId: 3, name: 'Pantalón Astronova', salePrice: 16500, archived: false },
    { id: 5, shipmentId: 4, name: 'Pantalón Cargo', salePrice: 21000, archived: false },
  ],
  variants: [
    { id: 1, lotId: 1, color: 'Negro', size: 'M', unitCost: 19000, initialQty: 5 },
    { id: 2, lotId: 1, color: 'Negro', size: 'L', unitCost: 19000, initialQty: 3 },
    { id: 3, lotId: 2, color: 'Blanco', size: 'S', unitCost: 9000, initialQty: 5 },
    { id: 4, lotId: 2, color: 'Blanco', size: 'M', unitCost: 9000, initialQty: 5 },
    { id: 5, lotId: 3, color: 'Negro', size: 'M', unitCost: 14000, initialQty: 12 },
    { id: 6, lotId: 4, color: 'Gris', size: 'S', unitCost: 10000, initialQty: 12 },
    { id: 7, lotId: 5, color: 'Negro', size: 'M', unitCost: 13000, initialQty: 4 },
    { id: 8, lotId: 5, color: 'Negro', size: 'L', unitCost: 13000, initialQty: 3 },
    { id: 9, lotId: 5, color: 'Marrón', size: 'M', unitCost: 13000, initialQty: 3 },
    { id: 10, lotId: 5, color: 'Marrón', size: 'L', unitCost: 13000, initialQty: 2 },
  ],
  sales: [
    sale(1, '2026-10-22T15:00', 1, 1, 1, 33000),
    sale(2, '2026-10-25T15:00', 1, 2, 1, 33000),
    sale(3, '2026-10-28T15:00', 1, 1, 1, 33000),
    sale(4, '2026-10-30T15:00', 1, 2, 1, 33000),
    sale(5, '2026-11-15T11:42', 1, 1, 1, 33000),
    sale(6, '2026-11-10T10:15', 2, 3, 1, 16500),
    sale(7, '2026-11-15T10:15', 2, 3, 2, 16500),
    { ...sale(8, '2026-11-14T16:30', 5, 7, 1, 21000), status: 'PENDING', pendingAmount: 10000 }, // ejemplo de venta pendiente
  ],
};
