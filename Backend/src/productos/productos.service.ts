import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { ComunService } from "../comun/comun.service";
import { TipoMovimiento } from "../generated/prisma/enums";
import { fechaHora, limpiarNombre, normalizar, num, pesosTexto } from "../comun/formato";
import { costoRealUnidad } from "../dominio/lotes";
import { dePesos, aCentavos } from "../dominio/dinero";
import { estadoStock } from "../dominio/stock";
import { MAX_FOTO_BYTES, tipoDeImagen } from "../dominio/imagen";
import { tomarDeLotes } from "../dominio/lotes";

export const MOTIVOS_AJUSTE = ["Mercadería dañada", "Pérdida", "Diferencia de inventario", "Corrección de carga", "Otro"];

@Injectable()
export class ProductosService {
  constructor(private readonly prisma: PrismaService, private readonly comun: ComunService) {}

  /** Lista de productos con stock por variante y costos del último lote (todo calculado acá). */
  async listar(idProducto?: number) {
    const cfg = await this.comun.config(this.prisma);
    const productos = await this.prisma.producto.findMany({
      where: idProducto ? { id: idProducto } : undefined,
      orderBy: { id: "asc" },
      include: { categoria: true, foto: { select: { actualizadaEn: true } }, variantes: { orderBy: { id: "asc" }, include: { talle: true, color: true } } },
    });
    const ultimos = await this.prisma.lote.findMany({
      where: { compra: { anuladaEn: null }, variante: { productoId: { in: productos.map((p) => p.id) } } },
      orderBy: [{ creadoEn: "desc" }, { id: "desc" }],
      include: { variante: { select: { productoId: true } } },
    });
    // Movimiento de cada producto: fecha de su última venta y unidades vendidas en los últimos 30 días (para ordenar el catálogo).
    const hace30 = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const movimiento = new Map<number, { ultima: Date; vendidas30: number }>();
    const vendidos = await this.prisma.ventaItem.findMany({
      where: { venta: { anuladaEn: null }, variante: { productoId: { in: productos.map((p) => p.id) } } },
      select: { cantidad: true, variante: { select: { productoId: true } }, venta: { select: { fecha: true } } },
    });
    for (const i of vendidos) {
      const m = movimiento.get(i.variante.productoId) ?? { ultima: i.venta.fecha, vendidas30: 0 };
      if (i.venta.fecha > m.ultima) m.ultima = i.venta.fecha;
      if (i.venta.fecha.getTime() >= hace30) m.vendidas30 += i.cantidad;
      movimiento.set(i.variante.productoId, m);
    }
    return productos.map((p) => {
      const precio = num(p.precioVenta);
      const lote = ultimos.find((l) => l.variante.productoId === p.id);
      let costos: null | { costoReal: number; recomendado: number; recargoPct: number | null; margenPct: number | null; bajoRecomendado: boolean } = null;
      if (lote) {
        const costoReal = costoRealUnidad({ mayorista: num(lote.mayorista), cantidad: lote.cantidad, gastosAsignados: num(lote.gastosAsignados) });
        const recomendado = Math.round(costoReal * (1 + cfg.recargoPct / 100));
        costos = {
          costoReal,
          recomendado,
          recargoPct: precio > 0 && costoReal > 0 ? Math.round(((precio - costoReal) / costoReal) * 100) : null,
          margenPct: precio > 0 ? Math.round(((precio - costoReal) / precio) * 100) : null,
          bajoRecomendado: precio > 0 && precio < recomendado,
        };
      }
      return {
        id: p.id, codigo: p.codigo, nombre: p.nombre, categoria: p.categoria.nombre, descripcion: p.descripcion, precio, activo: p.activo,
        // Último cambio de precio: quién lo hizo y cuándo (null si el precio nunca se cambió).
        precioCambiadoPor: p.precioCambiadoPor, precioCambiadoEn: p.precioCambiadoEn ? fechaHora(p.precioCambiadoEn) : null,
        // Ruta (relativa a la API) de la foto; cambia cuando se sube otra para que el navegador no muestre la vieja.
        foto: p.foto ? `/productos/${p.id}/foto?v=${p.foto.actualizadaEn.getTime()}` : null,
        ultimaVenta: movimiento.get(p.id)?.ultima.toISOString() ?? null, vendidas30: movimiento.get(p.id)?.vendidas30 ?? 0,
        variantes: p.variantes.map((v) => ({ id: v.id, talle: v.talle.nombre, color: v.color.nombre, hex: v.color.hex, stock: v.stock, estado: estadoStock(v.stock, cfg.stockMinimo) })),
        costos,
      };
    });
  }

  private async uno(id: number) {
    const [p] = await this.listar(id);
    if (!p) throw new NotFoundException("El producto no existe.");
    return p;
  }

  async guardarFoto(id: number, archivo?: { buffer: Buffer; size: number }) {
    await this.uno(id);
    if (!archivo || archivo.size === 0) throw new BadRequestException("Elegí una imagen para la foto.");
    if (archivo.size > MAX_FOTO_BYTES) throw new BadRequestException("La imagen es demasiado pesada (máximo 4 MB).");
    const tipo = tipoDeImagen(archivo.buffer);
    if (!tipo) throw new BadRequestException("El archivo no es una imagen válida. Usá una foto JPG, PNG o WebP.");
    const datos = new Uint8Array(archivo.buffer);
    await this.prisma.productoFoto.upsert({
      where: { productoId: id },
      create: { productoId: id, tipo, datos },
      update: { tipo, datos, actualizadaEn: new Date() },
    });
    return this.uno(id);
  }

  async quitarFoto(id: number) {
    await this.uno(id);
    await this.prisma.productoFoto.deleteMany({ where: { productoId: id } });
    return this.uno(id);
  }

  async foto(id: number) {
    const f = await this.prisma.productoFoto.findUnique({ where: { productoId: id } });
    if (!f) throw new NotFoundException("La prenda no tiene foto.");
    return { tipo: f.tipo, datos: Buffer.from(f.datos) };
  }

  async editar(id: number, d: { nombre: string; codigo: string; categoria: string; descripcion: string }) {
    const actual = await this.prisma.producto.findUnique({ where: { id } });
    if (!actual) throw new NotFoundException("El producto no existe.");
    const categoria = await this.prisma.categoria.findUnique({ where: { nombre: d.categoria } });
    if (!categoria) throw new BadRequestException("La categoría no existe. Cargala en Configuración.");
    const otros = await this.prisma.producto.findMany({ where: { id: { not: id } }, select: { nombre: true, codigo: true } });
    if (otros.some((o) => normalizar(o.nombre) === normalizar(d.nombre))) throw new BadRequestException("Ya existe un producto con ese nombre.");
    if (otros.some((o) => o.codigo.toUpperCase() === d.codigo.toUpperCase())) throw new BadRequestException("Ya existe un producto con ese código.");
    await this.prisma.producto.update({ where: { id }, data: { nombre: limpiarNombre(d.nombre), codigo: d.codigo.trim().toUpperCase(), categoriaId: categoria.id, descripcion: d.descripcion.trim() } });
    return this.uno(id);
  }

  async cambiarEstado(id: number, activo: boolean) {
    await this.uno(id);
    await this.prisma.producto.update({ where: { id }, data: { activo } });
    return this.uno(id);
  }

  /** Un producto con compras registradas no se borra (se perdería su historia): se desactiva. */
  async eliminar(id: number) {
    await this.uno(id);
    const lotes = await this.prisma.lote.count({ where: { variante: { productoId: id } } });
    if (lotes > 0) throw new BadRequestException("No se puede eliminar: tiene compras registradas. Usá Desactivar para dejar de venderlo.");
    await this.prisma.producto.delete({ where: { id } });
  }

  async editarVariante(productoId: number, id: number, d: { talle: string; color: string }) {
    const v = await this.prisma.variante.findFirst({ where: { id, productoId } });
    if (!v) throw new NotFoundException("La variante no existe.");
    const talle = await this.prisma.talle.findUnique({ where: { nombre: d.talle } });
    const color = await this.prisma.color.findUnique({ where: { nombre: d.color } });
    if (!talle) throw new BadRequestException(`El talle «${d.talle}» no existe. Cargalo en Configuración.`);
    if (!color) throw new BadRequestException(`El color «${d.color}» no existe. Cargalo en Configuración.`);
    const repetida = await this.prisma.variante.findFirst({ where: { productoId, talleId: talle.id, colorId: color.id, id: { not: id } } });
    if (repetida) throw new BadRequestException("Ya existe esa combinación de talle y color.");
    await this.prisma.variante.update({ where: { id }, data: { talleId: talle.id, colorId: color.id } });
    return this.uno(productoId);
  }

  async eliminarVariante(productoId: number, id: number) {
    const v = await this.prisma.variante.findFirst({ where: { id, productoId } });
    if (!v) throw new NotFoundException("La variante no existe.");
    const lotes = await this.prisma.lote.count({ where: { varianteId: id } });
    if (lotes > 0) throw new BadRequestException("No se puede quitar: tiene compras registradas.");
    await this.prisma.variante.delete({ where: { id } });
  }

  /**
   * Ajuste manual de stock. Una resta sale de los lotes más antiguos; una suma se asigna al lote más reciente
   * de la variante (sin cambiar su inversión). Queda el movimiento y el historial.
   */
  async ajustar(productoId: number, id: number, d: { cambio: number; motivo: string; descripcion: string; responsable: string }) {
    if (d.cambio === 0) throw new BadRequestException("El ajuste no puede ser cero.");
    if (!MOTIVOS_AJUSTE.includes(d.motivo)) throw new BadRequestException("Elegí un motivo de la lista.");
    if (d.motivo === "Otro" && !d.descripcion?.trim()) throw new BadRequestException("Si el motivo es «Otro», escribí qué pasó.");
    await this.prisma.transaccion(async (tx) => {
      await this.comun.bloquear(tx);
      await this.comun.validarResponsable(tx, d.responsable);
      const v = await tx.variante.findFirst({ where: { id, productoId }, include: { producto: true, talle: true, color: true } });
      if (!v) throw new NotFoundException("La variante no existe.");
      const antes = v.stock;
      const despues = antes + d.cambio;
      if (despues < 0) throw new BadRequestException("La cantidad resultante no puede ser negativa.");

      if (d.cambio < 0) {
        const lotes = await this.comun.lotesDisponibles(tx, id);
        const asignaciones = tomarDeLotes(lotes, -d.cambio);
        if (!asignaciones) throw new BadRequestException("Los lotes de esta prenda no alcanzan para el ajuste.");
        let stock = antes;
        for (const a of asignaciones) {
          await tx.lote.update({ where: { id: a.loteId }, data: { quedan: { decrement: a.cantidad } } });
          stock -= a.cantidad;
          await this.comun.movimiento(tx, { varianteId: id, loteId: a.loteId, tipo: TipoMovimiento.AJUSTE, cantidad: -a.cantidad, stockResultante: stock, responsable: d.responsable, motivo: d.motivo, descripcion: d.descripcion?.trim() });
        }
      } else {
        const lote = await tx.lote.findFirst({ where: { varianteId: id, compra: { anuladaEn: null } }, orderBy: [{ creadoEn: "desc" }, { id: "desc" }] });
        if (!lote) throw new BadRequestException("Esta prenda no tiene ningún lote al que sumarle unidades.");
        await tx.lote.update({ where: { id: lote.id }, data: { quedan: { increment: d.cambio } } });
        await this.comun.movimiento(tx, { varianteId: id, loteId: lote.id, tipo: TipoMovimiento.AJUSTE, cantidad: d.cambio, stockResultante: despues, responsable: d.responsable, motivo: d.motivo, descripcion: d.descripcion?.trim() });
      }
      await tx.variante.update({ where: { id }, data: { stock: despues } });
      const nombre = `${v.producto.nombre} ${v.talle.nombre} ${v.color.nombre}`;
      await this.comun.registrar(tx, "Ajuste", `${nombre}: ${antes} → ${despues} · ${d.motivo}${d.descripcion?.trim() ? ` (${d.descripcion.trim()})` : ""}`, null, d.responsable);
    });
    return this.uno(productoId);
  }

  async guardarPrecios(d: { responsable: string; cambios: { productoId: number; precio: number }[] }) {
    await this.prisma.transaccion(async (tx) => {
      await this.comun.validarResponsable(tx, d.responsable);
      for (const c of d.cambios) {
        if (!(c.precio > 0)) throw new BadRequestException("El precio debe ser mayor a cero.");
        const p = await tx.producto.findUnique({ where: { id: c.productoId } });
        if (!p) throw new NotFoundException("Un producto de la lista no existe.");
        const anterior = num(p.precioVenta);
        if (aCentavos(anterior) === aCentavos(c.precio)) continue;
        await tx.producto.update({ where: { id: p.id }, data: { precioVenta: dePesos(aCentavos(c.precio)), precioCambiadoPor: d.responsable, precioCambiadoEn: new Date() } });
        await this.comun.registrar(tx, "Precio", `${p.nombre}: ${pesosTexto(anterior)} → ${pesosTexto(c.precio)}`, null, d.responsable);
      }
    });
    return this.listar();
  }
}
