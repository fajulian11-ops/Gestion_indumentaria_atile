// Carga inicial. `npm run seed` crea lo mínimo (listas, dos personas y configuración). No crea usuarios ni contraseñas.
// `npm run seed -- --demo` además carga compras, precios, ventas y una devolución de ejemplo,
// pasando por los mismos servicios que usa la API (así los lotes y el stock quedan coherentes).
import "dotenv/config";
import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";
import { ComprasService } from "../src/compras/compras.service";
import { ProductosService } from "../src/productos/productos.service";
import { ProveedoresService } from "../src/proveedores/proveedores.service";
import { VentasService } from "../src/ventas/ventas.service";
import { DevolucionesService } from "../src/devoluciones/devoluciones.service";

const CATEGORIAS = ["Remeras", "Pantalones", "Abrigos", "Vestidos", "Shorts", "Buzos", "Faldas"];
const TALLES = ["XS", "S", "M", "L", "XL", "36", "38", "40", "42", "44"];
const COLORES: [string, string][] = [["Negro", "#1f1b1a"], ["Crudo", "#f1ede6"], ["Blanco", "#ffffff"], ["Gris", "#8a8d91"], ["Beige", "#cdb99a"], ["Verde", "#6c8a6b"], ["Azul", "#2f4e7a"], ["Rojo", "#a63d40"]];

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ["error"] });
  const prisma = app.get(PrismaService);

  await prisma.configuracion.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
  for (const [i, nombre] of ["Dueña 1", "Dueña 2"].entries()) await prisma.responsable.upsert({ where: { nombre }, create: { nombre, orden: i + 1 }, update: {} });
  for (const nombre of CATEGORIAS) await prisma.categoria.upsert({ where: { nombre }, create: { nombre }, update: {} });
  for (const [i, nombre] of TALLES.entries()) await prisma.talle.upsert({ where: { nombre }, create: { nombre, orden: i + 1 }, update: {} });
  for (const [nombre, hex] of COLORES) await prisma.color.upsert({ where: { nombre }, create: { nombre, hex }, update: {} });
  console.log("Listas, responsables y configuración cargados.");
  // Los usuarios (con contraseña) no se crean acá: cada una crea el suyo con `npm run crear-usuario -- <usuario>`.
  if ((await prisma.usuario.count()) === 0) console.log("Todavía no hay usuarios: crealos con  npm run crear-usuario -- <usuario>");

  if (process.argv.includes("--demo")) {
    if ((await prisma.compra.count()) > 0) {
      console.log("Ya hay compras cargadas: no se agregan los datos de ejemplo.");
    } else {
      const proveedores = app.get(ProveedoresService);
      const compras = app.get(ComprasService);
      const productos = app.get(ProductosService);
      const ventas = app.get(VentasService);
      const devoluciones = app.get(DevolucionesService);
      const D1 = "Dueña 1", D2 = "Dueña 2";

      const a = await proveedores.crear({ nombre: "Proveedor A", telefono: "381 555-0101", ciudad: "Buenos Aires" });
      const t = await proveedores.crear({ nombre: "Textil Norte", telefono: "381 555-0102", ciudad: "San Miguel de Tucumán" });
      const l = (producto: string, talle: string, color: string, cantidad: number, precio: number, categoria?: string) => ({ producto, talle, color, cantidad, precio, categoria });

      await compras.registrar({ proveedorId: a.id, fecha: "12/10/2026", envio: 6000, otrosGastos: 0, responsable: D1, items: [l("Remera lisa", "M", "Crudo", 10, 6500, "Remeras")] });
      await compras.registrar({ proveedorId: t.id, fecha: "29/10/2026", envio: 18000, otrosGastos: 0, responsable: D2, items: [l("Remera lisa", "M", "Crudo", 10, 7500), l("Jean recto", "38", "Azul", 10, 19000, "Pantalones")] });
      await compras.registrar({
        proveedorId: a.id, fecha: "14/11/2026", envio: 12000, otrosGastos: 2000, responsable: D1,
        items: [
          l("Remera lisa", "M", "Crudo", 10, 8000), l("Remera lisa", "M", "Negro", 10, 8000), l("Remera lisa", "L", "Crudo", 10, 8000),
          l("Campera liviana", "L", "Beige", 8, 26000, "Abrigos"), l("Vestido midi", "S", "Verde", 6, 15500, "Vestidos"), l("Buzo canguro", "M", "Gris", 12, 17000, "Buzos"), l("Short de lino", "M", "Crudo", 10, 11000, "Shorts"),
        ],
      });

      const lista = await productos.listar();
      const id = (nombre: string) => lista.find((p) => p.nombre === nombre)!.id;
      await productos.guardarPrecios({ responsable: D1, cambios: [
        { productoId: id("Remera lisa"), precio: 14000 }, { productoId: id("Jean recto"), precio: 42500 }, { productoId: id("Campera liviana"), precio: 58000 },
        { productoId: id("Vestido midi"), precio: 36000 }, { productoId: id("Buzo canguro"), precio: 39000 }, { productoId: id("Short de lino"), precio: 24000 },
      ] });

      const v = async (nombre: string, talle: string, color: string) => (await productos.listar()).find((p) => p.nombre === nombre)!.variantes.find((x) => x.talle === talle && x.color === color)!.id;
      await ventas.registrar({ items: [{ varianteId: await v("Remera lisa", "M", "Crudo"), cantidad: 14 }], descuento: 0, medioPago: "Efectivo", nota: "", responsable: D1 });
      await ventas.registrar({ items: [{ varianteId: await v("Jean recto", "38", "Azul"), cantidad: 1 }], descuento: 0, medioPago: "Transferencia", nota: "", responsable: D2 });
      const compraBuzo = await ventas.registrar({ items: [{ varianteId: await v("Buzo canguro", "M", "Gris"), cantidad: 1 }], descuento: 0, medioPago: "Tarjeta", nota: "", responsable: D1 });
      await ventas.registrar({ items: [{ varianteId: await v("Vestido midi", "S", "Verde"), cantidad: 1 }], descuento: 3600, medioPago: "Efectivo", nota: "Descuento por pago en efectivo", responsable: D1 });
      // Una reserva con seña, con la bolsa esperando en el local, y una ya entregada.
      const camp = await v("Campera liviana", "L", "Beige");
      await ventas.registrar({ items: [{ varianteId: camp, cantidad: 1 }], descuento: 0, medioPago: "Efectivo", nota: "Bolsa 3. Retira el sábado", clienta: "Lucía Pérez", turno: "Tarde", pagado: 20000, retiroPendiente: true, responsable: D1 });
      const entregada = await ventas.registrar({ items: [{ varianteId: await v("Short de lino", "M", "Crudo"), cantidad: 1 }], descuento: 0, medioPago: "Transferencia", clienta: "Sofi", turno: "Mañana", retiroPendiente: true, responsable: D2 });
      await ventas.marcarRetiro(entregada.id, { pendiente: false, responsable: D2 });
      await devoluciones.devolver({ ventaId: compraBuzo.id, itemId: compraBuzo.items[0].id, cantidad: 1, motivo: "Talle incorrecto", destino: "Vuelve al inventario", responsable: D1 });
      console.log("Datos de ejemplo cargados.");
    }
  }
  await app.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
