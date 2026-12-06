import { INestApplication } from "@nestjs/common";
import { api, levantarApp, ORIGEN, pedido, sinSesion } from "./helpers/app";

let app: INestApplication;
const D1 = "Dueña 1";
const get = async (ruta: string) => (await api(app).get(`/api${ruta}`).expect(200)).body;
const post = (ruta: string, cuerpo: object) => pedido(app, "post", ruta, cuerpo);
const put = (ruta: string, cuerpo: object) => pedido(app, "put", ruta, cuerpo);
const del = (ruta: string) => pedido(app, "delete", ruta);
const lote = async (codigo: string) => (await get("/lotes")).find((l: any) => l.id === codigo);
const variante = async (producto: string, talle: string, color: string) => {
  const p = (await get("/productos")).find((x: any) => x.nombre === producto);
  return { producto: p, variante: p.variantes.find((v: any) => v.talle === talle && v.color === color) };
};

beforeAll(async () => { app = await levantarApp(); });
afterAll(async () => { await app.close(); });

describe("Compras: productos, variantes, lotes y reparto de gastos", () => {
  it("una compra crea productos, variantes, stock y un lote por línea", async () => {
    const prov = (await post("/proveedores", { nombre: "Proveedor A", telefono: "", ciudad: "Buenos Aires" }).expect(201)).body;
    const r = await post("/compras", {
      proveedorId: prov.id, fecha: "01/11/2026", envio: 18000, otrosGastos: 2000, responsable: D1,
      items: [
        { producto: "Remera lisa", categoria: "Remeras", talle: "M", color: "Negro", cantidad: 10, precio: 6500 },
        { producto: "Remera lisa", talle: "L", color: "Verde", cantidad: 10, precio: 6500 },
        { producto: "Jean recto", categoria: "Pantalones", talle: "38", color: "Azul", cantidad: 10, precio: 19000 },
      ],
    }).expect(201);
    expect(r.body).toMatchObject({ proveedor: "Proveedor A", subtotal: 320000, total: 340000, cantidadPrendas: 30 });

    const lotes = await get("/lotes");
    expect(lotes).toHaveLength(3);
    const a = lotes.find((l: any) => l.id === "L-0001");
    expect(a).toMatchObject({ producto: "Remera lisa", talle: "M", color: "Negro", gastosPorUnidad: 406.25, costoReal: 6906.25, inversion: 69062.5, quedan: 10, recaudado: 0, ganancia: 0, recuperadoEn: null });
    // el reparto del envío suma exactamente lo que se pagó
    expect(lotes.reduce((s: number, l: any) => s + (l.inversion - l.mayorista * l.cantidad), 0)).toBeCloseTo(20000, 2);

    const productos = await get("/productos");
    expect(productos.map((p: any) => p.nombre)).toEqual(["Remera lisa", "Jean recto"]);
    expect(productos[0]).toMatchObject({ codigo: "REM-001", categoria: "Remeras", precio: 0 });
    expect(productos[0].variantes.map((v: any) => v.stock)).toEqual([10, 10]);
  });

  it("una segunda compra más cara es otro lote y no cambia el costo del primero", async () => {
    await post("/compras", { proveedorId: 1, fecha: "10/11/2026", envio: 0, otrosGastos: 0, responsable: D1, items: [{ producto: "remera LISA", talle: "M", color: "Negro", cantidad: 10, precio: 7500 }] }).expect(201);
    expect((await lote("L-0001")).costoReal).toBe(6906.25);
    expect(await lote("L-0004")).toMatchObject({ costoReal: 7500, inversion: 75000 });
    expect((await variante("Remera lisa", "M", "Negro")).variante.stock).toBe(20);
    expect((await get("/productos")).filter((p: any) => p.nombre === "Remera lisa")).toHaveLength(1);
  });

  it("valida los datos con mensajes en español", async () => {
    const sin = await post("/compras", { proveedorId: 1, fecha: "01/11/2026", envio: 0, otrosGastos: 0, responsable: D1, items: [] }).expect(400);
    expect(sin.body.message).toContain("Falta completar «prendas».");
    const talle = await post("/compras", { proveedorId: 1, fecha: "01/11/2026", envio: 0, otrosGastos: 0, responsable: D1, items: [{ producto: "Remera lisa", talle: "XXL", color: "Negro", cantidad: 1, precio: 1 }] }).expect(400);
    expect(talle.body.message).toMatch(/talle «XXL» no existe/);
    const nueva = await post("/compras", { proveedorId: 1, fecha: "01/11/2026", envio: 0, otrosGastos: 0, responsable: D1, items: [{ producto: "Pollera", talle: "S", color: "Negro", cantidad: 1, precio: 1 }] }).expect(400);
    expect(nueva.body.message).toMatch(/elegí su categoría/);
    await post("/compras", { proveedorId: 1, fecha: "31/02/2026", envio: 0, otrosGastos: 0, responsable: D1, items: [{ producto: "Remera lisa", talle: "M", color: "Negro", cantidad: 1, precio: 1 }] }).expect(400);
    expect((await get("/productos")).map((p: any) => p.nombre)).not.toContain("Pollera"); // la compra fallida no dejó nada a medias
  });
});

describe("Ventas: lote más antiguo primero, descuento y recaudación por lote", () => {
  beforeAll(async () => {
    const [rem, jean] = (await get("/productos"));
    await put("/precios", { responsable: D1, cambios: [{ productoId: rem.id, precio: 14000 }, { productoId: jean.id, precio: 42500 }] }).expect(200);
    // Cada prenda recuerda quién le cambió el precio por última vez.
    expect((await get("/productos")).find((p: any) => p.id === rem.id)).toMatchObject({ precioCambiadoPor: D1, precioCambiadoEn: expect.stringMatching(/^\d{2}\/\d{2}/) });
  });

  it("12 unidades salen 10 del lote más antiguo y 2 del siguiente", async () => {
    const { variante: v } = await variante("Remera lisa", "M", "Negro");
    const r = await post("/ventas", { items: [{ varianteId: v.id, cantidad: 12 }], descuento: 0, medioPago: "Efectivo", nota: "", responsable: D1 }).expect(201);
    expect(r.body).toMatchObject({ codigo: "V-0001", subtotal: 168000, total: 168000, responsable: D1 });
    expect(await lote("L-0001")).toMatchObject({ quedan: 0, recaudado: 140000, ganancia: 70937.5 });
    expect((await lote("L-0001")).recuperadoEn).not.toBeNull();
    expect(await lote("L-0004")).toMatchObject({ quedan: 8, recaudado: 28000, ganancia: 0, recuperadoEn: null });
    expect((await variante("Remera lisa", "M", "Negro")).variante.stock).toBe(8);
  });

  it("el descuento reduce lo recaudado por el lote", async () => {
    const { variante: v } = await variante("Remera lisa", "L", "Verde");
    await post("/ventas", { items: [{ varianteId: v.id, cantidad: 2 }], descuento: 2800, medioPago: "Tarjeta", nota: "", responsable: "Dueña 2" }).expect(201);
    expect(await lote("L-0002")).toMatchObject({ quedan: 8, recaudado: 25200, ganancia: 0 });
  });

  it("no deja vender más del stock ni vender sin sesión", async () => {
    const { variante: v } = await variante("Remera lisa", "M", "Negro");
    const mucho = await post("/ventas", { items: [{ varianteId: v.id, cantidad: 100 }], descuento: 0, medioPago: "Efectivo", nota: "", responsable: D1 }).expect(400);
    expect(mucho.body.message).toMatch(/No hay stock suficiente/);
    // Sin sesión no se puede vender (antes se probaba un «responsable» inexistente: ahora sale de la sesión).
    await sinSesion(app).post("/api/ventas").set("Origin", ORIGEN).send({ items: [{ varianteId: v.id, cantidad: 1 }], descuento: 0, medioPago: "Efectivo", nota: "" }).expect(401);
    await post("/ventas", { items: [{ varianteId: v.id, cantidad: 1 }], descuento: 999999, medioPago: "Efectivo", nota: "", responsable: D1 }).expect(400);
    expect((await variante("Remera lisa", "M", "Negro")).variante.stock).toBe(8);
  });

  it("consulta de lotes por período y detalle de un lote", async () => {
    const mes = (await get("/lotes?periodo=Este%20mes")).find((l: any) => l.id === "L-0001");
    expect(mes).toMatchObject({ recaudadoPeriodo: 140000, gananciaPeriodo: 70937.5 });
    const anterior = (await get("/lotes?periodo=Mes%20anterior")).find((l: any) => l.id === "L-0001");
    expect(anterior).toMatchObject({ recaudadoPeriodo: 0, gananciaPeriodo: 0 });
    const d = await get("/lotes/L-0001");
    expect(d.ventas).toEqual([expect.objectContaining({ codigoVenta: "V-0001", cantidad: 10, importe: 140000 })]);
    expect(d.devoluciones).toEqual([]);
  });

  it("dos ventas simultáneas de las últimas unidades: solo una se confirma", async () => {
    const { variante: v } = await variante("Jean recto", "38", "Azul");
    const pedido = { items: [{ varianteId: v.id, cantidad: 6 }], descuento: 0, medioPago: "Efectivo", nota: "", responsable: D1 };
    const estados = (await Promise.all([post("/ventas", pedido), post("/ventas", pedido)])).map((r) => r.status).sort();
    expect(estados).toEqual([201, 400]);
    expect((await variante("Jean recto", "38", "Azul")).variante.stock).toBe(4);
    expect(await lote("L-0003")).toMatchObject({ quedan: 4, recaudado: 255000 });
  });
});

describe("Devoluciones y cambios", () => {
  it("una devolución revierte la recaudación del lote y repone el stock", async () => {
    const venta = (await get("/ventas")).find((v: any) => v.codigo === "V-0001");
    const item = venta.items[0];
    expect(item.devolubles).toBe(12);
    const r = await post("/devoluciones", { ventaId: venta.id, itemId: item.id, cantidad: 10, motivo: "Talle incorrecto", destino: "Vuelve al inventario", responsable: D1 }).expect(201);
    expect(r.body).toMatchObject({ tipo: "Devolución", importe: 140000, ventaCodigo: "V-0001" });
    expect(await lote("L-0001")).toMatchObject({ quedan: 10, recaudado: 0, ganancia: 0, recuperadoEn: null }); // vuelve a no haber recuperado la inversión
    expect((await variante("Remera lisa", "M", "Negro")).variante.stock).toBe(18);
  });

  it("no deja devolver más de lo vendido y una prenda dañada no repone stock", async () => {
    const venta = (await get("/ventas")).find((v: any) => v.codigo === "V-0001");
    const item = venta.items[0];
    expect(item.devolubles).toBe(2);
    const demas = await post("/devoluciones", { ventaId: venta.id, itemId: item.id, cantidad: 3, motivo: "Falla de fábrica", destino: "Vuelve al inventario", responsable: D1 }).expect(400);
    expect(demas.body.message).toMatch(/máximo 2/);
    await post("/devoluciones", { ventaId: venta.id, itemId: item.id, cantidad: 2, motivo: "Falla de fábrica", destino: "Queda fuera de stock (dañada)", responsable: D1 }).expect(201);
    expect(await lote("L-0004")).toMatchObject({ quedan: 8, recaudado: 0 });
    expect((await variante("Remera lisa", "M", "Negro")).variante.stock).toBe(18); // sin cambios
    await post("/devoluciones", { ventaId: venta.id, itemId: item.id, cantidad: 1, motivo: "Falla de fábrica", destino: "Vuelve al inventario", responsable: D1 }).expect(400); // no se procesa dos veces
  });

  it("un cambio entrega la prenda nueva sin duplicar la venta", async () => {
    const { variante: negro } = await variante("Remera lisa", "M", "Negro");
    const { variante: verde } = await variante("Remera lisa", "L", "Verde");
    const venta = (await post("/ventas", { items: [{ varianteId: negro.id, cantidad: 1 }], descuento: 0, medioPago: "Efectivo", nota: "", responsable: D1 }).expect(201)).body;
    const c = await post("/cambios", { ventaId: venta.id, itemId: venta.items[0].id, nuevaVarianteId: verde.id, medioPago: "Efectivo", responsable: "Dueña 2" }).expect(201);
    expect(c.body).toMatchObject({ tipo: "Cambio", importe: 0 });
    expect((await variante("Remera lisa", "M", "Negro")).variante.stock).toBe(18);
    expect((await variante("Remera lisa", "L", "Verde")).variante.stock).toBe(7);
    expect((await get("/ventas")).find((v: any) => v.id === venta.id).items[0].devolubles).toBe(0);
    // eliminar el cambio lo deshace
    await del(`/devoluciones/${c.body.id}?responsable=${D1}`).expect(204);
    expect((await variante("Remera lisa", "L", "Verde")).variante.stock).toBe(8);
    expect((await get("/ventas")).find((v: any) => v.id === venta.id).items[0].devolubles).toBe(1);
  });

  it("anular una venta devuelve el stock y revierte los lotes; con devoluciones no se puede", async () => {
    const ventas = await get("/ventas");
    const conDev = ventas.find((v: any) => v.codigo === "V-0001");
    const bloqueada = await del(`/ventas/${conDev.id}?responsable=${D1}`).expect(400);
    expect(bloqueada.body.message).toMatch(/devoluciones o cambios/);
    const venta2 = ventas.find((v: any) => v.codigo === "V-0002");
    const antes = (await variante("Remera lisa", "L", "Verde")).variante.stock;
    await del(`/ventas/${venta2.id}?responsable=${D1}`).expect(204);
    expect((await variante("Remera lisa", "L", "Verde")).variante.stock).toBe(antes + 2);
    expect(await lote("L-0002")).toMatchObject({ quedan: 10, recaudado: 0 }); // vuelven los 2 al lote del que salieron
  });
});

describe("Ajustes, anulación de compras, listas y configuración", () => {
  it("el ajuste exige motivo y se asigna a los lotes", async () => {
    const { producto, variante: v } = await variante("Remera lisa", "M", "Negro");
    const url = `/productos/${producto.id}/variantes/${v.id}/ajustes`;
    expect((await post(url, { cambio: -1, motivo: "Otro", descripcion: "", responsable: D1 }).expect(400)).body.message).toMatch(/Otro/);
    expect((await post(url, { cambio: -100, motivo: "Pérdida", descripcion: "", responsable: D1 }).expect(400)).body.message).toMatch(/negativa/);
    await post(url, { cambio: -1, motivo: "Mercadería dañada", descripcion: "", responsable: D1 }).expect(201);
    expect((await variante("Remera lisa", "M", "Negro")).variante.stock).toBe(16);
    expect((await lote("L-0001")).quedan).toBe(8); // la resta sale del lote más antiguo con stock
    await post(url, { cambio: 2, motivo: "Corrección de carga", descripcion: "", responsable: D1 }).expect(201);
    expect((await lote("L-0004")).quedan).toBe(10); // la suma va al lote más reciente
    const h = (await get("/historial")).find((r: any) => r.tipo === "Ajuste");
    expect(h.detalle).toMatch(/Remera lisa M Negro: 16 → 18 · Corrección de carga/);
  });

  it("una compra ya usada no se puede eliminar; una intacta sí", async () => {
    const compras = await get("/compras");
    const usada = compras.find((c: any) => c.fecha === "01/11/2026"); // sus lotes ya se vendieron
    expect((await del(`/compras/${usada.id}?responsable=${D1}`).expect(400)).body.message).toMatch(/ya se vendieron o ajustaron/);
    const nueva = (await post("/compras", { proveedorId: 1, fecha: "15/11/2026", envio: 500, otrosGastos: 0, responsable: D1, items: [{ producto: "Jean recto", talle: "38", color: "Azul", cantidad: 5, precio: 19000 }] }).expect(201)).body;
    expect((await variante("Jean recto", "38", "Azul")).variante.stock).toBe(9);
    await del(`/compras/${nueva.id}?responsable=${D1}`).expect(204);
    expect((await variante("Jean recto", "38", "Azul")).variante.stock).toBe(4);
    expect((await get("/lotes")).find((l: any) => l.id === "L-0005")).toBeUndefined();
  });

  it("listas: no se repiten ni se borran si están en uso, y renombrar se propaga", async () => {
    expect((await post("/colores", { nombre: "negro", hex: "#000000" }).expect(400)).body.message).toMatch(/Ya existe/);
    await post("/colores", { nombre: "Rojo", hex: "#a63d40" }).expect(201);
    const colores = await get("/colores");
    const negro = colores.find((c: any) => c.nombre === "Negro");
    expect(negro.usos).toBe(1);
    expect((await del(`/colores/${negro.id}`).expect(400)).body.message).toMatch(/No se puede eliminar/);
    await del(`/colores/${colores.find((c: any) => c.nombre === "Rojo").id}`).expect(204);
    const talles = await get("/talles");
    await put(`/talles/${talles.find((t: any) => t.nombre === "M").id}`, { nombre: "Medium" }).expect(200);
    expect((await variante("Remera lisa", "Medium", "Negro")).variante).toBeDefined();
    expect((await get("/lotes")).find((l: any) => l.id === "L-0001").talle).toBe("Medium");
  });

  it("dashboard, reportes e historial responden con los datos calculados", async () => {
    const d = await get("/dashboard");
    expect(d.indicadores).toHaveLength(4);
    expect(d.ventasSemana).toHaveLength(7);
    expect(d.ventasSemana[6].hoy).toBe(true);
    // Desde las compras de noviembre de 2026 hasta hoy: así la prueba no depende del mes en que se corra.
    const hoyISO = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
    const r = await get(`/reportes?periodo=Personalizado&desde=2026-11-01&hasta=${hoyISO}`);
    expect(r.indicadores.map((i: any) => i.etiqueta)).toEqual(["Ventas del período", "Gasto en compras y encomiendas", "Ganancia real estimada", "Valor del inventario", "Monto de envíos"]);
    expect(r.ventasPorMes).toHaveLength(6);
    expect(r.ventasPorMes[5].actual).toBe(true);
    expect(r.gastos[0].monto).toBeGreaterThan(0);
    const h = await get("/historial");
    expect(new Set(h.map((x: any) => x.responsable))).toEqual(new Set([D1, "Dueña 2"]));
    expect(h.map((x: any) => x.tipo)).toEqual(expect.arrayContaining(["Compra", "Venta", "Devolución", "Cambio", "Ajuste", "Precio"]));
  });

  it("la configuración guarda el stock mínimo y el recargo", async () => {
    await put("/configuracion", { stockMinimo: 5, recargo: 80 }).expect(200);
    expect(await get("/configuracion")).toEqual({ stockMinimo: 5, recargo: 80, responsables: [D1, "Dueña 2"] });
    // Los nombres ya no se cambian desde acá: si llegan, se ignoran.
    await put("/configuracion", { stockMinimo: 5, recargo: 80, responsables: ["X", "Y"] }).expect(200);
    expect((await get("/configuracion")).responsables).toEqual([D1, "Dueña 2"]);
  });

  it("cada persona cambia su propio nombre y lo que ya registró pasa al nombre nuevo", async () => {
    const yo = (quien: "d1" | "d2", nombre: string) => api(app, quien).put("/api/auth/yo").send({ nombre });
    expect((await yo("d1", "  ").expect(400)).body.message).toBeTruthy();
    expect((await yo("d1", "dueña 2").expect(400)).body.message).toMatch(/otra persona/);
    expect((await yo("d1", "  Ana  ").expect(200)).body).toEqual({ usuario: "duena1", nombre: "Ana" });
    expect((await yo("d2", "Beto").expect(200)).body).toEqual({ usuario: "duena2", nombre: "Beto" });
    expect((await get("/configuracion")).responsables).toEqual(["Ana", "Beto"]);
    expect((await api(app).get("/api/auth/yo").expect(200)).body).toEqual({ usuario: "duena1", nombre: "Ana" });
    // Lo registrado antes con los nombres viejos ahora figura con los nuevos.
    const h = await get("/historial");
    expect(new Set(h.map((x: any) => x.responsable))).toEqual(new Set(["Ana", "Beto"]));
    expect(new Set((await get("/compras")).map((c: any) => c.responsable))).toEqual(new Set(["Ana"]));
    expect((await get("/ventas")).every((v: any) => ["Ana", "Beto"].includes(v.responsable))).toBe(true);
    expect((await get("/productos")).filter((p: any) => p.precioCambiadoPor).every((p: any) => p.precioCambiadoPor === "Ana")).toBe(true);
    // Lo nuevo también queda a su nombre.
    const { variante: v } = await variante("Jean recto", "38", "Azul");
    await post("/ventas", { items: [{ varianteId: v.id, cantidad: 1 }], descuento: 0, medioPago: "Efectivo", nota: "", responsable: "Beto" }).expect(201);
    expect((await get("/historial"))[0]).toMatchObject({ tipo: "Venta", responsable: "Beto" });
  });
});

describe("Nombres de prendas en compras", () => {
  it("mayúsculas, tildes y espacios del medio no crean otra prenda", async () => {
    const prov = (await post("/proveedores", { nombre: "Proveedor nombres", telefono: "", ciudad: "" }).expect(201)).body;
    const [responsable] = (await get("/configuracion")).responsables; // los tests anteriores cambian los nombres
    const compra = (producto: string, extra: object = {}) =>
      post("/compras", { proveedorId: prov.id, fecha: "20/11/2026", envio: 0, otrosGastos: 0, responsable, items: [{ producto, talle: "L", color: "Negro", cantidad: 2, precio: 5000, ...extra }] });
    await compra("  Remera   básica ", { categoria: "Remeras" }).expect(201);
    const antes = await get("/productos");
    const creada = antes.find((p: any) => p.nombre === "Remera básica");
    expect(creada).toBeDefined(); // se guarda con un solo espacio entre palabras

    await compra("remeraBasiCa").expect(201);
    await compra("REMERA BASICA").expect(201);
    const despues = await get("/productos");
    expect(despues).toHaveLength(antes.length);
    const misma = despues.find((p: any) => p.id === creada.id);
    expect(misma.variantes.find((v: any) => v.talle === "L" && v.color === "Negro").stock).toBe(6);
  });
});
