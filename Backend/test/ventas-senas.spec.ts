// Señas y pagos parciales, retiros en el local, turno, edición de ventas y orden del catálogo (PostgreSQL real).
import { INestApplication } from "@nestjs/common";
import { api, levantarApp, pedido } from "./helpers/app";

let app: INestApplication;
const D1 = "Dueña 1";
const D2 = "Dueña 2";
const get = async (ruta: string) => (await api(app).get(`/api${ruta}`).expect(200)).body;
const post = (ruta: string, cuerpo: object) => pedido(app, "post", ruta, cuerpo);
const put = (ruta: string, cuerpo: object) => pedido(app, "put", ruta, cuerpo);
const del = (ruta: string) => pedido(app, "delete", ruta);
const lote = async (codigo: string) => (await get("/lotes")).find((l: any) => l.id === codigo);
const venta = async (id: number) => (await get("/ventas")).find((v: any) => v.id === id);
const variante = async (producto: string, talle: string, color: string) => {
  const p = (await get("/productos")).find((x: any) => x.nombre === producto);
  return p.variantes.find((v: any) => v.talle === talle && v.color === color);
};
const stock = async (producto: string, talle: string, color: string) => (await variante(producto, talle, color)).stock;

/** Cuerpo de una venta; todo lo nuevo (clienta, turno, pagado, retiro) es opcional. */
const cuerpo = (items: { varianteId: number; cantidad: number }[], extra: object = {}) =>
  ({ items, descuento: 0, medioPago: "Efectivo", nota: "", responsable: D1, ...extra });

let remeraM: number, remeraL: number, jean: number;

beforeAll(async () => {
  app = await levantarApp();
  await post("/proveedores", { nombre: "Proveedor A", telefono: "", ciudad: "Buenos Aires" }).expect(201);
  await post("/compras", {
    proveedorId: 1, fecha: "01/11/2026", envio: 0, otrosGastos: 0, responsable: D1,
    items: [
      { producto: "Remera lisa", categoria: "Remeras", talle: "M", color: "Negro", cantidad: 20, precio: 6500 },
      { producto: "Remera lisa", talle: "L", color: "Verde", cantidad: 10, precio: 6500 },
      { producto: "Jean recto", categoria: "Pantalones", talle: "38", color: "Azul", cantidad: 10, precio: 19000 },
    ],
  }).expect(201);
  const [rem, jea] = await get("/productos");
  await put("/precios", { responsable: D1, cambios: [{ productoId: rem.id, precio: 14000 }, { productoId: jea.id, precio: 42500 }] }).expect(200);
  remeraM = (await variante("Remera lisa", "M", "Negro")).id;
  remeraL = (await variante("Remera lisa", "L", "Verde")).id;
  jean = (await variante("Jean recto", "38", "Azul")).id;
});
afterAll(async () => { await app.close(); });

describe("Señas y pagos parciales", () => {
  it("una venta sin datos nuevos se cobra completa: compatible con lo anterior", async () => {
    const v = (await post("/ventas", cuerpo([{ varianteId: remeraM, cantidad: 1 }])).expect(201)).body;
    expect(v).toMatchObject({ total: 14000, pagado: 14000, saldo: 0, clienta: "", turno: "", retiroPendiente: false, entregadaEn: null });
    expect(v.pagos).toEqual([expect.objectContaining({ monto: 14000, medioPago: "Efectivo", concepto: "Pago" })]);
  });

  let sena: any;
  it("una seña deja asentado el saldo pendiente y la bolsa reservada", async () => {
    const antes = await stock("Remera lisa", "M", "Negro");
    sena = (await post("/ventas", cuerpo([{ varianteId: remeraM, cantidad: 2 }], { clienta: "  Lucía Pérez ", turno: "Tarde", pagado: 10000, retiroPendiente: true, nota: "Bolsa 14" })).expect(201)).body;
    expect(sena).toMatchObject({ total: 28000, pagado: 10000, saldo: 18000, clienta: "Lucía Pérez", turno: "Tarde", retiroPendiente: true, nota: "Bolsa 14" });
    expect(sena.pagos).toEqual([expect.objectContaining({ monto: 10000, concepto: "Seña" })]);
    expect(await stock("Remera lisa", "M", "Negro")).toBe(antes - 2); // el stock se descuenta igual: la prenda ya está apartada
    const h = (await get("/historial"))[0];
    expect(h.detalle).toMatch(/Lucía Pérez/);
    expect(h.detalle).toMatch(/seña/);
  });

  it("valida el monto abonado, el turno y que haya nombre de la clienta; una venta rechazada no deja nada a medias", async () => {
    const antes = await stock("Remera lisa", "L", "Verde");
    const items = [{ varianteId: remeraL, cantidad: 1 }];
    expect((await post("/ventas", cuerpo(items, { pagado: 5000 })).expect(400)).body.message).toMatch(/nombre de la clienta/);
    expect((await post("/ventas", cuerpo(items, { retiroPendiente: true })).expect(400)).body.message).toMatch(/reservar su bolsa/);
    expect((await post("/ventas", cuerpo(items, { clienta: "Ana", pagado: 99999 })).expect(400)).body.message).toMatch(/monto abonado/);
    expect((await post("/ventas", cuerpo(items, { clienta: "Ana", pagado: -1 })).expect(400)).body.message).toContain("«monto abonado» debe ser un número válido.");
    expect((await post("/ventas", cuerpo(items, { turno: "Noche" })).expect(400)).body.message).toMatch(/turno/);
    expect(await stock("Remera lisa", "L", "Verde")).toBe(antes);
    expect(await lote("L-0002")).toMatchObject({ quedan: 10, recaudado: 0 });
  });

  it("una reserva sin seña también se puede registrar (con nombre)", async () => {
    const v = (await post("/ventas", cuerpo([{ varianteId: remeraL, cantidad: 1 }], { clienta: "Ana", pagado: 0, retiroPendiente: true })).expect(201)).body;
    expect(v).toMatchObject({ pagado: 0, saldo: 14000, pagos: [] });
    await del(`/ventas/${v.id}?responsable=${encodeURIComponent(D1)}`).expect(204);
  });

  it("se completa el pago restante: parcial, saldo y no más que lo que falta", async () => {
    const r1 = (await post(`/ventas/${sena.id}/pagos`, { monto: 5000, medioPago: "Transferencia", responsable: D2 }).expect(201)).body;
    expect(r1).toMatchObject({ pagado: 15000, saldo: 13000 });
    expect(r1.pagos.at(-1)).toMatchObject({ monto: 5000, medioPago: "Transferencia", concepto: "Pago parcial", responsable: D2 });
    expect((await post(`/ventas/${sena.id}/pagos`, { monto: 13001, medioPago: "Efectivo", responsable: D1 }).expect(400)).body.message).toMatch(/saldo pendiente/);
    const r2 = (await post(`/ventas/${sena.id}/pagos`, { monto: 13000, medioPago: "Efectivo", responsable: D1 }).expect(201)).body;
    expect(r2).toMatchObject({ pagado: 28000, saldo: 0 });
    expect(r2.pagos.at(-1).concepto).toBe("Saldo");
    expect((await post(`/ventas/${sena.id}/pagos`, { monto: 1, medioPago: "Efectivo", responsable: D1 }).expect(400)).body.message).toMatch(/cobrada por completo/);
  });

  it("los medios de pago de los reportes salen de cada pago, no del medio de la venta", async () => {
    const medios = (await get("/reportes?periodo=Este%20mes")).mediosDePago;
    const monto = (m: string) => medios.find((x: any) => x.etiqueta === m)?.monto;
    expect(monto("Transferencia")).toBe(5000); // solo el pago parcial del ejemplo anterior
    expect(monto("Efectivo")).toBe(14000 + 10000 + 13000);
  });

  it("no se puede devolver ni cambiar una venta con saldo pendiente", async () => {
    const v = (await post("/ventas", cuerpo([{ varianteId: jean, cantidad: 1 }], { clienta: "Mora", pagado: 20000 })).expect(201)).body;
    const r = await post("/devoluciones", { ventaId: v.id, itemId: v.items[0].id, cantidad: 1, motivo: "Talle incorrecto", destino: "Vuelve al inventario", responsable: D1 }).expect(400);
    expect(r.body.message).toMatch(/saldo pendiente de \$ 22\.500/);
    await post(`/ventas/${v.id}/pagos`, { monto: 22500, medioPago: "Efectivo", responsable: D1 }).expect(201);
    await post("/devoluciones", { ventaId: v.id, itemId: v.items[0].id, cantidad: 1, motivo: "Talle incorrecto", destino: "Vuelve al inventario", responsable: D1 }).expect(201);
  });
});

describe("Retiros en el local", () => {
  let reservada: any;
  beforeAll(async () => {
    reservada = (await post("/ventas", cuerpo([{ varianteId: remeraM, cantidad: 1 }], { clienta: "Sofi", turno: "Mañana", retiroPendiente: true })).expect(201)).body;
  });

  it("la reservada figura como pendiente y al entregarla deja de figurar", async () => {
    expect((await venta(reservada.id)).retiroPendiente).toBe(true);
    const r = (await put(`/ventas/${reservada.id}/retiro`, { pendiente: false, responsable: D1 }).expect(200)).body;
    expect(r).toMatchObject({ retiroPendiente: false });
    expect(r.entregadaEn).toMatch(/^\d{2}\/\d{2} · \d{2}:\d{2}$/);
    expect((await get("/ventas")).filter((v: any) => v.retiroPendiente).map((v: any) => v.id)).not.toContain(reservada.id);
    expect((await get("/historial"))[0].detalle).toMatch(/Retiro entregado/);
  });

  it("se puede volver a marcar si hay nombre de la clienta, y entonces no figura como entregada", async () => {
    const r = (await put(`/ventas/${reservada.id}/retiro`, { pendiente: true, responsable: D1 }).expect(200)).body;
    expect(r).toMatchObject({ retiroPendiente: true, entregadaEn: null });
  });

  it("no se puede reservar una bolsa sin nombre de la clienta", async () => {
    const v = (await post("/ventas", cuerpo([{ varianteId: remeraM, cantidad: 1 }])).expect(201)).body;
    expect((await put(`/ventas/${v.id}/retiro`, { pendiente: true, responsable: D1 }).expect(400)).body.message).toMatch(/nombre de la clienta/);
  });

  it("una venta eliminada deja de figurar entre los retiros", async () => {
    await del(`/ventas/${reservada.id}?responsable=${encodeURIComponent(D1)}`).expect(204);
    expect(await venta(reservada.id)).toBeUndefined();
  });
});

describe("Edición de ventas ya confirmadas", () => {
  let id: number;
  let fecha: string;
  it("cambia prendas y cantidades sin eliminar la venta: stock y lotes quedan coherentes", async () => {
    const r0 = await stock("Remera lisa", "M", "Negro");
    const j0 = await stock("Jean recto", "38", "Azul");
    const l0 = await lote("L-0001");
    const creada = (await post("/ventas", cuerpo([{ varianteId: remeraM, cantidad: 3 }], { clienta: "Cami", turno: "Mañana" })).expect(201)).body;
    id = creada.id; fecha = creada.fecha;
    expect(await stock("Remera lisa", "M", "Negro")).toBe(r0 - 3);

    const e = (await put(`/ventas/${id}`, cuerpo([{ varianteId: remeraM, cantidad: 1 }, { varianteId: jean, cantidad: 1 }], { clienta: "Camila", turno: "Tarde", nota: "cambió de idea", pagado: 42000, retiroPendiente: true })).expect(200)).body;
    expect(e).toMatchObject({ id, fecha, total: 56500, pagado: 42000, saldo: 14500, clienta: "Camila", turno: "Tarde", nota: "cambió de idea", retiroPendiente: true });
    expect(e.items).toHaveLength(2);
    expect(await stock("Remera lisa", "M", "Negro")).toBe(r0 - 1);
    expect(await stock("Jean recto", "38", "Azul")).toBe(j0 - 1);
    const l1 = await lote("L-0001");
    expect(l1.quedan).toBe(l0.quedan - 1);
    expect(l1.recaudado).toBe(l0.recaudado + 14000);
    // el pago original se conserva y el ajuste queda como un pago aparte
    expect(e.pagos.map((p: any) => [p.concepto, p.monto])).toEqual([["Pago", 42000]]);
    expect((await get("/historial"))[0]).toMatchObject({ tipo: "Venta", importe: 14500 });
    expect((await get("/ventas")).filter((v: any) => v.id === id)).toHaveLength(1); // no se duplicó
  });

  it("las prendas que ya estaban conservan su precio aunque el producto haya cambiado", async () => {
    const [rem] = await get("/productos");
    await put("/precios", { responsable: D1, cambios: [{ productoId: rem.id, precio: 15000 }] }).expect(200);
    const e = (await put(`/ventas/${id}`, cuerpo([{ varianteId: remeraM, cantidad: 2 }, { varianteId: jean, cantidad: 1 }], { clienta: "Camila", turno: "Tarde", pagado: 42000 })).expect(200)).body;
    expect(e.items.find((i: any) => i.varianteId === remeraM)).toMatchObject({ cantidad: 2, precio: 14000 });
    expect(e.total).toBe(2 * 14000 + 42500);
    const nueva = (await post("/ventas", cuerpo([{ varianteId: remeraM, cantidad: 1 }])).expect(201)).body;
    expect(nueva.total).toBe(15000); // una venta nueva usa el precio vigente
  });

  it("se puede ajustar el monto abonado y el descuento", async () => {
    const e = (await put(`/ventas/${id}`, cuerpo([{ varianteId: remeraM, cantidad: 2 }, { varianteId: jean, cantidad: 1 }], { descuento: 5000, clienta: "Camila", pagado: 50000, medioPago: "Transferencia" })).expect(200)).body;
    expect(e).toMatchObject({ descuento: 5000, total: 65500, pagado: 50000, saldo: 15500 });
    expect(e.pagos.at(-1)).toMatchObject({ monto: 8000, concepto: "Ajuste", medioPago: "Transferencia" });
    // el descuento se reparte entre los renglones según su peso: al jean le toca 5000 × 42500 / 70500
    const codigo = `V-${String(id).padStart(4, "0")}`;
    const deEstaVenta = (await get("/lotes/L-0003")).ventas.find((x: any) => x.codigoVenta === codigo);
    expect(deEstaVenta.importe).toBeCloseTo(42500 - (5000 * 42500) / 70500, 2);
  });

  it("valida stock, que lo cobrado no supere el total y que haya clienta si queda saldo", async () => {
    const antes = await stock("Remera lisa", "M", "Negro");
    expect((await put(`/ventas/${id}`, cuerpo([{ varianteId: remeraM, cantidad: 500 }], { clienta: "Camila" })).expect(400)).body.message).toMatch(/No hay stock suficiente/);
    expect(await stock("Remera lisa", "M", "Negro")).toBe(antes); // la edición fallida no dejó la venta a medias
    expect((await venta(id)).items).toHaveLength(2);
    expect((await put(`/ventas/${id}`, cuerpo([{ varianteId: remeraM, cantidad: 1 }], { clienta: "Camila", pagado: 50000 })).expect(400)).body.message).toMatch(/supera el total/);
    expect((await put(`/ventas/${id}`, cuerpo([{ varianteId: remeraM, cantidad: 2 }, { varianteId: jean, cantidad: 1 }], { descuento: 5000, clienta: "", pagado: 50000 })).expect(400)).body.message).toMatch(/nombre de la clienta/);
    await put(`/ventas/9999`, cuerpo([{ varianteId: remeraM, cantidad: 1 }])).expect(404);
  });

  it("una venta con devoluciones solo permite editar los datos que no tocan las prendas", async () => {
    const v = (await post("/ventas", cuerpo([{ varianteId: remeraL, cantidad: 2 }])).expect(201)).body;
    await post("/devoluciones", { ventaId: v.id, itemId: v.items[0].id, cantidad: 1, motivo: "Talle incorrecto", destino: "Vuelve al inventario", responsable: D1 }).expect(201);
    const stockAntes = await stock("Remera lisa", "L", "Verde");
    expect((await put(`/ventas/${v.id}`, cuerpo([{ varianteId: remeraL, cantidad: 1 }])).expect(400)).body.message).toMatch(/devoluciones o cambios/);
    expect((await put(`/ventas/${v.id}`, cuerpo([{ varianteId: remeraL, cantidad: 2 }], { descuento: 100 })).expect(400)).body.message).toMatch(/descuento/);
    const ok = (await put(`/ventas/${v.id}`, cuerpo([{ varianteId: remeraL, cantidad: 2 }], { clienta: "Eli", turno: "Mañana", nota: "avisó por WhatsApp" })).expect(200)).body;
    expect(ok).toMatchObject({ clienta: "Eli", turno: "Mañana", nota: "avisó por WhatsApp" });
    expect(await stock("Remera lisa", "L", "Verde")).toBe(stockAntes);
  });

  it("editar no cambia la recaudación ni el stock si solo se editan los datos de la venta", async () => {
    const v = (await post("/ventas", cuerpo([{ varianteId: jean, cantidad: 1 }])).expect(201)).body;
    const antes = { j: await stock("Jean recto", "38", "Azul"), l: await lote("L-0003") };
    await put(`/ventas/${v.id}`, cuerpo([{ varianteId: jean, cantidad: 1 }], { turno: "Tarde", nota: "solo nota" })).expect(200);
    expect(await stock("Jean recto", "38", "Azul")).toBe(antes.j);
    expect(await lote("L-0003")).toEqual(antes.l);
  });
});

describe("Orden del catálogo y datos del turno", () => {
  it("cada producto informa su última venta y lo vendido en los últimos 30 días", async () => {
    const productos = await get("/productos");
    const rem = productos.find((p: any) => p.nombre === "Remera lisa");
    expect(rem.vendidas30).toBeGreaterThan(0);
    expect(new Date(rem.ultimaVenta).getTime()).toBeLessThanOrEqual(Date.now());
    expect(Date.now() - new Date(rem.ultimaVenta).getTime()).toBeLessThan(60_000);
  });

  it("un producto que nunca se vendió viene sin última venta", async () => {
    await post("/compras", { proveedorId: 1, fecha: "02/11/2026", envio: 0, otrosGastos: 0, responsable: D1, items: [{ producto: "Pollera", categoria: "Faldas", talle: "S", color: "Negro", cantidad: 3, precio: 9000 }] }).expect(201);
    const pol = (await get("/productos")).find((p: any) => p.nombre === "Pollera");
    expect(pol).toMatchObject({ ultimaVenta: null, vendidas30: 0 });
  });

  it("las ventas eliminadas no cuentan como movimiento", async () => {
    const v = (await post("/ventas", cuerpo([{ varianteId: jean, cantidad: 2 }])).expect(201)).body;
    const antes = (await get("/productos")).find((p: any) => p.nombre === "Jean recto").vendidas30;
    await del(`/ventas/${v.id}?responsable=${encodeURIComponent(D1)}`).expect(204);
    expect((await get("/productos")).find((p: any) => p.nombre === "Jean recto").vendidas30).toBe(antes - 2);
  });
});
