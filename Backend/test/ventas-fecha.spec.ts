// Fecha elegible al registrar o editar una venta: la ganancia, los reportes y el dashboard la cuentan en el día elegido (PostgreSQL real).
import { INestApplication } from "@nestjs/common";
import { api, levantarApp, pedido } from "./helpers/app";

let app: INestApplication;
const D1 = "Dueña 1";
const get = async (ruta: string) => (await api(app).get(`/api${ruta}`).expect(200)).body;
const post = (ruta: string, cuerpo: object) => pedido(app, "post", ruta, cuerpo);
const put = (ruta: string, cuerpo: object) => pedido(app, "put", ruta, cuerpo);
const venta = async (id: number) => (await get("/ventas")).find((v: any) => v.id === id);
const cuerpo = (varianteId: number, extra: object = {}) => ({ items: [{ varianteId, cantidad: 1 }], descuento: 0, medioPago: "Efectivo", nota: "", responsable: D1, ...extra });
const indicador = (datos: any, etiqueta: string) => datos.indicadores.find((i: any) => i.etiqueta === etiqueta).valor;
const reporte = async (periodo: string) => get(`/reportes?periodo=${encodeURIComponent(periodo)}`);

// Fechas relativas a hoy (hora argentina), para que el test no dependa del día en que se corra.
const hoyISO = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Tucuman" }).format(new Date());
const [anioHoy, mesHoy] = hoyISO.split("-").map(Number);
const dia10DeMesAnterior = new Date(Date.UTC(anioHoy, mesHoy - 2, 10)).toISOString().slice(0, 10);
const dia10DeHaceUnAnio = `${anioHoy - 1}-06-10`;

let remera: number;

beforeAll(async () => {
  app = await levantarApp();
  await post("/proveedores", { nombre: "Proveedor A", telefono: "", ciudad: "Buenos Aires" }).expect(201);
  // 3 prendas a $1.000: la inversión del lote es $3.000 y todo lo que se cobre por encima es ganancia.
  await post("/compras", { proveedorId: 1, fecha: "01/10/2026", envio: 0, otrosGastos: 0, responsable: D1, items: [{ producto: "Remera lisa", categoria: "Remeras", talle: "M", color: "Negro", cantidad: 3, precio: 1000 }] }).expect(201);
  const [rem] = await get("/productos");
  await put("/precios", { responsable: D1, cambios: [{ productoId: rem.id, precio: 14000 }] }).expect(200);
  remera = rem.variantes[0].id;
});
afterAll(async () => { await app.close(); });

describe("Venta con fecha elegida", () => {
  let vieja: any;
  it("una venta del mes pasado queda con esa fecha, y su cobro también", async () => {
    vieja = (await post("/ventas", cuerpo(remera, { fecha: dia10DeMesAnterior })).expect(201)).body;
    expect(vieja.fechaISO).toBe(dia10DeMesAnterior);
    expect(vieja.pagos[0].fecha).toBe(vieja.fecha);
    expect(vieja.pagado).toBe(14000);
  });

  it("cuenta en la ganancia y en las ventas del mes que se eligió, no en el de hoy", async () => {
    const anterior = await reporte("Mes anterior");
    expect(indicador(anterior, "Ventas del período")).toBe(14000);
    expect(indicador(anterior, "Ganancia real estimada")).toBe(11000); // 14.000 cobrados − 3.000 de inversión
    const esteMes = await reporte("Este mes");
    expect(indicador(esteMes, "Ventas del período")).toBe(0);
    expect(indicador(esteMes, "Ganancia real estimada")).toBe(0);
    const dash = await get("/dashboard");
    expect(indicador(dash, "Ventas de hoy")).toBe(0);
    expect(indicador(dash, "Ventas del mes")).toBe(0);
  });

  it("el lote figura como recuperado en la fecha de la venta, no hoy", async () => {
    const [anio, mes, dia] = dia10DeMesAnterior.split("-");
    expect((await get("/lotes"))[0].recuperadoEn).toBe(`${dia}/${mes}/${anio}`);
  });

  it("una venta de hoy suma al mes actual y sin fecha queda en el momento actual", async () => {
    const sinFecha = (await post("/ventas", cuerpo(remera)).expect(201)).body;
    const conHoy = (await post("/ventas", cuerpo(remera, { fecha: hoyISO })).expect(201)).body;
    expect(sinFecha.fechaISO).toBe(hoyISO);
    expect(conHoy.fechaISO).toBe(hoyISO);
    expect(indicador(await reporte("Este mes"), "Ventas del período")).toBe(28000);
    expect(indicador(await get("/dashboard"), "Ventas de hoy")).toBe(28000);
    expect(indicador(await reporte("Mes anterior"), "Ventas del período")).toBe(14000); // la vieja sigue donde estaba
  });

  it("agrega el año cuando la venta no es de este año", async () => {
    await post("/compras", { proveedorId: 1, fecha: "02/10/2026", envio: 0, otrosGastos: 0, responsable: D1, items: [{ producto: "Remera lisa", talle: "M", color: "Negro", cantidad: 5, precio: 1000 }] }).expect(201);
    const [anio, mes, dia] = dia10DeHaceUnAnio.split("-");
    const v = (await post("/ventas", cuerpo(remera, { fecha: dia10DeHaceUnAnio })).expect(201)).body;
    expect(v.fecha).toBe(`${dia}/${mes}/${anio} · 12:00`);
  });

  it("deja constancia de la fecha en el historial", async () => {
    const h = (await get("/historial")).find((r: any) => /con fecha 10\/06\//.test(r.detalle));
    expect(h).toBeDefined();
  });

  it("en el historial la venta vieja figura en el día en que se hizo, no hoy, y queda ordenada por esa fecha", async () => {
    const historial = await get("/historial");
    const [anio, mes, dia] = dia10DeHaceUnAnio.split("-");
    const vieja = historial.find((r: any) => r.tipo === "Venta" && /con fecha 10\/06\//.test(r.detalle));
    expect(vieja.fecha).toBe(`${dia}/${mes}/${anio} · 12:00`);
    // Las ventas de hoy (cargadas antes) van primero; la de hace un año, después de ellas.
    const posVieja = historial.indexOf(vieja);
    expect(historial.slice(0, posVieja).every((r: any) => !r.fecha.includes(`/${anio} `))).toBe(true);
    expect(historial.slice(posVieja + 1).every((r: any) => r.fecha !== undefined)).toBe(true);
    // El dashboard muestra los movimientos más recientes por fecha: la venta de hace un año no aparece entre ellos.
    const ultimos = (await get("/dashboard")).ultimosMovimientos;
    expect(ultimos.some((r: any) => r.id === vieja.id)).toBe(false);
  });

  it("rechaza una fecha futura, inexistente o mal escrita sin dejar nada a medias", async () => {
    const antes = (await get("/productos"))[0].variantes[0].stock;
    const manana = new Date(Date.now() + 36 * 3600_000).toISOString().slice(0, 10);
    for (const fecha of [manana, "2099-01-01", "2026-02-30", "10/10/2026", "ayer"]) {
      await post("/ventas", cuerpo(remera, { fecha })).expect(400);
    }
    expect((await get("/productos"))[0].variantes[0].stock).toBe(antes);
  });
});

describe("Editar la fecha de una venta", () => {
  it("mueve la venta al día elegido, con su cobro inicial, y cambia en qué mes cuenta", async () => {
    const v = (await post("/ventas", cuerpo(remera)).expect(201)).body; // de hoy
    const mesAntes = indicador(await reporte("Este mes"), "Ventas del período");
    const e = (await put(`/ventas/${v.id}`, cuerpo(remera, { fecha: dia10DeMesAnterior })).expect(200)).body;
    expect(e.fechaISO).toBe(dia10DeMesAnterior);
    expect(e.pagos[0].fecha).toBe(e.fecha);
    expect(indicador(await reporte("Este mes"), "Ventas del período")).toBe(mesAntes - 14000);
    expect((await get("/historial"))[0].detalle).toMatch(/ahora con fecha 10\//);
  });

  it("si se deja el mismo día no se toca la hora; y sin enviar fecha, tampoco", async () => {
    const v = (await post("/ventas", cuerpo(remera, { fecha: dia10DeMesAnterior })).expect(201)).body;
    const a = await put(`/ventas/${v.id}`, cuerpo(remera, { fecha: dia10DeMesAnterior, nota: "mismo día" })).expect(200);
    expect(a.body.fecha).toBe(v.fecha);
    const b = await put(`/ventas/${v.id}`, cuerpo(remera, { nota: "sin fecha" })).expect(200);
    expect(b.body.fecha).toBe(v.fecha);
  });

  it("no acepta una fecha futura al editar", async () => {
    const v = (await post("/ventas", cuerpo(remera)).expect(201)).body;
    await put(`/ventas/${v.id}`, cuerpo(remera, { fecha: "2099-01-01" })).expect(400);
    expect((await venta(v.id)).fechaISO).toBe(hoyISO);
  });

  it("los cobros posteriores conservan su fecha cuando se mueve la venta", async () => {
    const s = (await post("/ventas", cuerpo(remera, { clienta: "Lucía", pagado: 5000 })).expect(201)).body;
    await post(`/ventas/${s.id}/pagos`, { monto: 9000, medioPago: "Efectivo", responsable: D1 }).expect(201);
    const antes = await venta(s.id);
    const e = (await put(`/ventas/${s.id}`, cuerpo(remera, { clienta: "Lucía", pagado: 14000, fecha: dia10DeMesAnterior })).expect(200)).body;
    expect(e.pagos.find((p: any) => p.concepto === "Seña").fecha).toBe(e.fecha);
    expect(e.pagos.find((p: any) => p.concepto === "Saldo").fecha).toBe(antes.pagos.find((p: any) => p.concepto === "Saldo").fecha);
  });
});

describe("Reportes con rango de fechas", () => {
  const rango = (desde: string, hasta: string) => get(`/reportes?periodo=Este%20mes&desde=${desde}&hasta=${hasta}`);

  it("cuenta solo las ventas de los días elegidos (los dos incluidos)", async () => {
    const delDia = (await get("/ventas")).filter((v: any) => v.fechaISO === dia10DeMesAnterior);
    expect(delDia.length).toBeGreaterThan(0);
    const esperado = delDia.reduce((s: number, v: any) => s + v.total, 0);
    expect(indicador(await rango(dia10DeMesAnterior, dia10DeMesAnterior), "Ventas del período")).toBe(esperado);
  });

  it("un rango sin ventas da cero", async () => {
    expect(indicador(await rango("2000-01-01", "2000-01-31"), "Ventas del período")).toBe(0);
  });

  it("rechaza fechas inexistentes, incompletas o con 'desde' posterior a 'hasta'", async () => {
    for (const q of ["desde=2026-02-30&hasta=2026-03-01", "desde=2026-03-05&hasta=2026-03-01", "desde=2026-03-05", "hasta=2026-03-05", "desde=hoy&hasta=ayer"]) {
      await api(app).get(`/api/reportes?${q}`).expect(400);
    }
  });
});
