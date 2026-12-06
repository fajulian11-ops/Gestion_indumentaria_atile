import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService, Tx } from "../prisma/prisma.service";
import { ComunService } from "../comun/comun.service";
import { DestinoPrenda, TipoDevolucion, TipoMovimiento } from "../generated/prisma/enums";
import { codigoVenta, fechaHora, num, pesosTexto } from "../comun/formato";
import { aCentavos, dePesos } from "../dominio/dinero";
import { tomarDeLotes } from "../dominio/lotes";

export const MOTIVOS = ["Talle incorrecto", "Falla de fábrica", "Cambio de opinión", "Otro"];
export const DESTINOS: Record<string, DestinoPrenda> = { "Vuelve al inventario": DestinoPrenda.VUELVE_A_STOCK, "Queda fuera de stock (dañada)": DestinoPrenda.FUERA_DE_STOCK };
const MEDIOS_CAMBIO = ["Efectivo", "Transferencia", "Tarjeta"];

type Parte = { loteId: number; cantidad: number; importeCentavos: number };
const nombreVariante = (v: { producto: { nombre: string }; talle: { nombre: string }; color: { nombre: string } }) => `${v.producto.nombre} ${v.talle.nombre} ${v.color.nombre}`;

@Injectable()
export class DevolucionesService {
  constructor(private readonly prisma: PrismaService, private readonly comun: ComunService) {}

  async listar() {
    const filas = await this.prisma.devolucion.findMany({
      where: { anuladaEn: null }, orderBy: { id: "desc" },
      include: { ventaItem: { include: { variante: { include: { producto: true, talle: true, color: true } } } } },
    });
    const nuevas = await this.prisma.variante.findMany({ where: { id: { in: filas.map((f) => f.nuevaVarianteId).filter((x): x is number => x != null) } }, include: { producto: true, talle: true, color: true } });
    return filas.map((f) => {
      const prenda = nombreVariante(f.ventaItem.variante);
      const nueva = nuevas.find((n) => n.id === f.nuevaVarianteId);
      return {
        id: f.id, fecha: fechaHora(f.fecha), tipo: f.tipo === TipoDevolucion.CAMBIO ? "Cambio" : "Devolución", ventaId: f.ventaItem.ventaId, ventaCodigo: codigoVenta(f.ventaItem.ventaId),
        detalle: f.tipo === TipoDevolucion.CAMBIO ? `${prenda} → ${nueva ? nombreVariante(nueva) : "otra prenda"}` : `${prenda} x${f.cantidad} · ${f.destino === DestinoPrenda.VUELVE_A_STOCK ? "vuelve a stock" : "queda fuera de stock"}`,
        importe: num(f.importe), responsable: f.responsable,
      };
    });
  }

  /** Renglón de una venta, con las unidades que todavía se pueden devolver o cambiar. */
  private async renglon(tx: Tx, ventaId: number, itemId: number) {
    const item = await tx.ventaItem.findFirst({
      where: { id: itemId, ventaId, venta: { anuladaEn: null } },
      include: { variante: { include: { producto: true, talle: true, color: true } }, devoluciones: { where: { anuladaEn: null }, select: { cantidad: true } } },
    });
    if (!item) throw new NotFoundException("La venta o la prenda no existe.");
    // Con una seña a medio cobrar no se sabe cuánto devolver o cobrar de diferencia: primero se cobra el saldo.
    const saldo = await this.comun.saldoVenta(tx, ventaId);
    if (saldo > 0) throw new BadRequestException(`Esta venta tiene un saldo pendiente de ${pesosTexto(dePesos(saldo))}: cobralo antes de registrar una devolución o un cambio.`);
    return { item, devolubles: item.cantidad - item.devoluciones.reduce((s, d) => s + d.cantidad, 0) };
  }

  /** Qué parte de lo recaudado en cada lote se revierte al devolver `cantidad` unidades de un renglón (por el orden en que salieron). */
  private async calcularReversion(tx: Tx, itemId: number, cantidad: number): Promise<Parte[]> {
    const asignaciones = await tx.ventaItemLote.findMany({ where: { ventaItemId: itemId }, orderBy: { id: "asc" } });
    const previas = await tx.devolucionLote.findMany({ where: { devolucion: { ventaItemId: itemId, anuladaEn: null } } });
    let falta = cantidad;
    const partes: Parte[] = [];
    for (const a of asignaciones) {
      if (falta <= 0) break;
      const propias = previas.filter((p) => p.loteId === a.loteId);
      const cantRestante = a.cantidad - propias.reduce((s, p) => s + p.cantidad, 0);
      const impRestante = aCentavos(a.importe) - propias.reduce((s, p) => s + aCentavos(p.importe), 0);
      if (cantRestante <= 0) continue;
      const toma = Math.min(cantRestante, falta);
      partes.push({ loteId: a.loteId, cantidad: toma, importeCentavos: toma === cantRestante ? impRestante : Math.round((impRestante * toma) / cantRestante) });
      falta -= toma;
    }
    if (falta > 0) throw new BadRequestException("No hay unidades de esta venta para devolver.");
    return partes;
  }

  private async aplicarReversion(tx: Tx, devolucionId: number, varianteId: number, partes: Parte[], repone: boolean, tipo: TipoMovimiento, responsable: string) {
    for (const p of partes) {
      await tx.devolucionLote.create({ data: { devolucionId, loteId: p.loteId, cantidad: p.cantidad, importe: dePesos(p.importeCentavos), reponeStock: repone } });
      await tx.lote.update({ where: { id: p.loteId }, data: { recaudado: { decrement: dePesos(p.importeCentavos) }, ...(repone ? { quedan: { increment: p.cantidad } } : {}) } });
      await this.comun.actualizarRecuperacion(tx, p.loteId);
      if (repone) {
        const stock = await this.comun.moverStock(tx, varianteId, p.cantidad);
        await this.comun.movimiento(tx, { varianteId, loteId: p.loteId, tipo, cantidad: p.cantidad, stockResultante: stock, responsable });
      }
    }
  }

  async devolver(d: { ventaId: number; itemId: number; cantidad: number; motivo: string; destino: string; responsable: string }) {
    if (!MOTIVOS.includes(d.motivo)) throw new BadRequestException("Elegí un motivo de la lista.");
    const destino = DESTINOS[d.destino];
    if (!destino) throw new BadRequestException("Elegí el destino de la prenda.");
    const id = await this.prisma.transaccion(async (tx) => {
      await this.comun.bloquear(tx);
      await this.comun.validarResponsable(tx, d.responsable);
      const { item, devolubles } = await this.renglon(tx, d.ventaId, d.itemId);
      if (d.cantidad > devolubles) throw new BadRequestException(`No podés devolver más de lo disponible (máximo ${devolubles}).`);
      const partes = await this.calcularReversion(tx, item.id, d.cantidad);
      const total = partes.reduce((s, p) => s + p.importeCentavos, 0);
      const repone = destino === DestinoPrenda.VUELVE_A_STOCK;
      const dev = await tx.devolucion.create({ data: { tipo: TipoDevolucion.DEVOLUCION, ventaItemId: item.id, cantidad: d.cantidad, motivo: d.motivo, destino, importe: dePesos(total), responsable: d.responsable } });
      await this.aplicarReversion(tx, dev.id, item.varianteId, partes, repone, TipoMovimiento.DEVOLUCION, d.responsable);
      await this.comun.registrar(tx, "Devolución", `${nombreVariante(item.variante)} x${d.cantidad} · ${repone ? "vuelve a stock" : "queda fuera de stock"}`, -dePesos(total), d.responsable);
      return dev.id;
    });
    return (await this.listar()).find((x) => x.id === id)!;
  }

  /** Cambio de una unidad: repone la prenda entregada, entrega la nueva (del lote más antiguo) y no duplica la venta. */
  async cambiar(d: { ventaId: number; itemId: number; nuevaVarianteId: number; medioPago: string; responsable: string }) {
    if (!MEDIOS_CAMBIO.includes(d.medioPago)) throw new BadRequestException("Elegí un medio de pago para la diferencia.");
    const id = await this.prisma.transaccion(async (tx) => {
      await this.comun.bloquear(tx);
      await this.comun.validarResponsable(tx, d.responsable);
      const { item, devolubles } = await this.renglon(tx, d.ventaId, d.itemId);
      if (devolubles < 1) throw new BadRequestException("Esta prenda ya fue devuelta o cambiada por completo.");
      if (d.nuevaVarianteId === item.varianteId) throw new BadRequestException("Elegí una prenda distinta a la que se entrega.");
      const nueva = await tx.variante.findUnique({ where: { id: d.nuevaVarianteId }, include: { producto: true, talle: true, color: true } });
      if (!nueva) throw new NotFoundException("La prenda nueva no existe.");
      const precio = aCentavos(num(nueva.producto.precioVenta));
      if (!nueva.producto.activo || precio <= 0) throw new BadRequestException(`«${nueva.producto.nombre}» no se puede vender: está desactivado o no tiene precio.`);
      if (nueva.stock < 1) throw new BadRequestException(`No hay stock de ${nombreVariante(nueva)}.`);

      const partes = await this.calcularReversion(tx, item.id, 1);
      const revertido = partes.reduce((s, p) => s + p.importeCentavos, 0);
      const asignacion = tomarDeLotes((await this.comun.lotesDisponibles(tx, nueva.id)).map((l) => ({ id: l.id, quedan: l.quedan })), 1);
      if (!asignacion) throw new BadRequestException(`Los lotes de ${nombreVariante(nueva)} no alcanzan.`);

      const dev = await tx.devolucion.create({ data: { tipo: TipoDevolucion.CAMBIO, ventaItemId: item.id, cantidad: 1, destino: DestinoPrenda.VUELVE_A_STOCK, importe: dePesos(precio - revertido), nuevaVarianteId: nueva.id, medioPago: d.medioPago, responsable: d.responsable } });
      await this.aplicarReversion(tx, dev.id, item.varianteId, partes, true, TipoMovimiento.CAMBIO, d.responsable);
      const lote = asignacion[0];
      await tx.cambioLote.create({ data: { devolucionId: dev.id, loteId: lote.loteId, cantidad: 1, importe: dePesos(precio) } });
      await tx.lote.update({ where: { id: lote.loteId }, data: { quedan: { decrement: 1 }, recaudado: { increment: dePesos(precio) } } });
      await this.comun.actualizarRecuperacion(tx, lote.loteId);
      const stock = await this.comun.moverStock(tx, nueva.id, -1);
      await this.comun.movimiento(tx, { varianteId: nueva.id, loteId: lote.loteId, tipo: TipoMovimiento.CAMBIO, cantidad: -1, stockResultante: stock, responsable: d.responsable });
      await this.comun.registrar(tx, "Cambio", `${nombreVariante(item.variante)} → ${nombreVariante(nueva)}`, dePesos(precio - revertido), d.responsable);
      return dev.id;
    });
    return (await this.listar()).find((x) => x.id === id)!;
  }

  /** Anular una devolución o un cambio deshace sus efectos en stock, lotes y recaudación. */
  async anular(id: number, responsable: string) {
    await this.prisma.transaccion(async (tx) => {
      await this.comun.bloquear(tx);
      await this.comun.validarResponsable(tx, responsable);
      const dev = await tx.devolucion.findUnique({ where: { id }, include: { lotes: true, entregados: true, ventaItem: { include: { variante: { include: { producto: true, talle: true, color: true } } } } } });
      if (!dev || dev.anuladaEn) throw new NotFoundException("La devolución no existe.");
      for (const l of dev.lotes.filter((x) => x.reponeStock)) {
        const lote = await tx.lote.findUniqueOrThrow({ where: { id: l.loteId } });
        if (lote.quedan < l.cantidad) throw new BadRequestException("No se puede eliminar: las prendas devueltas ya se vendieron de nuevo.");
      }
      for (const l of dev.lotes) {
        await tx.lote.update({ where: { id: l.loteId }, data: { recaudado: { increment: num(l.importe) }, ...(l.reponeStock ? { quedan: { decrement: l.cantidad } } : {}) } });
        await this.comun.actualizarRecuperacion(tx, l.loteId);
        if (l.reponeStock) {
          const stock = await this.comun.moverStock(tx, dev.ventaItem.varianteId, -l.cantidad);
          await this.comun.movimiento(tx, { varianteId: dev.ventaItem.varianteId, loteId: l.loteId, tipo: TipoMovimiento.ANULACION, cantidad: -l.cantidad, stockResultante: stock, responsable });
        }
      }
      for (const e of dev.entregados) {
        await tx.lote.update({ where: { id: e.loteId }, data: { quedan: { increment: e.cantidad }, recaudado: { decrement: num(e.importe) } } });
        await this.comun.actualizarRecuperacion(tx, e.loteId);
        const stock = await this.comun.moverStock(tx, dev.nuevaVarianteId!, e.cantidad);
        await this.comun.movimiento(tx, { varianteId: dev.nuevaVarianteId!, loteId: e.loteId, tipo: TipoMovimiento.ANULACION, cantidad: e.cantidad, stockResultante: stock, responsable });
      }
      await tx.devolucion.update({ where: { id }, data: { anuladaEn: new Date() } });
      const tipo = dev.tipo === TipoDevolucion.CAMBIO ? "Cambio" : "Devolución";
      await this.comun.registrar(tx, tipo, `Se eliminó ${tipo === "Cambio" ? "el cambio" : "la devolución"} de ${nombreVariante(dev.ventaItem.variante)}`, null, responsable);
    });
  }
}
