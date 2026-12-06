import { repartir, aCentavos } from "./dinero";
import { costoRealUnidad, gananciaLote, gananciaPeriodo, inversionLote, inversionRecuperada, tomarDeLotes } from "./lotes";
import { estadoStock } from "./stock";
import { rangoDePeriodo, rangoEntreFechas } from "./periodo";
import { agruparRenglones, conceptoPrimerPago, mismasPrendas } from "./ventas";
import { fechaDeVenta, fechaISO } from "../comun/formato";

describe("repartir (envío y descuentos)", () => {
  it("reparte según el peso y no pierde ni sobra ningún centavo", () => {
    const partes = repartir(aCentavos(20000), [160000, 160000, 190000]);
    expect(partes).toEqual([627451, 627451, 745098]);
    expect(partes.reduce((s, p) => s + p, 0)).toBe(2000000);
  });
  it("reparte 100 entre tres partes iguales sin perder centavos", () => {
    const partes = repartir(100, [1, 1, 1]);
    expect(partes.reduce((s, p) => s + p, 0)).toBe(100);
    expect(Math.max(...partes) - Math.min(...partes)).toBe(1);
  });
  it("sin pesos reparte en partes iguales", () => {
    expect(repartir(10, [0, 0])).toEqual([5, 5]);
  });
});

describe("lotes", () => {
  const lote = { mayorista: 10000, cantidad: 10, gastosAsignados: 10000, recaudado: 0 };
  it("la inversión incluye mercadería y gastos", () => {
    expect(inversionLote(lote)).toBe(110000);
    expect(costoRealUnidad(lote)).toBe(11000);
  });
  it("tabla del documento: la ganancia es 0 hasta superar la inversión", () => {
    const g = (r: number) => gananciaLote({ ...lote, recaudado: r });
    expect([50000, 100000, 110000, 120000, 150000].map(g)).toEqual([0, 0, 0, 10000, 40000]);
  });
  it("la inversión se considera recuperada al alcanzarla", () => {
    expect(inversionRecuperada({ ...lote, recaudado: 109999.99 })).toBe(false);
    expect(inversionRecuperada({ ...lote, recaudado: 110000 })).toBe(true);
  });
  it("cada lote es independiente aunque el segundo sea más caro", () => {
    const a = { mayorista: 6500, cantidad: 30, gastosAsignados: 3000, recaudado: 0 };
    const b = { mayorista: 7500, cantidad: 30, gastosAsignados: 3000, recaudado: 0 };
    expect(costoRealUnidad(a)).toBe(6600);
    expect(costoRealUnidad(b)).toBe(7600);
  });
});

describe("tomarDeLotes (el más antiguo primero)", () => {
  const lotes = [{ id: 1, quedan: 3 }, { id: 2, quedan: 0 }, { id: 3, quedan: 10 }];
  it("pasa al siguiente lote cuando el primero se agota", () => {
    expect(tomarDeLotes(lotes, 5)).toEqual([{ loteId: 1, cantidad: 3 }, { loteId: 3, cantidad: 2 }]);
  });
  it("devuelve null si no alcanza el stock total", () => {
    expect(tomarDeLotes(lotes, 14)).toBeNull();
    expect(tomarDeLotes(lotes, 13)).not.toBeNull();
  });
});

describe("ganancia por período", () => {
  it("un lote que recupera la inversión a mitad de mes aporta solo el excedente", () => {
    const eventos = [
      { fecha: new Date("2026-11-05T12:00:00Z"), importeCentavos: 9000000 },
      { fecha: new Date("2026-11-20T12:00:00Z"), importeCentavos: 4000000 },
    ];
    const r = gananciaPeriodo(11000000, eventos, new Date("2026-11-01T03:00:00Z"), new Date("2026-12-01T03:00:00Z"));
    expect(r.recaudadoCentavos).toBe(13000000);
    expect(r.gananciaCentavos).toBe(2000000);
  });
  it("lo recaudado antes del período cuenta para recuperar la inversión", () => {
    const eventos = [
      { fecha: new Date("2026-10-10T12:00:00Z"), importeCentavos: 10000000 },
      { fecha: new Date("2026-11-10T12:00:00Z"), importeCentavos: 3000000 },
    ];
    const r = gananciaPeriodo(11000000, eventos, new Date("2026-11-01T03:00:00Z"), new Date("2026-12-01T03:00:00Z"));
    expect(r.gananciaCentavos).toBe(2000000);
  });
});

describe("estado de stock y períodos", () => {
  it("sin / bajo / normal", () => {
    expect([estadoStock(0, 3), estadoStock(3, 3), estadoStock(4, 3)]).toEqual(["sin", "bajo", "normal"]);
  });
  it("calcula los rangos en hora argentina", () => {
    const { desde, hasta } = rangoDePeriodo("Este mes", new Date("2026-11-20T15:00:00Z"));
    expect(desde.toISOString()).toBe("2026-11-01T03:00:00.000Z");
    expect(hasta.toISOString()).toBe("2026-12-01T03:00:00.000Z");
    expect(rangoDePeriodo("Mes anterior", new Date("2026-01-15T15:00:00Z")).desde.toISOString()).toBe("2025-12-01T03:00:00.000Z");
    expect(rangoDePeriodo("Últimos 3 meses", new Date("2026-11-20T15:00:00Z")).desde.toISOString()).toBe("2026-09-01T03:00:00.000Z");
  });
  it("rango entre dos fechas: incluye los dos días y rechaza fechas inválidas", () => {
    const r = rangoEntreFechas("2026-11-10", "2026-11-30")!;
    expect(r.desde.toISOString()).toBe("2026-11-10T03:00:00.000Z");
    expect(r.hasta.toISOString()).toBe("2026-12-01T03:00:00.000Z");
    expect(rangoEntreFechas("2026-11-15", "2026-11-15")).not.toBeNull();
    expect(rangoEntreFechas("2026-11-16", "2026-11-15")).toBeNull();
    expect(rangoEntreFechas("2026-02-30", "2026-03-01")).toBeNull();
    expect(rangoEntreFechas("", "2026-03-01")).toBeNull();
  });
});

describe("ventas: renglones y pagos", () => {
  it("junta los renglones de la misma prenda", () => {
    expect(agruparRenglones([{ varianteId: 2, cantidad: 1 }, { varianteId: 1, cantidad: 2 }, { varianteId: 2, cantidad: 3 }])).toEqual([
      { varianteId: 1, cantidad: 2 }, { varianteId: 2, cantidad: 4 },
    ]);
  });
  it("dos ventas llevan las mismas prendas sin importar el orden ni cómo se repartan en renglones", () => {
    expect(mismasPrendas([{ varianteId: 1, cantidad: 2 }, { varianteId: 2, cantidad: 1 }], [{ varianteId: 2, cantidad: 1 }, { varianteId: 1, cantidad: 1 }, { varianteId: 1, cantidad: 1 }])).toBe(true);
    expect(mismasPrendas([{ varianteId: 1, cantidad: 2 }], [{ varianteId: 1, cantidad: 3 }])).toBe(false);
    expect(mismasPrendas([{ varianteId: 1, cantidad: 2 }], [{ varianteId: 1, cantidad: 2 }, { varianteId: 2, cantidad: 1 }])).toBe(false);
  });
  it("el primer pago es una seña si no cubre el total", () => {
    expect(conceptoPrimerPago(1000000, 2800000)).toBe("Seña");
    expect(conceptoPrimerPago(2800000, 2800000)).toBe("Pago");
  });
});

describe("fecha de una venta", () => {
  const ahora = new Date("2026-11-25T15:30:00Z"); // 12:30 del 25/11 en Argentina
  it("sin fecha, o con la de hoy, queda el momento actual", () => {
    expect(fechaDeVenta(undefined, ahora)).toBe(ahora);
    expect(fechaDeVenta("2026-11-25", ahora)).toBe(ahora);
  });
  it("otro día pasado queda al mediodía de ese día en Argentina", () => {
    expect(fechaDeVenta("2026-10-31", ahora).toISOString()).toBe("2026-10-31T15:00:00.000Z");
    expect(fechaISO(fechaDeVenta("2026-10-31", ahora))).toBe("2026-10-31");
  });
  it("a las 22 hs de Argentina sigue siendo el mismo día aunque en UTC ya sea el siguiente", () => {
    const tarde = new Date("2026-11-26T01:30:00Z"); // 22:30 del 25/11 en Argentina
    expect(fechaISO(tarde)).toBe("2026-11-25");
    expect(fechaDeVenta("2026-11-25", tarde)).toBe(tarde);
    expect(() => fechaDeVenta("2026-11-26", tarde)).toThrow("futura");
  });
  it("rechaza fechas futuras, inexistentes o mal escritas", () => {
    expect(() => fechaDeVenta("2026-11-26", ahora)).toThrow("futura");
    expect(() => fechaDeVenta("2026-02-30", ahora)).toThrow("no es válida");
    expect(() => fechaDeVenta("25/11/2026", ahora)).toThrow("no es válida");
  });
});
