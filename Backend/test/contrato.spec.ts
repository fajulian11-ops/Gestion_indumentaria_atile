// Verifica que las respuestas de la API tengan la misma forma que los ejemplos que usa el front (src/mocks del front).
import { INestApplication } from "@nestjs/common";
import { readFileSync } from "node:fs";
import { api, levantarApp } from "./helpers/app";

let app: INestApplication;
const ejemplo = (n: string) => JSON.parse(readFileSync(`test/contrato/${n}.json`, "utf8"));

/** Forma de un valor: claves de los objetos (con sus tipos) y forma del primer elemento de las listas. */
function forma(v: unknown): unknown {
  if (Array.isArray(v)) return v.length ? [forma(v[0])] : [];
  if (v === null) return "null";
  if (typeof v === "object") return Object.fromEntries(Object.entries(v as object).sort().map(([k, x]) => [k, forma(x)]));
  return typeof v;
}
/** Igual que `forma`, pero un null del ejemplo acepta cualquier tipo (los campos opcionales). */
function compatible(real: unknown, esperado: unknown, ruta = ""): string[] {
  if (esperado === "null" || real === "null") return [];
  if (Array.isArray(esperado)) {
    if (!Array.isArray(real)) return [`${ruta}: debería ser lista`];
    return esperado.length && real.length ? compatible(real[0], esperado[0], `${ruta}[]`) : [];
  }
  if (typeof esperado === "object" && esperado !== null) {
    if (typeof real !== "object" || real === null || Array.isArray(real)) return [`${ruta}: debería ser objeto`];
    const faltan = Object.keys(esperado).filter((k) => !(k in (real as object))).map((k) => `${ruta}.${k}: falta`);
    const sobran = Object.keys(real as object).filter((k) => !(k in (esperado as object))).map((k) => `${ruta}.${k}: no está en el contrato`);
    const hijos = Object.keys(esperado).filter((k) => k in (real as object)).flatMap((k) => compatible((real as any)[k], (esperado as any)[k], `${ruta}.${k}`));
    return [...faltan, ...sobran, ...hijos];
  }
  return real === esperado ? [] : [`${ruta}: es ${String(real)} y debería ser ${String(esperado)}`];
}

beforeAll(async () => {
  app = await levantarApp();
  const r = api(app);
  const D = "Dueña 1";
  await r.post("/api/proveedores").send({ nombre: "Proveedor A", telefono: "381 555", ciudad: "Buenos Aires" });
  await r.post("/api/compras").send({ proveedorId: 1, fecha: "01/11/2026", envio: 1000, otrosGastos: 0, responsable: D, items: [{ producto: "Remera lisa", categoria: "Remeras", talle: "M", color: "Negro", cantidad: 10, precio: 6500 }, { producto: "Jean recto", categoria: "Pantalones", talle: "38", color: "Azul", cantidad: 5, precio: 19000 }] }).expect(201);
  await r.put("/api/precios").send({ responsable: D, cambios: [{ productoId: 1, precio: 14000 }] }).expect(200);
  const v = (await r.get("/api/productos")).body[0].variantes[0].id;
  const venta = (await r.post("/api/ventas").send({ items: [{ varianteId: v, cantidad: 2 }], descuento: 0, medioPago: "Efectivo", nota: "", responsable: D }).expect(201)).body;
  await r.post("/api/envios").send({ clienta: "Lucía Paz", direccion: "Av. Mate de Luna 1450", fecha: "2026-12-07", items: [{ varianteId: v, cantidad: 1 }], descuento: 0, costoEnvio: 3500, pagado: 5000, medioPago: "Transferencia", responsable: D }).expect(201);
  await r.post("/api/devoluciones").send({ ventaId: venta.id, itemId: venta.items[0].id, cantidad: 1, motivo: "Talle incorrecto", destino: "Vuelve al inventario", responsable: D }).expect(201);
});
afterAll(async () => { await app.close(); });

describe("las respuestas tienen la forma que espera el front", () => {
  const rutas: [string, string][] = [
    ["/api/productos", "productos"], ["/api/proveedores", "proveedores"], ["/api/compras", "compras"], ["/api/lotes", "lotes"], ["/api/ventas", "ventas"],
    ["/api/devoluciones", "devoluciones"], ["/api/historial", "historial"], ["/api/categorias", "categorias"], ["/api/talles", "talles"], ["/api/colores", "colores"],
    ["/api/configuracion", "configuracion"], ["/api/lotes/L-0001", "lote-detalle"], ["/api/dashboard", "dashboard"], ["/api/reportes?periodo=Este%20mes", "reportes"], ["/api/envios", "envios"],
  ];
  it.each(rutas)("%s", async (ruta, archivo) => {
    const real = (await api(app).get(ruta).expect(200)).body;
    const problemas = compatible(forma(real), forma(ejemplo(archivo)));
    expect(problemas).toEqual([]);
  });
});
