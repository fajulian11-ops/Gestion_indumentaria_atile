import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { ComunService } from "../comun/comun.service";
import { TipoMovimiento } from "../generated/prisma/enums";
import { codigoLote, fechaLarga, limpiarNombre, normalizar, num, parseFecha } from "../comun/formato";
import { aCentavos, dePesos, repartir } from "../dominio/dinero";

export type LineaCompraDto = { producto: string; talle: string; color: string; cantidad: number; precio: number; categoria?: string };

const incluir = { lotes: { orderBy: { id: "asc" as const }, include: { variante: { include: { producto: true, talle: true, color: true } } } } };

@Injectable()
export class ComprasService {
  constructor(private readonly prisma: PrismaService, private readonly comun: ComunService) {}

  private dto(c: { id: number; fecha: Date; proveedorId: number | null; proveedorNombre: string; responsable: string; envio: unknown; otrosGastos: unknown; lotes: { cantidad: number; mayorista: unknown; variante: { producto: { nombre: string }; talle: { nombre: string }; color: { nombre: string } } }[] }) {
    const items = c.lotes.map((l) => ({ producto: l.variante.producto.nombre, talle: l.variante.talle.nombre, color: l.variante.color.nombre, cantidad: l.cantidad, precio: num(l.mayorista) }));
    const subtotal = c.lotes.reduce((s, l) => s + aCentavos(l.mayorista as number) * l.cantidad, 0);
    return {
      id: c.id, fecha: fechaLarga(c.fecha), proveedorId: c.proveedorId, proveedor: c.proveedorNombre, envio: num(c.envio), otrosGastos: num(c.otrosGastos), items,
      subtotal: dePesos(subtotal), total: dePesos(subtotal + aCentavos(c.envio as number) + aCentavos(c.otrosGastos as number)), cantidadPrendas: c.lotes.reduce((s, l) => s + l.cantidad, 0),
      responsable: c.responsable,
    };
  }

  async listar() {
    const compras = await this.prisma.compra.findMany({ where: { anuladaEn: null }, orderBy: [{ fecha: "desc" }, { id: "desc" }], include: incluir });
    return compras.map((c) => this.dto(c));
  }

  /**
   * Una compra es una sola transacción: crea los productos y variantes que falten, suma el stock,
   * genera un lote por línea repartiendo el envío y los otros gastos según el peso de cada línea,
   * y deja el movimiento y el historial.
   */
  async registrar(d: { proveedorId: number; fecha: string; envio: number; otrosGastos: number; items: LineaCompraDto[]; responsable: string }) {
    const fecha = parseFecha(d.fecha);
    const id = await this.prisma.transaccion(async (tx) => {
      await this.comun.bloquear(tx);
      await this.comun.validarResponsable(tx, d.responsable);
      const proveedor = await tx.proveedor.findUnique({ where: { id: d.proveedorId } });
      if (!proveedor) throw new NotFoundException("El proveedor no existe.");
      if (d.envio < 0 || d.otrosGastos < 0) throw new BadRequestException("Los gastos no pueden ser negativos.");

      const [talles, colores, categorias, productos] = await Promise.all([
        tx.talle.findMany(), tx.color.findMany(), tx.categoria.findMany(),
        tx.producto.findMany({ include: { variantes: true } }),
      ]);
      const buscar = <T extends { nombre: string }>(lista: T[], nombre: string) => lista.find((x) => normalizar(x.nombre) === normalizar(nombre));

      const subtotales = d.items.map((i) => aCentavos(i.precio) * i.cantidad);
      const gastos = repartir(aCentavos(d.envio) + aCentavos(d.otrosGastos), subtotales);

      const compra = await tx.compra.create({ data: { fecha, proveedorId: proveedor.id, proveedorNombre: proveedor.nombre, envio: d.envio, otrosGastos: d.otrosGastos, responsable: d.responsable } });
      const ultimo = await tx.lote.findFirst({ orderBy: { id: "desc" }, select: { codigo: true } });
      let numero = ultimo ? parseInt(ultimo.codigo.replace(/\D/g, ""), 10) : 0;

      for (const [n, l] of d.items.entries()) {
        const talle = buscar(talles, l.talle);
        const color = buscar(colores, l.color);
        if (!talle) throw new BadRequestException(`El talle «${l.talle}» no existe. Cargalo en Configuración.`);
        if (!color) throw new BadRequestException(`El color «${l.color}» no existe. Cargalo en Configuración.`);

        let producto = buscar(productos, l.producto);
        if (!producto) {
          const categoria = l.categoria ? buscar(categorias, l.categoria) : undefined;
          if (!categoria) throw new BadRequestException(`«${l.producto}» es una prenda nueva: elegí su categoría (o cargala en Configuración).`);
          const creado = await tx.producto.create({ data: { nombre: limpiarNombre(l.producto), codigo: await this.codigoLibre(tx, l.producto), categoriaId: categoria.id } });
          producto = { ...creado, variantes: [] };
          productos.push(producto);
        }
        let variante = producto.variantes.find((v) => v.talleId === talle.id && v.colorId === color.id);
        if (!variante) {
          variante = await tx.variante.create({ data: { productoId: producto.id, talleId: talle.id, colorId: color.id } });
          producto.variantes.push(variante);
        }

        numero += 1;
        const lote = await tx.lote.create({
          data: { codigo: codigoLote(numero), compraId: compra.id, varianteId: variante.id, cantidad: l.cantidad, mayorista: l.precio, gastosAsignados: dePesos(gastos[n]), quedan: l.cantidad },
        });
        const stock = await this.comun.moverStock(tx, variante.id, l.cantidad);
        await this.comun.movimiento(tx, { varianteId: variante.id, loteId: lote.id, tipo: TipoMovimiento.COMPRA, cantidad: l.cantidad, stockResultante: stock, responsable: d.responsable });
      }

      const total = subtotales.reduce((s, x) => s + x, 0) + aCentavos(d.envio) + aCentavos(d.otrosGastos);
      await this.comun.registrar(tx, "Compra", `${proveedor.nombre} · ${d.items.length} ${d.items.length === 1 ? "prenda" : "prendas"}`, dePesos(total), d.responsable);
      return compra.id;
    });
    const c = await this.prisma.compra.findUniqueOrThrow({ where: { id }, include: incluir });
    return this.dto(c);
  }

  private async codigoLibre(tx: Parameters<Parameters<PrismaService["transaccion"]>[0]>[0], nombre: string) {
    const base = normalizar(nombre).replace(/[^a-z]/g, "").slice(0, 3).toUpperCase().padEnd(3, "X");
    for (let n = 1; ; n++) {
      const codigo = `${base}-${String(n).padStart(3, "0")}`;
      if (!(await tx.producto.findUnique({ where: { codigo } }))) return codigo;
    }
  }

  /**
   * Anular una compra descuenta su stock y deja sus lotes fuera de las cuentas.
   * Solo se puede si no se usó ninguna unidad de sus lotes (ni vendida ni ajustada).
   */
  async anular(id: number, responsable: string) {
    await this.prisma.transaccion(async (tx) => {
      await this.comun.bloquear(tx);
      await this.comun.validarResponsable(tx, responsable);
      const c = await tx.compra.findUnique({ where: { id }, include: { lotes: { include: { variante: { include: { producto: true } } } } } });
      if (!c || c.anuladaEn) throw new NotFoundException("La compra no existe.");
      if (c.lotes.some((l) => l.quedan !== l.cantidad || num(l.recaudado) !== 0)) throw new BadRequestException("No se puede eliminar: ya se vendieron o ajustaron prendas de esta compra.");
      for (const l of c.lotes) {
        const stock = await this.comun.moverStock(tx, l.varianteId, -l.cantidad);
        await this.comun.movimiento(tx, { varianteId: l.varianteId, loteId: l.id, tipo: TipoMovimiento.ANULACION, cantidad: -l.cantidad, stockResultante: stock, responsable });
        await tx.lote.update({ where: { id: l.id }, data: { quedan: 0 } });
      }
      await tx.compra.update({ where: { id }, data: { anuladaEn: new Date() } });
      await this.comun.registrar(tx, "Compra", `Se eliminó la compra a ${c.proveedorNombre} del ${fechaLarga(c.fecha)}`, null, responsable);
    });
  }
}
