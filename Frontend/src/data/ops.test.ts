import { describe, expect, it } from 'vitest';
import {
  addSale, newId, removeLot, removeSale, removeShipment, removeWholesaler, saveShipment, setLotArchived,
  setShipmentArchived, updateSale, upsertWholesaler, validateSaleEdit,
} from './ops';
import type { SaleEdit } from './ops';
import type { ShipmentRow } from './ops';
import { seed } from './seed';

const fresh = () => structuredClone(seed);
const row = (over: Partial<ShipmentRow>): ShipmentRow => ({
  key: 'k', variantId: null, lotId: null, name: 'Nuevo', color: 'Rojo', size: 'M', initialQty: 2, unitCost: 1000, salePrice: null, ...over,
});

describe('mayoristas', () => {
  it('alta y modificación', () => {
    const s = upsertWholesaler(fresh(), { id: newId(seed.wholesalers), name: 'Mayorista D', contact: '', carrier: '' });
    expect(s.wholesalers.map((w) => w.name)).toContain('Mayorista D');
    const s2 = upsertWholesaler(s, { id: 1, name: 'Mayorista A2', contact: '', carrier: '' });
    expect(s2.wholesalers.find((w) => w.id === 1)?.name).toBe('Mayorista A2');
  });
  it('no elimina uno con envíos, sí uno sin envíos', () => {
    expect(removeWholesaler(fresh(), 1).wholesalers).toHaveLength(3);
    expect(removeWholesaler(fresh(), 3).wholesalers.map((w) => w.id)).toEqual([1, 2]);
  });
});

describe('envíos', () => {
  it('las filas con el mismo nombre forman una prenda y el envío puede costar 0', () => {
    const s = saveShipment(fresh(), {
      id: null, wholesalerId: 2, date: '2026-11-16', freight: 0, packaging: 0, handling: 0,
      rows: [row({ name: 'Remera Lola', color: 'Blanco', size: 'S' }), row({ name: 'remera lola', color: 'Blanco', size: 'M' }), row({ name: 'Short Sol' })],
    });
    const lots = s.lots.filter((l) => l.shipmentId === 5);
    expect(lots.map((l) => l.name)).toEqual(['Remera Lola', 'Short Sol']);
    expect(s.variants.filter((v) => v.lotId === lots[0].id)).toHaveLength(2);
    expect(lots[0].archived).toBe(false);
    expect(lots[0].salePrice).toBe(1500); // costo 1.000 + 50% recomendado
  });
  it('el precio arranca en el recomendado y si ella escribe otro, se usa ese', () => {
    const base = { id: null, wholesalerId: 2, date: '2026-11-16', freight: 0, packaging: 0, handling: 0 };
    const auto = saveShipment(fresh(), { ...base, rows: [row({ name: 'Falda A', unitCost: 20000 })] });
    expect(auto.lots.find((l) => l.name === 'Falda A')?.salePrice).toBe(30000);
    const manual = saveShipment(fresh(), { ...base, rows: [row({ name: 'Falda B', unitCost: 20000, salePrice: 70000 })] });
    expect(manual.lots.find((l) => l.name === 'Falda B')?.salePrice).toBe(70000);
  });
  it('al editar conserva ids y ventas', () => {
    const base = fresh();
    const rows = base.variants.filter((v) => v.lotId === 1).map((v) =>
      row({ variantId: v.id, lotId: 1, name: 'Pollera Alexa', color: v.color, size: v.size, initialQty: v.initialQty, unitCost: 21000, salePrice: 33000 }));
    const s = saveShipment(base, { id: 1, wholesalerId: 1, date: '2026-10-20', freight: 9000, packaging: 0, handling: 0, rows });
    expect(s.shipments.find((x) => x.id === 1)?.freight).toBe(9000);
    expect(s.variants.find((v) => v.id === 1)?.unitCost).toBe(21000);
    expect(s.sales).toHaveLength(8);
  });
  it('no deja quitar una prenda que ya tiene ventas', () => {
    const base = fresh();
    const v1 = base.variants.find((v) => v.id === 1)!;
    const s = saveShipment(base, {
      id: 1, wholesalerId: 1, date: '2026-10-20', freight: 9000, packaging: 0, handling: 0,
      rows: [row({ variantId: 1, lotId: 1, name: 'Pollera Alexa', color: v1.color, size: v1.size, initialQty: 5, unitCost: 19000 })],
    });
    expect(s).toBe(base);
  });
  it('con ventas no se elimina, se archiva; sin ventas sí se elimina', () => {
    expect(removeShipment(fresh(), 1)).toEqual(fresh());
    const a = setShipmentArchived(fresh(), 1, true);
    expect(a.lots.filter((l) => l.shipmentId === 1).every((l) => l.archived)).toBe(true);
    expect(a.sales).toHaveLength(8);
    const withNew = saveShipment(fresh(), { id: null, wholesalerId: 3, date: '2026-11-16', freight: 0, packaging: 0, handling: 0, rows: [row({})] });
    const removed = removeShipment(withNew, 5);
    expect(removed.shipments).toHaveLength(4);
    expect(removed.lots).toHaveLength(5);
  });
});

describe('prendas', () => {
  it('con ventas no se elimina, sin ventas sí', () => {
    expect(removeLot(fresh(), 1)).toEqual(fresh());
    const s = removeLot(fresh(), 4);
    expect(s.lots.map((l) => l.id)).toEqual([1, 2, 3, 5]);
    expect(s.variants.some((v) => v.lotId === 4)).toBe(false);
  });
  it('archivar y desarchivar', () => {
    const s = setLotArchived(fresh(), 1, true);
    expect(s.lots.find((l) => l.id === 1)?.archived).toBe(true);
    expect(setLotArchived(s, 1, false).lots.find((l) => l.id === 1)?.archived).toBe(false);
  });
});

describe('ventas', () => {
  it('alta, modificación y baja', () => {
    const s = addSale(fresh(), {
      date: '2026-11-16T10:00', type: 'SALE', status: 'PAID', pendingAmount: null, originalItemId: null, returnedQuantity: null,
      lines: [{ lotId: 3, variantId: 5, quantity: 2, unitPrice: 22500 }],
    });
    const sale = s.sales.at(-1)!;
    expect(sale.id).toBe(9);
    expect(sale.items[0].id).toBe(9);
    const s2 = updateSale(s, 9, { status: 'PAID', pendingAmount: null, items: [{ id: 9, lotId: 3, variantId: 5, quantity: 3, unitPrice: 20000 }] });
    expect(s2.sales.at(-1)?.items[0]).toMatchObject({ quantity: 3, unitPrice: 20000 });
    expect(removeSale(s2, 9).sales).toHaveLength(8);
  });
  it('un cambio guarda la venta original y lo devuelto', () => {
    const s = addSale(fresh(), {
      date: '2026-11-16T10:00', type: 'EXCHANGE', status: 'PAID', pendingAmount: null, originalItemId: 5, returnedQuantity: 1,
      lines: [{ lotId: 3, variantId: 5, quantity: 1, unitPrice: 22500 }],
    });
    expect(s.sales.at(-1)).toMatchObject({ type: 'EXCHANGE', originalItemId: 5, returnedQuantity: 1 });
    // si se anula la venta original, el cambio que apuntaba a ella también se va
    expect(removeSale(s, 5).sales.some((x) => x.type === 'EXCHANGE')).toBe(false);
  });
});

describe('estado de pago', () => {
  const draft = { date: '2026-11-16T10:00', type: 'SALE' as const, originalItemId: null, returnedQuantity: null, lines: [{ lotId: 3, variantId: 5, quantity: 1, unitPrice: 22500 }] };
  it('una venta nueva puede quedar pendiente con el monto que escribe ella', () => {
    const s = addSale(fresh(), { ...draft, status: 'PENDING', pendingAmount: 10000 });
    expect(s.sales.at(-1)).toMatchObject({ status: 'PENDING', pendingAmount: 10000 });
  });
  it('si está pagada no guarda monto pendiente', () => {
    const s = addSale(fresh(), { ...draft, status: 'PAID', pendingAmount: 5000 });
    expect(s.sales.at(-1)).toMatchObject({ status: 'PAID', pendingAmount: null });
  });
  it('al marcar como pagada se borra lo que faltaba', () => {
    const base = fresh();
    const sale = base.sales.find((x) => x.status === 'PENDING')!;
    const it = sale.items[0];
    const s = updateSale(base, sale.id, { status: 'PAID', pendingAmount: null, items: [{ id: it.id, lotId: it.lotId, variantId: it.variantId, quantity: it.quantity, unitPrice: it.unitPrice }] });
    expect(s.sales.find((x) => x.id === sale.id)).toMatchObject({ status: 'PAID', pendingAmount: null });
  });
});

describe('editar una venta', () => {
  const sale = (s = fresh()) => s.sales.find((x) => x.id === 8)!; // Pantalón Cargo Negro M, 1 u. a $21.000, pendiente
  const edit = (over: Partial<SaleEdit['items'][number]> = {}, rest: Partial<SaleEdit> = {}): SaleEdit => {
    const it = sale().items[0];
    return { status: 'PAID', pendingAmount: null, items: [{ id: it.id, lotId: it.lotId, variantId: it.variantId, quantity: it.quantity, unitPrice: it.unitPrice, ...over }], ...rest };
  };
  it('se puede cambiar la cantidad, el talle y el precio cobrado', () => {
    const s = updateSale(fresh(), 8, edit({ variantId: 8, quantity: 2, unitPrice: 20000 })); // Negro L tiene 3
    expect(sale(s).items[0]).toMatchObject({ variantId: 8, quantity: 2, unitPrice: 20000 });
  });
  it('se puede cambiar de prenda', () => {
    const s = updateSale(fresh(), 8, edit({ lotId: 3, variantId: 5 })); // Pantalón Wide Leg Negro M
    expect(sale(s).items[0]).toMatchObject({ lotId: 3, variantId: 5 });
  });
  it('regla de los talles: tiene que existir esa prenda con ese color y talle', () => {
    expect(validateSaleEdit(fresh(), 8, edit({ variantId: 3 }))).toMatch(/existan/); // Top Vanina no es del lote 5
    expect(validateSaleEdit(fresh(), 8, edit({ variantId: 99 }))).toMatch(/existan/);
  });
  it('regla de los talles: solo los de la lista', () => {
    const base = fresh();
    base.variants.push({ id: 11, lotId: 5, color: 'Negro', size: 'XXL', unitCost: 13000, initialQty: 2 });
    expect(validateSaleEdit(base, 8, edit({ variantId: 11 }))).toMatch(/lista de talles/);
    base.variants[10].size = 'Talle Único';
    expect(validateSaleEdit(base, 8, edit({ variantId: 11 }))).toBeNull();
  });
  it('no deja pasarse del stock ni poner cantidad 0', () => {
    expect(validateSaleEdit(fresh(), 8, edit({ quantity: 5 }))).toMatch(/stock/); // Negro M: 4 en total, 1 ya vendida
    expect(validateSaleEdit(fresh(), 8, edit({ quantity: 0 }))).toMatch(/cantidad/);
    expect(updateSale(fresh(), 8, edit({ quantity: 5 }))).toEqual(fresh());
  });
  it('pendiente: pide el monto y no puede pasar del total', () => {
    expect(validateSaleEdit(fresh(), 8, edit({}, { status: 'PENDING', pendingAmount: null }))).toMatch(/falta cobrar/);
    expect(validateSaleEdit(fresh(), 8, edit({}, { status: 'PENDING', pendingAmount: 30000 }))).toMatch(/más que el total/);
    expect(validateSaleEdit(fresh(), 8, edit({}, { status: 'PENDING', pendingAmount: 5000 }))).toBeNull();
  });
  it('una prenda que ya tuvo un cambio no cambia de talle ni baja de lo devuelto', () => {
    const base = addSale(fresh(), {
      date: '2026-11-16T10:00', type: 'EXCHANGE', status: 'PAID', pendingAmount: null, originalItemId: 8, returnedQuantity: 1,
      lines: [{ lotId: 5, variantId: 8, quantity: 1, unitPrice: 21000 }],
    });
    expect(validateSaleEdit(base, 8, edit({ variantId: 8 }))).toMatch(/ya tuvo un cambio/);
    expect(validateSaleEdit(base, 8, edit({ unitPrice: 20000 }))).toBeNull();
  });
});

describe('líneas iguales en la misma venta', () => {
  // venta nueva con dos líneas: Pantalón Cargo Negro M ($21.000) y Negro L ($22.000)
  const two = () => addSale(fresh(), {
    date: '2026-11-16T10:00', type: 'SALE', status: 'PAID', pendingAmount: null, originalItemId: null, returnedQuantity: null,
    lines: [{ lotId: 5, variantId: 7, quantity: 1, unitPrice: 21000 }, { lotId: 5, variantId: 8, quantity: 1, unitPrice: 22000 }],
  });
  const lines = (s: ReturnType<typeof two>) => s.sales.at(-1)!.items;
  it('si al editar quedan con la misma prenda, color y talle, se suman', () => {
    const s = two();
    const [a, b] = lines(s);
    const edited = updateSale(s, 9, { status: 'PAID', pendingAmount: null, items: [
      { id: a.id, lotId: 5, variantId: 7, quantity: 1, unitPrice: 21000 },
      { id: b.id, lotId: 5, variantId: 7, quantity: 1, unitPrice: 21000 },
    ] });
    expect(lines(edited)).toHaveLength(1);
    expect(lines(edited)[0]).toMatchObject({ id: a.id, variantId: 7, quantity: 2, unitPrice: 21000 });
  });
  it('con precios distintos queda el precio promedio y el total de la venta no cambia', () => {
    const s = two();
    const [a, b] = lines(s);
    const edited = updateSale(s, 9, { status: 'PAID', pendingAmount: null, items: [
      { id: a.id, lotId: 5, variantId: 7, quantity: 1, unitPrice: 21000 },
      { id: b.id, lotId: 5, variantId: 7, quantity: 1, unitPrice: 22000 },
    ] });
    const [m] = lines(edited);
    expect(m.quantity).toBe(2);
    expect(m.quantity * m.unitPrice).toBe(43000);
  });
  it('no suma con líneas de otras ventas ni toca las que son distintas', () => {
    const s = two();
    const [a, b] = lines(s);
    const edited = updateSale(s, 9, { status: 'PAID', pendingAmount: null, items: [
      { id: a.id, lotId: 5, variantId: 7, quantity: 1, unitPrice: 21000 },
      { id: b.id, lotId: 5, variantId: 8, quantity: 1, unitPrice: 22000 },
    ] });
    expect(lines(edited)).toHaveLength(2);
    expect(edited.sales.find((x) => x.id === 8)?.items).toHaveLength(1); // la venta 8 también es Negro M y sigue sola
  });
  it('la suma respeta el stock', () => {
    const s = two();
    const [a, b] = lines(s);
    const items = [{ id: a.id, lotId: 5, variantId: 7, quantity: 3, unitPrice: 21000 }, { id: b.id, lotId: 5, variantId: 7, quantity: 3, unitPrice: 21000 }];
    expect(validateSaleEdit(s, 9, { status: 'PAID', pendingAmount: null, items })).toMatch(/stock/);
  });
});
