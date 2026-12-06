import { describe, expect, it } from 'vitest';
import { derive, monthReport, monthsWithSales } from './derive';
import { addSale } from './ops';
import { allocate, pickRows } from './picker';
import { saveShipment } from './ops';
import { seed } from './seed';
import { stockCards } from './stockView';

const fresh = () => structuredClone(seed);

describe('cálculos conectados a los datos', () => {
  const d = derive(seed);
  it('costo del envío, por prenda y por lote', () => {
    expect(d.shipments.get(3)).toEqual({ cost: 24000, garments: 24, perGarment: 1000 });
    expect(d.lots.get(1)?.cost).toBe(160000);
    expect(d.lots.get(3)?.cost).toBe(180000);
    expect(d.lots.get(5)?.cost).toBe(168000);
    expect(d.variants.get(7)).toMatchObject({ costPerGarment: 14000, quedan: 3 });
  });
  it('stock, recuperado y ganancia por prenda', () => {
    expect(d.lots.get(1)).toMatchObject({ ingresaron: 8, vendidas: 5, quedan: 3, sold: 165000, profit: 5000, status: 'RECOVERED' });
    expect(d.lots.get(2)).toMatchObject({ quedan: 7, sold: 49500, profit: 0, status: 'RECOVERING', recoveredPct: 49.5 });
    expect(d.lots.get(4)).toMatchObject({ sold: 0, status: 'NO_SALES' });
  });
  it('un envío sin flete, embalaje ni traslado cuesta 0 de envío', () => {
    const s = saveShipment(fresh(), { id: null, wholesalerId: 2, date: '2026-11-16', freight: 0, packaging: 0, handling: 0,
      rows: [{ key: 'a', variantId: null, lotId: null, name: 'Short Sol', color: 'Rojo', size: 'M', initialQty: 4, unitCost: 5000, salePrice: null }] });
    const x = derive(s);
    expect(x.shipments.get(5)).toEqual({ cost: 0, garments: 4, perGarment: 0 });
    expect(x.lots.get(6)?.cost).toBe(20000);
  });
  it('ganancia mensual: cuenta en el mes en que se supera el costo', () => {
    expect(monthsWithSales(d)).toEqual(['2026-11', '2026-10']);
    const nov = monthReport(seed, d, '2026-11');
    expect(nov).toMatchObject({ soldInMonth: 103500, units: 5, profit: 5000 });
    expect(nov.lots.map((l) => [l.lot.name, l.soldInMonth, l.profit])).toEqual([
      ['Pollera Alexa', 33000, 5000], ['Top Vanina', 49500, 0], ['Pantalón Cargo', 21000, 0],
    ]);
    const alexa = nov.lots[0];
    expect(alexa).toMatchObject({ unitsInMonth: 1, unitsTotal: 5, accumulated: 165000 });
    expect(alexa.variants.find((v) => v.variant.id === 1)).toMatchObject({ unitsInMonth: 1, unitsTotal: 3, quedan: 2 });
    expect(monthReport(seed, d, '2026-10').profit).toBe(0);
  });
  it('un cambio anula la venta en su mes original y devuelve el stock', () => {
    // la venta 5 (15/11) se cambia el 16/11 por otra prenda
    const s = addSale(fresh(), {
      date: '2026-11-16T10:00', type: 'EXCHANGE', status: 'PAID', pendingAmount: null, originalItemId: 5, returnedQuantity: 1,
      lines: [{ lotId: 5, variantId: 8, quantity: 1, unitPrice: 21500 }],
    });
    const x = derive(s);
    expect(x.variants.get(1)?.quedan).toBe(3); // volvió la pollera Negro M
    expect(x.variants.get(8)?.quedan).toBe(2);
    expect(x.lots.get(1)).toMatchObject({ sold: 132000, profit: 0 }); // ya no pasa el costo
    const nov = monthReport(s, x, '2026-11');
    expect(nov.lots.find((l) => l.lot.id === 1)).toBeUndefined(); // esa venta ya no existe
    expect(nov.lots.find((l) => l.lot.id === 5)?.soldInMonth).toBe(42500);
  });
});

describe('stock por prenda', () => {
  const d = derive(seed);
  const all = { query: '', wholesalerId: 'all' as const, onlyInStock: true, showArchived: false };
  it('buscar "pantalones" trae todos los pantalones de todos los mayoristas, por talle y color', () => {
    const cards = stockCards(seed, d, { ...all, query: 'pantalones' });
    expect(cards.map((c) => c.lot.name)).toEqual(['Pantalón Astronova', 'Pantalón Cargo', 'Pantalón Wide Leg']);
    const cargo = cards[1];
    expect(cargo.wholesaler?.name).toBe('Mayorista B');
    expect(cargo.sizes.map((z) => [z.size, z.items.map((i) => `${i.variant.color} ${i.quedan}`)])).toEqual([
      ['M', ['Marrón 3', 'Negro 3']], ['L', ['Marrón 2', 'Negro 3']],
    ]);
    expect(cargo.unitsShown).toBe(11);
  });
  it('filtra por color, talle y mayorista', () => {
    expect(stockCards(seed, d, { ...all, query: 'pantalon negro l' }).map((c) => c.lot.name)).toEqual(['Pantalón Cargo']);
    expect(stockCards(seed, d, { ...all, wholesalerId: 2 }).map((c) => c.lot.name)).toEqual(['Pantalón Cargo']);
  });
  it('las archivadas se ocultan salvo que se pidan', () => {
    const s = fresh();
    s.lots[0].archived = true;
    expect(stockCards(s, derive(s), all).some((c) => c.lot.id === 1)).toBe(false);
    expect(stockCards(s, derive(s), { ...all, showArchived: true }).some((c) => c.lot.id === 1)).toBe(true);
  });
});

describe('vender desde el stock', () => {
  const d = derive(seed);
  it('se busca por prenda y color, sin mayorista', () => {
    const rows = pickRows(seed, d, new Map(), 'pantalones negro m');
    expect(rows.map((r) => `${r.name} ${r.color} ${r.size} ${r.stock}`)).toEqual([
      'Pantalón Cargo Negro M 3', 'Pantalón Wide Leg Negro M 12',
    ]);
  });
  it('descuenta primero del envío más viejo y no pasa del stock', () => {
    const s = saveShipment(fresh(), { id: null, wholesalerId: 2, date: '2026-11-16', freight: 0, packaging: 0, handling: 0,
      rows: [{ key: 'a', variantId: null, lotId: null, name: 'Pollera Alexa', color: 'Negro', size: 'M', initialQty: 5, unitCost: 21000, salePrice: null }] });
    const x = derive(s);
    const [row] = pickRows(s, x, new Map(), 'pollera alexa negro m');
    expect(row.stock).toBe(7); // 2 del envío viejo + 5 del nuevo
    expect(row.price).toBe(33000); // el precio sale del envío más viejo
    expect(allocate(row, 4)).toEqual([
      { lotId: 1, variantId: 1, quantity: 2, unitPrice: 33000 },
      { lotId: 6, variantId: 11, quantity: 2, unitPrice: 31500 },
    ]);
    expect(allocate(row, 99).reduce((a, l) => a + l.quantity, 0)).toBe(7);
    // lo que ya está en la venta en curso no se vuelve a ofrecer
    expect(pickRows(s, x, new Map([[1, 2]]), 'pollera alexa negro m')[0].stock).toBe(5);
  });
});
