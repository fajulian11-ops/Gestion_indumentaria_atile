import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService, Tx } from "../prisma/prisma.service";
import { ComunService } from "../comun/comun.service";
import { VentasService } from "../ventas/ventas.service";
import { Prisma } from "../generated/prisma/client";
import { EstadoEnvio } from "../generated/prisma/enums";
import { codigoVenta, fechaHora, fechaISO, fechaLargaArgentina, num, pesosTexto } from "../comun/formato";
import { aCentavos, dePesos } from "../dominio/dinero";

const incluir = {
  venta: {
    include: {
      items: { orderBy: { id: "asc" as const }, include: { variante: { include: { producto: true, talle: true, color: true } } } },
      pagos: { orderBy: { id: "asc" as const } },
    },
  },
} satisfies Prisma.EnvioInclude;

type EnvioCompleto = Prisma.EnvioGetPayload<{ include: typeof incluir }>;

const ESTADOS: Record<EstadoEnvio, string> = { PENDIENTE: "Pendiente", ENTREGADO: "Entregado", CANCELADO: "Cancelado" };

type Renglon = { varianteId: number; cantidad: number };

/** Datos de un envío que se cargan al registrarlo y al editarlo. */
export type DatosEnvio = {
  clienta: string;
  direccion: string;
  /** Día del envío, "aaaa-mm-dd". Puede ser pasado (uno que se olvidó cargar) o futuro: la venta cuenta ese día. */
  fecha: string;
  items: Renglon[];
  descuento: number;
  /** Lo que se le cobra a la clienta por llevarlo. Solo informativo: no es parte de la venta. */
  costoEnvio: number;
  responsable: string;
};

export type NuevoEnvio = DatosEnvio & {
  /** Lo que paga antes del envío (nada, una seña o todo). El resto se cobra al entregarlo. */
  pagado?: number;
  /** Medio de lo que paga antes del envío. Si no paga nada, el medio definitivo se elige al entregarlo. */
  medioPago: string;
};

/** "aaaa-mm-dd" → "dd/mm/aaaa" (para el historial). */
const textoFecha = (iso: string) => iso.split("-").reverse().join("/");

@Injectable()
export class EnviosService {
  constructor(private readonly prisma: PrismaService, private readonly comun: ComunService, private readonly ventas: VentasService) {}

  private dto(e: EnvioCompleto) {
    const v = e.venta;
    const subtotal = v.items.reduce((s, i) => s + aCentavos(i.precioUnitario) * i.cantidad, 0);
    const totalVenta = subtotal - aCentavos(v.descuento);
    const pagado = v.pagos.reduce((s, p) => s + aCentavos(p.monto), 0);
    const saldo = Math.max(0, totalVenta - pagado);
    const costo = aCentavos(e.costo);
    const pendiente = e.estado === EstadoEnvio.PENDIENTE;
    const medios = [...new Set(v.pagos.filter((p) => aCentavos(p.monto) > 0).map((p) => p.medioPago))];
    return {
      id: e.id,
      ventaId: v.id,
      codigo: codigoVenta(v.id),
      clienta: v.clienta,
      direccion: e.direccion,
      fecha: fechaLargaArgentina(v.fecha),
      fechaISO: fechaISO(v.fecha),
      estado: ESTADOS[e.estado],
      items: v.items.map((i) => ({
        id: i.id, varianteId: i.varianteId, producto: i.variante.producto.nombre, talle: i.variante.talle.nombre, color: i.variante.color.nombre,
        cantidad: i.cantidad, precio: num(i.precioUnitario),
      })),
      subtotal: dePesos(subtotal),
      descuento: num(v.descuento),
      totalVenta: dePesos(totalVenta),
      costoEnvio: dePesos(costo),
      totalAPagar: dePesos(totalVenta + costo),
      pagado: dePesos(pagado),
      saldo: dePesos(saldo),
      /** Lo que hay que cobrarle al entregar: el saldo de las prendas más el envío. */
      aCobrar: pendiente ? dePesos(saldo + costo) : 0,
      medioPago: v.medioPago,
      /** Medios con los que pagó (por ejemplo "Transferencia + Efectivo"). */
      medios: medios.join(" + "),
      pagos: v.pagos.map((p) => ({ id: p.id, fecha: fechaHora(p.fecha), monto: num(p.monto), medioPago: p.medioPago, concepto: p.concepto, responsable: p.responsable })),
      responsable: e.responsable,
      registradoEn: fechaHora(e.creadoEn),
      entregadoEn: e.entregadoEn ? fechaHora(e.entregadoEn) : null,
      entregadoPor: e.entregadoPor,
      canceladoEn: e.canceladoEn ? fechaHora(e.canceladoEn) : null,
      canceladoPor: e.canceladoPor,
      motivoCancelacion: e.motivoCancelacion,
    };
  }

  /** Todos los envíos (también los cancelados, que se ven en gris), del día más próximo al más lejano. */
  async listar() {
    const envios = await this.prisma.envio.findMany({ include: incluir, orderBy: [{ venta: { fecha: "asc" } }, { id: "asc" }] });
    return envios.map((e) => this.dto(e));
  }

  private async uno(id: number) {
    return this.dto(await this.prisma.envio.findUniqueOrThrow({ where: { id }, include: incluir }));
  }

  /** La clienta y la dirección son lo que hace falta para llevarlo. */
  private datosBasicos(d: { clienta: string; direccion: string }) {
    const clienta = (d.clienta ?? "").trim();
    const direccion = (d.direccion ?? "").trim();
    if (!clienta) throw new BadRequestException("Anotá el nombre de la clienta.");
    if (!direccion) throw new BadRequestException("Anotá la dirección del envío.");
    return { clienta, direccion };
  }

  private async pendiente(tx: Tx, id: number, accion: string) {
    const e = await tx.envio.findUnique({ where: { id }, include: { venta: { include: { items: true, pagos: true } } } });
    if (!e) throw new NotFoundException("El envío no existe.");
    if (e.estado === EstadoEnvio.CANCELADO) throw new BadRequestException(`Este envío está cancelado: no se puede ${accion}.`);
    if (e.estado === EstadoEnvio.ENTREGADO) throw new BadRequestException(`Este envío ya se entregó: no se puede ${accion}.`);
    return e;
  }

  /**
   * Registra el envío y su venta en una sola transacción. La venta lleva la fecha del envío (puede ser futura) y descuenta
   * las prendas del stock en el momento. Si la clienta paga algo antes (seña o todo), el pago queda con la fecha de hoy.
   */
  async crear(d: NuevoEnvio) {
    const { clienta, direccion } = this.datosBasicos(d);
    const id = await this.prisma.transaccion(async (tx) => {
      await this.comun.bloquear(tx);
      await this.comun.validarResponsable(tx, d.responsable);
      const ventaId = await this.ventas.crearEnTx(
        tx,
        { items: d.items, descuento: d.descuento, medioPago: d.medioPago, nota: "", clienta, turno: "", pagado: d.pagado ?? 0, retiroPendiente: false, responsable: d.responsable, fecha: d.fecha },
        { permitirFutura: true, fechaPagos: new Date(), extrasHistorial: [`envío para el ${textoFecha(d.fecha)} a ${direccion}`] },
      );
      return (await tx.envio.create({ data: { ventaId, direccion, costo: d.costoEnvio, responsable: d.responsable } })).id;
    });
    return this.uno(id);
  }

  /**
   * Edita un envío pendiente: clienta, dirección, fecha, prendas, descuento y costo del envío. Si cambia la fecha, la venta
   * pasa a contar en el nuevo día (también en la ganancia y los reportes). Los pagos que ya hizo no cambian.
   */
  async editar(id: number, d: DatosEnvio) {
    const { clienta, direccion } = this.datosBasicos(d);
    await this.prisma.transaccion(async (tx) => {
      await this.comun.bloquear(tx);
      await this.comun.validarResponsable(tx, d.responsable);
      const e = await this.pendiente(tx, id, "editar");
      const v = e.venta;
      await this.ventas.editarEnTx(
        tx,
        v.id,
        { items: d.items, descuento: d.descuento, medioPago: v.medioPago, nota: v.nota, clienta, turno: v.turno, retiroPendiente: false, responsable: d.responsable, fecha: d.fecha },
        { permitirFutura: true, moverPagosIniciales: false },
      );
      await tx.envio.update({ where: { id }, data: { direccion, costo: d.costoEnvio } });
    });
    return this.uno(id);
  }

  /**
   * Marca el envío como entregado. Al entregarlo se cobra todo lo que falta de la venta con el medio que se elija y la venta
   * queda paga. El costo del envío se cobra también, pero no se guarda como pago (no es parte de la venta).
   */
  async entregar(id: number, d: { medioPago?: string; responsable: string }) {
    await this.prisma.transaccion(async (tx) => {
      await this.comun.bloquear(tx);
      await this.comun.validarResponsable(tx, d.responsable);
      const e = await this.pendiente(tx, id, "marcar como entregado");
      const v = e.venta;
      const total = v.items.reduce((s, i) => s + aCentavos(i.precioUnitario) * i.cantidad, 0) - aCentavos(v.descuento);
      const saldo = total - v.pagos.reduce((s, p) => s + aCentavos(p.monto), 0);

      if (saldo > 0) {
        if (!d.medioPago) throw new BadRequestException("Elegí cómo pagó la clienta lo que faltaba.");
        await this.ventas.cobrarEnTx(tx, v.id, { monto: dePesos(saldo), medioPago: d.medioPago, responsable: d.responsable });
        // Si no había pagado nada antes, el medio de la venta es el de la entrega.
        if (v.pagos.length === 0) await tx.venta.update({ where: { id: v.id }, data: { medioPago: d.medioPago } });
      }
      await tx.envio.update({ where: { id }, data: { estado: EstadoEnvio.ENTREGADO, entregadoEn: new Date(), entregadoPor: d.responsable } });
      const costo = aCentavos(e.costo);
      const extra = costo > 0 ? ` · envío ${pesosTexto(dePesos(costo))} (aparte de la venta)` : "";
      await this.comun.registrar(tx, "Envío", `Envío entregado: ${codigoVenta(v.id)} · ${v.clienta}${extra}`, null, d.responsable);
    });
    return this.uno(id);
  }

  /** Cancela un envío pendiente: anula su venta (las prendas vuelven al stock y lo cobrado se revierte) y guarda el motivo y quién lo canceló. */
  async cancelar(id: number, d: { motivo: string; responsable: string }) {
    const motivo = (d.motivo ?? "").trim();
    if (!motivo) throw new BadRequestException("Anotá el motivo de la cancelación.");
    await this.prisma.transaccion(async (tx) => {
      await this.comun.bloquear(tx);
      await this.comun.validarResponsable(tx, d.responsable);
      const e = await this.pendiente(tx, id, "cancelar");
      await this.ventas.anularEnTx(tx, e.ventaId, d.responsable, {
        tipo: "Envío",
        detalle: `Se canceló el envío de ${codigoVenta(e.ventaId)} · ${e.venta.clienta} · motivo: ${motivo}`,
      });
      await tx.envio.update({ where: { id }, data: { estado: EstadoEnvio.CANCELADO, canceladoEn: new Date(), canceladoPor: d.responsable, motivoCancelacion: motivo } });
    });
    return this.uno(id);
  }
}
