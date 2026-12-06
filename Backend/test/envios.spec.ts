// Envíos a domicilio: la venta lleva la fecha del envío (puede ser futura), se cobra todo al entregar
// y cancelar el envío anula la venta guardando el motivo (PostgreSQL real).
import { INestApplication } from "@nestjs/common";
import { api, levantarApp, pedido } from "./helpers/app";

let app: INestApplication;
const D1 = "Dueña 1";
const D2 = "Dueña 2";
const get = async (ruta: string) => (await api(app).get(`/api${ruta}`).expect(200)).body;
const post = (ruta: string, cuerpo: object) => pedido(app, "post", ruta, cuerpo);
const put = (ruta: string, cuerpo: object) => pedido(app, "put", ruta, cuerpo);
const del = (ruta: string) => pedido(app, "delete", ruta);
const variante = async (producto: string, talle: string, color: string) => {
  const p = (await get("/productos")).find((x: any) => x.nombre === producto);
  return p.variantes.find((v: any) => v.talle === talle && v.color === color);
};
const stock = async (producto: string, talle: string, color: string) => (await variante(producto, talle, color)).stock;
const envio = async (id: number) => (await get("/envios")).find((e: any) => e.id === id);

/** Día en Argentina (UTC-3) como "aaaa-mm-dd", corrido `dias` desde hoy. */
const dia = (dias = 0) => new Date(Date.now() - 3 * 3600_000 + dias * 86400_000).toISOString().slice(0, 10);
/** "aaaa-mm-dd" → "dd/mm", como empieza la fecha que muestra la API. */
const ddmm = (iso: string) => iso.slice(8, 10) + "/" + iso.slice(5, 7);
const reporte = (desde: string, hasta: string) => get(`/reportes?periodo=Personalizado&desde=${desde}&hasta=${hasta}`);
const indicador = (r: any, etiqueta: string) => r.indicadores.find((i: any) => i.etiqueta === etiqueta)?.valor;

let remeraM: number, jean: number;

/** Cuerpo de un envío con lo mínimo; `extra` pisa lo que haga falta. */
const nuevo = (extra: object = {}) => ({
  clienta: "Lucía Paz", direccion: "Av. Mate de Luna 1450, 3° B", fecha: dia(10),
  items: [{ varianteId: remeraM, cantidad: 1 }, { varianteId: jean, cantidad: 1 }],
  descuento: 0, costoEnvio: 3500, pagado: 0, medioPago: "Efectivo", responsable: D1, ...extra,
});

beforeAll(async () => {
  app = await levantarApp();
  await post("/proveedores", { nombre: "Proveedor A", telefono: "", ciudad: "Tucumán" }).expect(201);
  await post("/compras", {
    proveedorId: 1, fecha: "01/11/2026", envio: 0, otrosGastos: 0, responsable: D1,
    items: [
      { producto: "Remera lisa", categoria: "Remeras", talle: "M", color: "Negro", cantidad: 20, precio: 6500 },
      { producto: "Jean recto", categoria: "Pantalones", talle: "38", color: "Azul", cantidad: 10, precio: 19000 },
    ],
  }).expect(201);
  const [rem, jea] = await get("/productos");
  await put("/precios", { responsable: D1, cambios: [{ productoId: rem.id, precio: 18000 }, { productoId: jea.id, precio: 34000 }] }).expect(200);
  remeraM = (await variante("Remera lisa", "M", "Negro")).id;
  jean = (await variante("Jean recto", "38", "Azul")).id;
});
afterAll(async () => { await app.close(); });

describe("Registrar un envío", () => {
  let futuro: any;

  it("crea la venta con la fecha del envío (aunque sea futura) y descuenta el stock en el momento", async () => {
    const antes = await stock("Remera lisa", "M", "Negro");
    futuro = (await post("/envios", nuevo({ descuento: 4000, clienta: "  Lucía Paz ", direccion: " Av. Mate de Luna 1450, 3° B " })).expect(201)).body;
    expect(futuro).toMatchObject({
      clienta: "Lucía Paz", direccion: "Av. Mate de Luna 1450, 3° B", fechaISO: dia(10), estado: "Pendiente",
      subtotal: 52000, descuento: 4000, totalVenta: 48000, costoEnvio: 3500, totalAPagar: 51500,
      pagado: 0, saldo: 48000, aCobrar: 51500, medios: "", entregadoEn: null, canceladoEn: null, motivoCancelacion: "",
    });
    expect(futuro.items.map((i: any) => [i.producto, i.talle, i.color, i.cantidad, i.precio])).toEqual([["Remera lisa", "M", "Negro", 1, 18000], ["Jean recto", "38", "Azul", 1, 34000]]);
    expect(await stock("Remera lisa", "M", "Negro")).toBe(antes - 1);

    const v = (await get("/ventas")).find((x: any) => x.id === futuro.ventaId);
    expect(v).toMatchObject({ fechaISO: dia(10), total: 48000, clienta: "Lucía Paz", envioId: futuro.id, retiroPendiente: false });
  });

  it("el historial lo anota hoy, con el día del envío y la dirección", async () => {
    const h = (await get("/historial"))[0];
    expect(h.tipo).toBe("Venta");
    expect(h.fecha.startsWith(ddmm(dia(0)))).toBe(true);
    expect(h.detalle).toContain(`envío para el ${dia(10).split("-").reverse().join("/")} a Av. Mate de Luna 1450, 3° B`);
  });

  it("la venta cuenta en el día del envío: suma ventas y monto de envíos en ese período, no hoy", async () => {
    const enElDia = await reporte(dia(10), dia(10));
    expect(indicador(enElDia, "Ventas del período")).toBe(48000);
    expect(indicador(enElDia, "Monto de envíos")).toBe(3500);
    const hoy = await reporte(dia(0), dia(0));
    expect(indicador(hoy, "Ventas del período")).toBe(0);
    expect(indicador(hoy, "Monto de envíos")).toBe(0);
  });

  it("una seña queda con la fecha en que se pagó, aunque el envío sea otro día", async () => {
    const conSena = (await post("/envios", nuevo({ fecha: dia(-3), pagado: 20000, medioPago: "Transferencia", clienta: "Julia Romero", direccion: "Aconquija 2100" })).expect(201)).body;
    expect(conSena).toMatchObject({ fechaISO: dia(-3), pagado: 20000, saldo: 32000, aCobrar: 35500, medios: "Transferencia" });
    expect(conSena.pagos).toEqual([expect.objectContaining({ monto: 20000, medioPago: "Transferencia", concepto: "Seña" })]);
    expect(conSena.pagos[0].fecha.startsWith(ddmm(dia(0)))).toBe(true);
  });

  it("pide la clienta, la dirección, la fecha y al menos una prenda", async () => {
    expect((await post("/envios", nuevo({ direccion: "   " })).expect(400)).body.message).toMatch(/dirección/);
    expect((await post("/envios", nuevo({ clienta: "" })).expect(400)).body.message).toEqual(expect.arrayContaining([expect.stringMatching(/clienta/)]));
    await post("/envios", nuevo({ fecha: "" })).expect(400);
    await post("/envios", nuevo({ items: [] })).expect(400);
    await post("/envios", nuevo({ fecha: "2026-02-31" })).expect(400);
  });

  it("una venta común sigue sin poder tener fecha futura", async () => {
    const r = await post("/ventas", { items: [{ varianteId: remeraM, cantidad: 1 }], descuento: 0, medioPago: "Efectivo", nota: "", responsable: D1, fecha: dia(5) }).expect(400);
    expect(r.body.message).toMatch(/futura/);
  });
});

describe("Editar un envío", () => {
  it("si cambia la fecha, la venta pasa a ese día; las prendas, el costo y la dirección se actualizan", async () => {
    const e = (await post("/envios", nuevo({ fecha: dia(4), pagado: 10000, medioPago: "QR", clienta: "Ana Soria", direccion: "Lavalle 612" })).expect(201)).body;
    const senaAntes = e.pagos[0].fecha;
    const antes = await stock("Remera lisa", "M", "Negro");
    const editado = (await put(`/envios/${e.id}`, {
      clienta: "Ana Soria", direccion: "Lavalle 620", fecha: dia(6), costoEnvio: 2800, descuento: 2000,
      items: [{ varianteId: remeraM, cantidad: 2 }], responsable: D2,
    }).expect(200)).body;
    expect(editado).toMatchObject({ fechaISO: dia(6), direccion: "Lavalle 620", costoEnvio: 2800, subtotal: 36000, descuento: 2000, totalVenta: 34000, pagado: 10000, saldo: 24000, aCobrar: 26800 });
    expect(editado.pagos).toHaveLength(1);
    expect(editado.pagos[0].fecha).toBe(senaAntes); // la seña no se mueve con el envío
    expect(await stock("Remera lisa", "M", "Negro")).toBe(antes - 1); // tenía 1 remera, ahora 2
    expect(indicador(await reporte(dia(4), dia(4)), "Ventas del período")).toBe(0);
    expect(indicador(await reporte(dia(6), dia(6)), "Ventas del período")).toBe(34000);
  });
});

describe("Entregar un envío", () => {
  it("cobra todo lo que falta con el medio elegido y la venta queda paga", async () => {
    const e = (await post("/envios", nuevo({ fecha: dia(2), pagado: 20000, medioPago: "Transferencia", clienta: "Milagros Ortiz", direccion: "Solano Vera 1500" })).expect(201)).body;
    expect((await post(`/envios/${e.id}/entrega`, { responsable: D2 }).expect(400)).body.message).toMatch(/cómo pagó/);

    const entregado = (await post(`/envios/${e.id}/entrega`, { medioPago: "Efectivo", responsable: D2 }).expect(201)).body;
    expect(entregado).toMatchObject({ estado: "Entregado", pagado: 52000, saldo: 0, aCobrar: 0, entregadoPor: D2, medios: "Transferencia + Efectivo" });
    expect(entregado.pagos.map((p: any) => [p.concepto, p.monto, p.medioPago])).toEqual([["Seña", 20000, "Transferencia"], ["Saldo", 32000, "Efectivo"]]);

    // Medios de pago del día del envío: solo lo de las prendas; el costo del envío no se guarda como pago.
    const r = await reporte(dia(2), dia(2));
    expect(r.mediosDePago).toEqual(expect.arrayContaining([{ etiqueta: "Transferencia", monto: 20000 }, { etiqueta: "Efectivo", monto: 32000 }]));
    expect(indicador(r, "Ventas del período")).toBe(52000);

    const h = await get("/historial");
    expect(h[0]).toMatchObject({ tipo: "Envío", responsable: D2, importe: null });
    expect(h[0].detalle).toContain("Envío entregado");
    expect(h[1].detalle).toMatch(/Cobro de saldo .* Efectivo/);
  });

  it("si no había pagado nada, el medio de la venta pasa a ser el de la entrega", async () => {
    const e = (await post("/envios", nuevo({ fecha: dia(1), clienta: "Brenda Castro", direccion: "Marcos Paz 610" })).expect(201)).body;
    const entregado = (await post(`/envios/${e.id}/entrega`, { medioPago: "QR", responsable: D1 }).expect(201)).body;
    expect(entregado).toMatchObject({ medioPago: "QR", medios: "QR", pagado: 52000 });
  });

  it("si ya estaba todo pago, se entrega sin pedir medio de pago", async () => {
    const e = (await post("/envios", nuevo({ fecha: dia(0), pagado: 52000, medioPago: "Tarjeta", clienta: "Rocío Benítez", direccion: "Laprida 120" })).expect(201)).body;
    expect(e.saldo).toBe(0);
    expect(e.aCobrar).toBe(3500); // solo el envío
    const entregado = (await post(`/envios/${e.id}/entrega`, { responsable: D1 }).expect(201)).body;
    expect(entregado).toMatchObject({ estado: "Entregado", pagos: [expect.objectContaining({ concepto: "Pago", monto: 52000 })] });
    // Un envío entregado ya no se edita, ni se cancela, ni se vuelve a entregar.
    await put(`/envios/${e.id}`, { ...nuevo(), clienta: "Rocío Benítez", direccion: "Laprida 120", fecha: dia(0) }).expect(400);
    expect((await post(`/envios/${e.id}/cancelacion`, { motivo: "Error", responsable: D1 }).expect(400)).body.message).toMatch(/ya se entregó/);
    await post(`/envios/${e.id}/entrega`, { responsable: D1 }).expect(400);
  });
});

describe("Cancelar un envío", () => {
  it("pide el motivo; al cancelarlo se anula la venta, vuelve el stock y queda quién lo canceló", async () => {
    const e = (await post("/envios", nuevo({ fecha: dia(8), pagado: 15000, medioPago: "Transferencia", clienta: "Paula Díaz", direccion: "Junín 455", costoEnvio: 3000 })).expect(201)).body;
    const antes = await stock("Jean recto", "38", "Azul");
    const conEnvio = indicador(await reporte(dia(8), dia(8)), "Monto de envíos");

    expect((await post(`/envios/${e.id}/cancelacion`, { motivo: "   ", responsable: D2 }).expect(400)).body.message).toMatch(/motivo/);
    const cancelado = (await post(`/envios/${e.id}/cancelacion`, { motivo: " Se arrepintió de la compra. ", responsable: D2 }).expect(201)).body;
    expect(cancelado).toMatchObject({ estado: "Cancelado", canceladoPor: D2, motivoCancelacion: "Se arrepintió de la compra.", aCobrar: 0 });
    expect(await stock("Jean recto", "38", "Azul")).toBe(antes + 1);

    // La venta se anuló: ya no está en Ventas ni suma en los reportes, pero el envío se sigue viendo como cancelado.
    expect((await get("/ventas")).some((v: any) => v.id === e.ventaId)).toBe(false);
    expect((await envio(e.id)).estado).toBe("Cancelado");
    const r = await reporte(dia(8), dia(8));
    expect(indicador(r, "Monto de envíos")).toBe(conEnvio - 3000);
    expect(r.mediosDePago.find((m: any) => m.etiqueta === "Transferencia")).toBeUndefined();

    const h = (await get("/historial"))[0];
    expect(h).toMatchObject({ tipo: "Envío", responsable: D2, importe: -52000 });
    expect(h.detalle).toContain("motivo: Se arrepintió de la compra.");

    // Cancelado no se puede volver a cancelar, ni entregar, ni editar.
    await post(`/envios/${e.id}/cancelacion`, { motivo: "Otra vez", responsable: D2 }).expect(400);
    await post(`/envios/${e.id}/entrega`, { medioPago: "Efectivo", responsable: D2 }).expect(400);
  });

  it("la venta de un envío no se elimina ni se reserva para retiro desde Ventas", async () => {
    const e = (await post("/envios", nuevo({ fecha: dia(3), clienta: "Carla Medina", direccion: "Córdoba 1020" })).expect(201)).body;
    expect((await del(`/ventas/${e.ventaId}?responsable=${encodeURIComponent(D1)}`).expect(400)).body.message).toMatch(/cancelá el envío/);
    await put(`/ventas/${e.ventaId}/retiro`, { pendiente: true, responsable: D1 }).expect(400);
    // Editarla desde Ventas sí se puede, y mantiene la fecha futura del envío.
    const v = (await get("/ventas")).find((x: any) => x.id === e.ventaId);
    const editada = (await put(`/ventas/${e.ventaId}`, {
      items: v.items.map((i: any) => ({ varianteId: i.varianteId, cantidad: i.cantidad })), descuento: 0, medioPago: "Efectivo", nota: "Tocar timbre",
      clienta: "Carla Medina", turno: "", retiroPendiente: false, responsable: D1, fecha: dia(3),
    }).expect(200)).body;
    expect(editada).toMatchObject({ fechaISO: dia(3), nota: "Tocar timbre", envioId: e.id });
  });
});
