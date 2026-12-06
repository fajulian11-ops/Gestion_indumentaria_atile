import { BadRequestException, Injectable } from "@nestjs/common";
import { PrismaService, Tx } from "../prisma/prisma.service";
import { TipoMovimiento } from "../generated/prisma/enums";
import { aCentavos } from "../dominio/dinero";
import { gananciaLote } from "../dominio/lotes";
import { num } from "./formato";

const CLAVE_BLOQUEO = 7001;

@Injectable()
export class ComunService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Las operaciones que tocan stock, lotes o recaudación se ejecutan de a una (bloqueo de la transacción).
   * Para dos personas alcanza y evita que dos ventas simultáneas descuenten la misma unidad.
   */
  async bloquear(tx: Tx) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${CLAVE_BLOQUEO})`;
  }

  /** El responsable tiene que ser una de las dos personas cargadas en Configuración. */
  async validarResponsable(tx: Tx | PrismaService, nombre: string) {
    const r = await tx.responsable.findUnique({ where: { nombre } });
    if (!r) throw new BadRequestException("Tu usuario no está vinculado a ninguna de las personas del sistema. Volvé a iniciar sesión.");
  }

  async config(tx: Tx | PrismaService) {
    return tx.configuracion.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
  }

  /**
   * Deja un renglón en el historial. `fecha`: cuándo ocurrió el hecho (por ejemplo, una venta cargada con fecha vieja);
   * si no se indica, es el momento actual.
   */
  registrar(tx: Tx, tipo: string, detalle: string, importe: number | null, responsable: string, fecha?: Date) {
    return tx.registro.create({ data: { tipo, detalle, importe, responsable, ...(fecha ? { creadoEn: fecha } : {}) } });
  }

  movimiento(tx: Tx, d: { varianteId: number; loteId?: number; tipo: TipoMovimiento; cantidad: number; stockResultante: number; responsable: string; motivo?: string; descripcion?: string }) {
    return tx.movimientoStock.create({ data: d });
  }

  /** Mueve el stock de la variante y devuelve el valor resultante. */
  async moverStock(tx: Tx, varianteId: number, delta: number) {
    const v = await tx.variante.update({ where: { id: varianteId }, data: { stock: { increment: delta } } });
    if (v.stock < 0) throw new BadRequestException("No hay stock suficiente.");
    return v.stock;
  }

  /**
   * Mantiene `recuperadoEn`: se completa cuando lo recaudado alcanza la inversión y se borra si
   * una devolución o anulación hace que vuelva a quedar por debajo.
   * `fecha`: cuándo se recuperó (la fecha de la venta que lo logró; si se carga una venta vieja, no es hoy).
   */
  async actualizarRecuperacion(tx: Tx, loteId: number, fecha = new Date()) {
    const l = await tx.lote.findUniqueOrThrow({ where: { id: loteId } });
    const datos = { mayorista: num(l.mayorista), cantidad: l.cantidad, gastosAsignados: num(l.gastosAsignados), recaudado: num(l.recaudado) };
    const recuperado = gananciaLote(datos) > 0 || Math.round(datos.recaudado * 100) >= Math.round((datos.mayorista * datos.cantidad + datos.gastosAsignados) * 100);
    if (recuperado && !l.recuperadoEn) await tx.lote.update({ where: { id: l.id }, data: { recuperadoEn: fecha } });
    if (!recuperado && l.recuperadoEn) await tx.lote.update({ where: { id: l.id }, data: { recuperadoEn: null } });
  }

  /** Lo que falta cobrar de una venta, en centavos (0 si está cobrada por completo). */
  async saldoVenta(tx: Tx | PrismaService, ventaId: number) {
    const v = await tx.venta.findUnique({ where: { id: ventaId }, include: { items: true, pagos: true } });
    if (!v) return 0;
    const total = v.items.reduce((s, i) => s + aCentavos(i.precioUnitario) * i.cantidad, 0) - aCentavos(v.descuento);
    const pagado = v.pagos.reduce((s, p) => s + aCentavos(p.monto), 0);
    return Math.max(0, total - pagado);
  }

  /** Lotes de una variante con stock, del más antiguo al más nuevo. */
  lotesDisponibles(tx: Tx, varianteId: number) {
    return tx.lote.findMany({ where: { varianteId, quedan: { gt: 0 }, compra: { anuladaEn: null } }, orderBy: [{ creadoEn: "asc" }, { id: "asc" }] });
  }
}
