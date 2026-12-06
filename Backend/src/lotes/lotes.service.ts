import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { codigoVenta, fechaCorta, fechaHora, fechaLargaArgentina, num } from "../comun/formato";
import { aCentavos, dePesos } from "../dominio/dinero";
import { costoRealUnidad, EventoLote, gananciaLote, gananciaPeriodo, gastosPorUnidad, inversionLote } from "../dominio/lotes";
import { rangoDePeriodo, type Rango } from "../dominio/periodo";

const incluir = { compra: true, variante: { include: { producto: true, talle: true, color: true } } };

@Injectable()
export class LotesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Eventos que suman o restan recaudación a cada lote, por fecha (ventas, entregas de cambios y devoluciones). */
  async eventosPorLote(): Promise<Map<number, EventoLote[]>> {
    const [ventas, entregas, devoluciones] = await Promise.all([
      this.prisma.ventaItemLote.findMany({ where: { ventaItem: { venta: { anuladaEn: null } } }, include: { ventaItem: { include: { venta: true } } } }),
      this.prisma.cambioLote.findMany({ where: { devolucion: { anuladaEn: null } }, include: { devolucion: true } }),
      this.prisma.devolucionLote.findMany({ where: { devolucion: { anuladaEn: null } }, include: { devolucion: true } }),
    ]);
    const mapa = new Map<number, EventoLote[]>();
    const agregar = (loteId: number, fecha: Date, importe: unknown, signo: 1 | -1) => {
      const lista = mapa.get(loteId) ?? [];
      lista.push({ fecha, importeCentavos: signo * aCentavos(importe as number) });
      mapa.set(loteId, lista);
    };
    ventas.forEach((v) => agregar(v.loteId, v.ventaItem.venta.fecha, v.importe, 1));
    entregas.forEach((e) => agregar(e.loteId, e.devolucion.fecha, e.importe, 1));
    devoluciones.forEach((d) => agregar(d.loteId, d.devolucion.fecha, d.importe, -1));
    return mapa;
  }

  private dto(l: Awaited<ReturnType<LotesService["buscar"]>>[number]) {
    const datos = { mayorista: num(l.mayorista), cantidad: l.cantidad, gastosAsignados: num(l.gastosAsignados), recaudado: num(l.recaudado) };
    return {
      id: l.codigo, fecha: fechaCorta(l.compra.fecha), producto: l.variante.producto.nombre, talle: l.variante.talle.nombre, color: l.variante.color.nombre,
      proveedor: l.compra.proveedorNombre, cantidad: l.cantidad, mayorista: datos.mayorista, gastosPorUnidad: gastosPorUnidad(datos), costoReal: costoRealUnidad(datos),
      quedan: l.quedan, inversion: inversionLote(datos), recaudado: datos.recaudado, ganancia: gananciaLote(datos),
      recuperadoEn: l.recuperadoEn ? fechaLargaArgentina(l.recuperadoEn) : null,
      responsable: l.compra.responsable, // quién registró la compra del lote
    };
  }

  private buscar(codigo?: string) {
    return this.prisma.lote.findMany({ where: { compra: { anuladaEn: null }, ...(codigo ? { codigo } : {}) }, orderBy: [{ creadoEn: "desc" }, { id: "desc" }], include: incluir });
  }

  async listar(periodo?: string) {
    return periodo ? this.listarConPeriodo(periodo) : (await this.buscar()).map((l) => this.dto(l));
  }

  async listarConPeriodo(periodo: string, rango?: Rango) {
    const lotes = await this.buscar();
    const { desde, hasta } = rango ?? rangoDePeriodo(periodo);
    const eventos = await this.eventosPorLote();
    return lotes.map((l) => {
      const r = gananciaPeriodo(aCentavos(inversionLote({ mayorista: num(l.mayorista), cantidad: l.cantidad, gastosAsignados: num(l.gastosAsignados) })), eventos.get(l.id) ?? [], desde, hasta);
      return { ...this.dto(l), recaudadoPeriodo: dePesos(r.recaudadoCentavos), gananciaPeriodo: dePesos(r.gananciaCentavos) };
    });
  }

  /** Detalle de un lote: de qué ventas salió lo recaudado y qué se revirtió. */
  async detalle(codigo: string) {
    const [l] = await this.buscar(codigo);
    if (!l) throw new NotFoundException("El lote no existe.");
    const [ventas, entregas, devoluciones] = await Promise.all([
      this.prisma.ventaItemLote.findMany({ where: { loteId: l.id, ventaItem: { venta: { anuladaEn: null } } }, include: { ventaItem: { include: { venta: true } } }, orderBy: { id: "asc" } }),
      this.prisma.cambioLote.findMany({ where: { loteId: l.id, devolucion: { anuladaEn: null } }, include: { devolucion: { include: { ventaItem: true } } }, orderBy: { id: "asc" } }),
      this.prisma.devolucionLote.findMany({ where: { loteId: l.id, devolucion: { anuladaEn: null } }, include: { devolucion: true }, orderBy: { id: "asc" } }),
    ]);
    return {
      ...this.dto(l),
      ventas: [
        ...ventas.map((v) => ({ fecha: fechaHora(v.ventaItem.venta.fecha), codigoVenta: codigoVenta(v.ventaItem.ventaId), cantidad: v.cantidad, importe: num(v.importe), responsable: v.ventaItem.venta.responsable })),
        ...entregas.map((e) => ({ fecha: fechaHora(e.devolucion.fecha), codigoVenta: `Cambio de ${codigoVenta(e.devolucion.ventaItem.ventaId)}`, cantidad: e.cantidad, importe: num(e.importe), responsable: e.devolucion.responsable })),
      ],
      devoluciones: devoluciones.map((d) => ({ fecha: fechaHora(d.devolucion.fecha), cantidad: d.cantidad, importe: num(d.importe), responsable: d.devolucion.responsable })),
    };
  }
}
