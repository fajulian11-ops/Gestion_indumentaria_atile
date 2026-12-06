import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService, Tx } from "../prisma/prisma.service";
import { ComunService } from "../comun/comun.service";
import { Prisma } from "../generated/prisma/client";
import { TipoMovimiento } from "../generated/prisma/enums";
import { codigoVenta, fechaDeVenta, fechaHora, fechaISO, fechaLargaArgentina, num, pesosTexto } from "../comun/formato";
import { aCentavos, dePesos, repartir } from "../dominio/dinero";
import { tomarDeLotes } from "../dominio/lotes";
import { CONCEPTO_PAGO, TURNOS, conceptoPrimerPago, mismasPrendas } from "../dominio/ventas";

export const MEDIOS_PAGO = ["Efectivo", "Transferencia", "Tarjeta", "QR"];

const incluir = {
  items: {
    orderBy: { id: "asc" as const },
    include: { variante: { include: { producto: true, talle: true, color: true } }, devoluciones: { where: { anuladaEn: null }, select: { cantidad: true } } },
  },
  pagos: { orderBy: { id: "asc" as const } },
  envio: { select: { id: true } },
} satisfies Prisma.VentaInclude;

type VentaCompleta = Prisma.VentaGetPayload<{ include: typeof incluir }>;
type Renglon = { varianteId: number; cantidad: number };

export type DatosVenta = {
  items: Renglon[];
  descuento: number;
  medioPago: string;
  nota?: string;
  clienta?: string;
  turno?: string;
  /** Lo que abona ahora. Si no se informa, se cobra el total. Menos que el total es una seña. */
  pagado?: number;
  retiroPendiente?: boolean;
  responsable: string;
  /** Día de la venta ("aaaa-mm-dd"). Si se omite o es hoy, queda el momento actual. */
  fecha?: string;
};

/** Ajustes para las ventas que nacen de otra operación (por ejemplo, un envío a domicilio). */
export type OpcionesVenta = {
  /** La venta puede quedar para un día que todavía no llegó (un envío coordinado para más adelante). */
  permitirFutura?: boolean;
  /** Fecha del primer pago (la seña). Por defecto es la de la venta. */
  fechaPagos?: Date;
  /** Reemplaza el "con fecha …" del historial por estos datos. */
  extrasHistorial?: string[];
};

@Injectable()
export class VentasService {
  constructor(private readonly prisma: PrismaService, private readonly comun: ComunService) {}

  private dto(v: VentaCompleta) {
    const subtotal = v.items.reduce((s, i) => s + aCentavos(i.precioUnitario) * i.cantidad, 0);
    const total = subtotal - aCentavos(v.descuento);
    const pagado = v.pagos.reduce((s, p) => s + aCentavos(p.monto), 0);
    return {
      id: v.id, codigo: codigoVenta(v.id), fecha: fechaHora(v.fecha), fechaISO: fechaISO(v.fecha), subtotal: dePesos(subtotal), descuento: num(v.descuento), total: dePesos(total),
      medioPago: v.medioPago, nota: v.nota, clienta: v.clienta, turno: v.turno, responsable: v.responsable,
      pagado: dePesos(pagado), saldo: dePesos(total - pagado),
      retiroPendiente: v.retiroPendiente, entregadaEn: v.entregadaEn ? fechaHora(v.entregadaEn) : null,
      envioId: v.envio?.id ?? null,
      pagos: v.pagos.map((p) => ({ id: p.id, fecha: fechaHora(p.fecha), monto: num(p.monto), medioPago: p.medioPago, concepto: p.concepto, responsable: p.responsable })),
      items: v.items.map((i) => ({
        id: i.id, varianteId: i.varianteId, producto: i.variante.producto.nombre, talle: i.variante.talle.nombre, color: i.variante.color.nombre, cantidad: i.cantidad,
        precio: num(i.precioUnitario), devolubles: i.cantidad - i.devoluciones.reduce((s, d) => s + d.cantidad, 0),
      })),
    };
  }

  async listar() {
    const ventas = await this.prisma.venta.findMany({ where: { anuladaEn: null }, orderBy: { id: "desc" }, include: incluir });
    return ventas.map((v) => this.dto(v));
  }

  async uno(id: number) {
    return this.dto(await this.prisma.venta.findUniqueOrThrow({ where: { id }, include: incluir }));
  }

  private validarMedioYTurno(medioPago: string, turno: string) {
    if (!MEDIOS_PAGO.includes(medioPago)) throw new BadRequestException("Elegí un medio de pago de la lista.");
    if (turno && !TURNOS.includes(turno)) throw new BadRequestException("Elegí el turno: mañana o tarde.");
  }

  /** Una bolsa reservada o un saldo pendiente se buscan por el nombre de la clienta: sin nombre no hay cómo encontrarlos. */
  private exigirClienta(clienta: string, saldoCentavos: number, retiro: boolean) {
    if (clienta) return;
    if (retiro) throw new BadRequestException("Anotá el nombre de la clienta para reservar su bolsa.");
    if (saldoCentavos > 0) throw new BadRequestException("Anotá el nombre de la clienta: la venta queda con saldo pendiente.");
  }

  /**
   * Descuenta las prendas del stock tomando cada unidad del lote más antiguo con stock (puede salir de más de un lote),
   * y suma a cada lote lo realmente cobrado por esas unidades —con el descuento repartido—.
   * `preciosPrevios`: al editar una venta, las prendas que ya estaban conservan el precio al que se vendieron
   * (aunque el producto haya cambiado de precio o se haya desactivado).
   * `fecha`: la fecha de la venta; sirve para anotar cuándo un lote recuperó su inversión.
   */
  private async aplicarItems(tx: Tx, ventaId: number, items: Renglon[], descuento: number, responsable: string, preciosPrevios = new Map<number, number>(), fecha = new Date()) {
    const ids = [...new Set(items.map((i) => i.varianteId))];
    const variantes = await tx.variante.findMany({ where: { id: { in: ids } }, include: { producto: true, talle: true, color: true } });
    const porId = new Map(variantes.map((v) => [v.id, v]));
    const nombreDe = (v: (typeof variantes)[number]) => `${v.producto.nombre} ${v.talle.nombre} ${v.color.nombre}`;
    const precioDe = (v: (typeof variantes)[number]) => preciosPrevios.get(v.id) ?? aCentavos(num(v.producto.precioVenta));

    const pedido = new Map<number, number>();
    for (const i of items) {
      const v = porId.get(i.varianteId);
      if (!v) throw new NotFoundException("Una de las prendas no existe.");
      if (!preciosPrevios.has(v.id)) {
        if (!v.producto.activo) throw new BadRequestException(`«${nombreDe(v)}» está desactivado.`);
        if (num(v.producto.precioVenta) <= 0) throw new BadRequestException(`«${v.producto.nombre}» no tiene precio de venta. Definilo en Costos y precios.`);
      }
      pedido.set(v.id, (pedido.get(v.id) ?? 0) + i.cantidad);
    }
    for (const [vid, cant] of pedido) {
      const v = porId.get(vid)!;
      if (cant > v.stock) throw new BadRequestException(`No hay stock suficiente de ${nombreDe(v)} (quedan ${v.stock}).`);
    }

    const subtotales = items.map((i) => precioDe(porId.get(i.varianteId)!) * i.cantidad);
    const subtotal = subtotales.reduce((s, x) => s + x, 0);
    const descuentoCentavos = aCentavos(descuento);
    if (descuentoCentavos > subtotal) throw new BadRequestException("El descuento no puede superar el subtotal.");
    const descuentos = repartir(descuentoCentavos, subtotales);

    const lotesPorVariante = new Map<number, { id: number; quedan: number }[]>();
    for (const vid of ids) lotesPorVariante.set(vid, (await this.comun.lotesDisponibles(tx, vid)).map((l) => ({ id: l.id, quedan: l.quedan })));

    for (const [n, i] of items.entries()) {
      const v = porId.get(i.varianteId)!;
      const item = await tx.ventaItem.create({ data: { ventaId, varianteId: v.id, cantidad: i.cantidad, precioUnitario: dePesos(precioDe(v)) } });
      const cache = lotesPorVariante.get(v.id)!;
      const asignaciones = tomarDeLotes(cache, i.cantidad);
      if (!asignaciones) throw new BadRequestException(`Los lotes de ${nombreDe(v)} no alcanzan para esta venta.`);
      for (const a of asignaciones) cache.find((l) => l.id === a.loteId)!.quedan -= a.cantidad;

      const importes = repartir(subtotales[n] - descuentos[n], asignaciones.map((a) => a.cantidad));
      for (const [k, a] of asignaciones.entries()) {
        await tx.ventaItemLote.create({ data: { ventaItemId: item.id, loteId: a.loteId, cantidad: a.cantidad, importe: dePesos(importes[k]) } });
        await tx.lote.update({ where: { id: a.loteId }, data: { quedan: { decrement: a.cantidad }, recaudado: { increment: dePesos(importes[k]) } } });
        await this.comun.actualizarRecuperacion(tx, a.loteId, fecha);
        const stock = await this.comun.moverStock(tx, v.id, -a.cantidad);
        await this.comun.movimiento(tx, { varianteId: v.id, loteId: a.loteId, tipo: TipoMovimiento.VENTA, cantidad: -a.cantidad, stockResultante: stock, responsable });
      }
    }

    const detalle = items.map((i) => `${nombreDe(porId.get(i.varianteId)!)} x${i.cantidad}`).join(", ");
    return { subtotal, detalle };
  }

  /** Devuelve al stock y a sus lotes las unidades de una venta y revierte lo recaudado; después borra sus renglones. */
  private async revertirItems(tx: Tx, ventaId: number, items: { varianteId: number; lotes: { loteId: number; cantidad: number; importe: unknown }[] }[], responsable: string) {
    for (const i of items) {
      for (const a of i.lotes) {
        await tx.lote.update({ where: { id: a.loteId }, data: { quedan: { increment: a.cantidad }, recaudado: { decrement: num(a.importe) } } });
        await this.comun.actualizarRecuperacion(tx, a.loteId);
        const stock = await this.comun.moverStock(tx, i.varianteId, a.cantidad);
        await this.comun.movimiento(tx, { varianteId: i.varianteId, loteId: a.loteId, tipo: TipoMovimiento.ANULACION, cantidad: a.cantidad, stockResultante: stock, responsable, motivo: "Venta editada" });
      }
    }
    await tx.ventaItem.deleteMany({ where: { ventaId } });
  }

  /**
   * Una venta es una sola transacción: valida el stock, toma cada unidad del lote más antiguo con stock
   * (puede salir de más de un lote), suma lo realmente cobrado —con el descuento repartido— a la recaudación
   * de cada lote, descuenta el stock y deja movimientos e historial.
   * Si `pagado` es menor al total queda una seña y un saldo pendiente; `retiroPendiente` marca que la bolsa quedó reservada en el local.
   * `fecha` permite cargar una venta de otro día (una que se olvidó, o una vieja): la ganancia, los reportes y el dashboard la cuentan en esa fecha.
   */
  async registrar(d: DatosVenta) {
    const id = await this.prisma.transaccion(async (tx) => {
      await this.comun.bloquear(tx);
      await this.comun.validarResponsable(tx, d.responsable);
      return this.crearEnTx(tx, d);
    });
    return this.uno(id);
  }

  /** Lo que hace `registrar`, dentro de una transacción ya abierta (con el bloqueo tomado y el responsable validado). Devuelve el id de la venta. */
  async crearEnTx(tx: Tx, d: DatosVenta, op: OpcionesVenta = {}) {
    const turno = d.turno ?? "";
    const clienta = (d.clienta ?? "").trim();
    const retiro = !!d.retiroPendiente;
    this.validarMedioYTurno(d.medioPago, turno);
    const ahora = new Date();
    const fecha = fechaDeVenta(d.fecha, ahora, op.permitirFutura);
    const conOtraFecha = fecha !== ahora;

    const venta = await tx.venta.create({ data: { fecha, medioPago: d.medioPago, descuento: d.descuento, nota: d.nota ?? "", clienta, turno, retiroPendiente: retiro, responsable: d.responsable } });
    const { subtotal, detalle } = await this.aplicarItems(tx, venta.id, d.items, d.descuento, d.responsable, undefined, fecha);

    const total = subtotal - aCentavos(d.descuento);
    const pagado = d.pagado === undefined ? total : aCentavos(d.pagado);
    if (pagado < 0 || pagado > total) throw new BadRequestException("El monto abonado no puede ser negativo ni mayor al total de la venta.");
    this.exigirClienta(clienta, total - pagado, retiro);
    if (pagado > 0) {
      await tx.ventaPago.create({ data: { ventaId: venta.id, fecha: op.fechaPagos ?? fecha, monto: dePesos(pagado), medioPago: d.medioPago, concepto: conceptoPrimerPago(pagado, total), responsable: d.responsable } });
    }

    const extras = [
      ...(op.extrasHistorial ?? [conOtraFecha ? `con fecha ${fechaLargaArgentina(fecha)}` : ""]),
      clienta,
      pagado < total ? `seña ${pesosTexto(dePesos(pagado))} · saldo ${pesosTexto(dePesos(total - pagado))}` : "",
      retiro ? "para retirar" : "",
    ].filter(Boolean);
    // En el historial queda cuándo pasó: una venta para un día futuro (un envío) se anota ahora, al registrarla.
    await this.comun.registrar(tx, "Venta", [detalle, ...extras].join(" · "), dePesos(total), d.responsable, fecha > ahora ? undefined : fecha);
    return venta.id;
  }

  /**
   * Edita una venta ya confirmada sin eliminarla ni volver a cargarla.
   * Si cambian las prendas, las cantidades o el descuento, se devuelven las unidades a sus lotes y se vuelven a tomar
   * (todo en una transacción, así el stock y los lotes quedan siempre coherentes). Si se envía otra `fecha`, la venta pasa a contar en ese día.
   * Si la venta tiene o tuvo devoluciones o cambios, solo se pueden editar los datos que no tocan las prendas.
   */
  async editar(id: number, d: DatosVenta) {
    await this.prisma.transaccion(async (tx) => {
      await this.comun.bloquear(tx);
      await this.comun.validarResponsable(tx, d.responsable);
      // La venta de un envío puede tener fecha futura (el día del envío) y no se reserva para retiro.
      const envio = await tx.envio.findUnique({ where: { ventaId: id } });
      if (envio && d.retiroPendiente) throw new BadRequestException("Esta venta es un envío a domicilio: no se puede reservar para retiro.");
      await this.editarEnTx(tx, id, d, envio ? { permitirFutura: true, moverPagosIniciales: false } : {});
    });
    return this.uno(id);
  }

  /**
   * Lo que hace `editar`, dentro de una transacción ya abierta.
   * `moverPagosIniciales`: si cambia la fecha, el primer pago (pago o seña) pasa a la nueva fecha. En los envíos no:
   * la seña se cobró el día que se cobró, aunque el envío se pase para otro día.
   */
  async editarEnTx(tx: Tx, id: number, d: DatosVenta, op: { permitirFutura?: boolean; moverPagosIniciales?: boolean } = {}) {
    const turno = d.turno ?? "";
    const clienta = (d.clienta ?? "").trim();
    const retiro = !!d.retiroPendiente;
    this.validarMedioYTurno(d.medioPago, turno);
    const v = await tx.venta.findUnique({ where: { id }, include: { items: { include: { lotes: true } }, pagos: true } });
    if (!v || v.anuladaEn) throw new NotFoundException("La venta no existe.");

    // Si el día es el mismo que ya tenía, se conserva su hora; si cambia, se valida y se usa la nueva fecha.
    const fecha = d.fecha === undefined || d.fecha === fechaISO(v.fecha) ? v.fecha : fechaDeVenta(d.fecha, new Date(), op.permitirFutura);
    const cambiaFecha = fecha.getTime() !== v.fecha.getTime();

    const subtotalAntes = v.items.reduce((s, i) => s + aCentavos(i.precioUnitario) * i.cantidad, 0);
    const totalAntes = subtotalAntes - aCentavos(v.descuento);
    let subtotal = subtotalAntes;

    const cambianPrendas = !mismasPrendas(v.items, d.items);
    const cambiaDescuento = aCentavos(d.descuento) !== aCentavos(v.descuento);
    if (cambianPrendas || cambiaDescuento) {
      const conDevoluciones = await tx.devolucion.count({ where: { ventaItem: { ventaId: id } } });
      if (conDevoluciones > 0) {
        throw new BadRequestException("Esta venta tiene (o tuvo) devoluciones o cambios: no se pueden modificar sus prendas ni el descuento. Sí podés editar la clienta, el turno, la nota y los pagos.");
      }
      const preciosPrevios = new Map(v.items.map((i) => [i.varianteId, aCentavos(i.precioUnitario)] as const));
      await this.revertirItems(tx, id, v.items, d.responsable);
      subtotal = (await this.aplicarItems(tx, id, d.items, d.descuento, d.responsable, preciosPrevios, fecha)).subtotal;
    }

    const total = subtotal - aCentavos(d.descuento);
    const pagadoAntes = v.pagos.reduce((s, p) => s + aCentavos(p.monto), 0);
    const pagadoAhora = d.pagado === undefined ? pagadoAntes : aCentavos(d.pagado);
    if (pagadoAhora < 0) throw new BadRequestException("El monto abonado no puede ser negativo.");
    if (pagadoAhora > total) {
      throw new BadRequestException(`Lo cobrado (${pesosTexto(dePesos(pagadoAhora))}) supera el total de la venta (${pesosTexto(dePesos(total))}). Corregí el monto abonado.`);
    }
    this.exigirClienta(clienta, total - pagadoAhora, retiro);
    if (pagadoAhora !== pagadoAntes) {
      await tx.ventaPago.create({ data: { ventaId: id, monto: dePesos(pagadoAhora - pagadoAntes), medioPago: d.medioPago, concepto: CONCEPTO_PAGO.ajuste, responsable: d.responsable } });
    }

    const datosRetiro = retiro === v.retiroPendiente ? {} : retiro ? { retiroPendiente: true, entregadaEn: null } : { retiroPendiente: false, entregadaEn: new Date() };
    await tx.venta.update({ where: { id }, data: { descuento: d.descuento, medioPago: d.medioPago, nota: d.nota ?? "", clienta, turno, ...(cambiaFecha ? { fecha } : {}), ...datosRetiro } });
    // El cobro original (pago o seña) acompaña a la venta; los cobros posteriores conservan su propia fecha.
    if (cambiaFecha && op.moverPagosIniciales !== false) await tx.ventaPago.updateMany({ where: { ventaId: id, concepto: { in: [CONCEPTO_PAGO.total, CONCEPTO_PAGO.sena] } }, data: { fecha } });

    const diferencia = total - totalAntes;
    const detalleFecha = cambiaFecha ? ` · ahora con fecha ${fechaLargaArgentina(fecha)}` : "";
    await this.comun.registrar(tx, "Venta", `Se editó la venta ${codigoVenta(id)}${clienta ? ` · ${clienta}` : ""}${detalleFecha}`, diferencia === 0 ? null : dePesos(diferencia), d.responsable);
  }

  /** Registra un pago posterior (el saldo de una seña, o una parte). No puede superar lo que falta cobrar. */
  async cobrar(id: number, d: { monto: number; medioPago: string; responsable: string }) {
    await this.prisma.transaccion(async (tx) => {
      await this.comun.bloquear(tx);
      await this.comun.validarResponsable(tx, d.responsable);
      await this.cobrarEnTx(tx, id, d);
    });
    return this.uno(id);
  }

  /** Lo que hace `cobrar`, dentro de una transacción ya abierta. */
  async cobrarEnTx(tx: Tx, id: number, d: { monto: number; medioPago: string; responsable: string }) {
    if (!MEDIOS_PAGO.includes(d.medioPago)) throw new BadRequestException("Elegí un medio de pago de la lista.");
    const v = await tx.venta.findUnique({ where: { id }, include: { items: true, pagos: true } });
    if (!v || v.anuladaEn) throw new NotFoundException("La venta no existe.");

    const total = v.items.reduce((s, i) => s + aCentavos(i.precioUnitario) * i.cantidad, 0) - aCentavos(v.descuento);
    const saldo = total - v.pagos.reduce((s, p) => s + aCentavos(p.monto), 0);
    if (saldo <= 0) throw new BadRequestException("Esta venta ya está cobrada por completo.");
    const monto = aCentavos(d.monto);
    if (!(monto > 0)) throw new BadRequestException("Ingresá un monto mayor a cero.");
    if (monto > saldo) throw new BadRequestException(`El monto no puede superar el saldo pendiente (${pesosTexto(dePesos(saldo))}).`);

    const completa = monto === saldo;
    await tx.ventaPago.create({ data: { ventaId: id, monto: dePesos(monto), medioPago: d.medioPago, concepto: completa ? CONCEPTO_PAGO.saldo : CONCEPTO_PAGO.parcial, responsable: d.responsable } });
    await this.comun.registrar(tx, "Venta", `Cobro de ${completa ? "saldo" : "pago parcial"} de ${codigoVenta(id)}${v.clienta ? ` · ${v.clienta}` : ""} · ${d.medioPago}`, dePesos(monto), d.responsable);
  }

  /** Marca o desmarca "reservada para retiro". Desmarcar significa que la clienta ya se llevó su bolsa. */
  async marcarRetiro(id: number, d: { pendiente: boolean; responsable: string }) {
    await this.prisma.transaccion(async (tx) => {
      await this.comun.bloquear(tx);
      await this.comun.validarResponsable(tx, d.responsable);
      const v = await tx.venta.findUnique({ where: { id } });
      if (!v || v.anuladaEn) throw new NotFoundException("La venta no existe.");
      if (v.retiroPendiente === d.pendiente) return;

      if (d.pendiente) {
        if (await tx.envio.findUnique({ where: { ventaId: id } })) throw new BadRequestException("Esta venta es un envío a domicilio: no se puede reservar para retiro.");
        if (!v.clienta) throw new BadRequestException("Anotá el nombre de la clienta (editando la venta) para reservar su bolsa.");
        await tx.venta.update({ where: { id }, data: { retiroPendiente: true, entregadaEn: null } });
        await this.comun.registrar(tx, "Venta", `${codigoVenta(id)} quedó reservada para retiro · ${v.clienta}`, null, d.responsable);
      } else {
        await tx.venta.update({ where: { id }, data: { retiroPendiente: false, entregadaEn: new Date() } });
        await this.comun.registrar(tx, "Venta", `Retiro entregado: ${codigoVenta(id)}${v.clienta ? ` · ${v.clienta}` : ""}`, null, d.responsable);
      }
    });
    return this.uno(id);
  }

  /** Anular una venta devuelve las unidades al lote del que salieron y revierte lo recaudado. */
  async anular(id: number, responsable: string) {
    await this.prisma.transaccion(async (tx) => {
      await this.comun.bloquear(tx);
      await this.comun.validarResponsable(tx, responsable);
      // La venta de un envío se anula cancelando el envío, que pide el motivo y lo deja guardado.
      if (await tx.envio.findUnique({ where: { ventaId: id } })) {
        throw new BadRequestException("Esta venta es un envío a domicilio. Para anularla, cancelá el envío desde Retiros y envíos (así queda anotado el motivo).");
      }
      await this.anularEnTx(tx, id, responsable);
    });
  }

  /**
   * Lo que hace `anular`, dentro de una transacción ya abierta. `registro` reemplaza el renglón del historial
   * (por ejemplo, "Se canceló el envío…" en lugar de "Se eliminó la venta…").
   */
  async anularEnTx(tx: Tx, id: number, responsable: string, registro?: { tipo: string; detalle: string }) {
    const v = await tx.venta.findUnique({ where: { id }, include: { items: { include: { lotes: true, devoluciones: { where: { anuladaEn: null } } } } } });
    if (!v || v.anuladaEn) throw new NotFoundException("La venta no existe.");
    if (v.items.some((i) => i.devoluciones.length > 0)) throw new BadRequestException("Esta venta tiene devoluciones o cambios. Eliminalos primero.");
    let total = 0;
    for (const i of v.items) {
      total += aCentavos(i.precioUnitario) * i.cantidad;
      for (const a of i.lotes) {
        await tx.lote.update({ where: { id: a.loteId }, data: { quedan: { increment: a.cantidad }, recaudado: { decrement: num(a.importe) } } });
        await this.comun.actualizarRecuperacion(tx, a.loteId);
        const stock = await this.comun.moverStock(tx, i.varianteId, a.cantidad);
        await this.comun.movimiento(tx, { varianteId: i.varianteId, loteId: a.loteId, tipo: TipoMovimiento.ANULACION, cantidad: a.cantidad, stockResultante: stock, responsable });
      }
    }
    await tx.venta.update({ where: { id }, data: { anuladaEn: new Date(), retiroPendiente: false } });
    const r = registro ?? { tipo: "Venta", detalle: `Se eliminó la venta ${codigoVenta(id)}` };
    await this.comun.registrar(tx, r.tipo, r.detalle, -dePesos(total - aCentavos(v.descuento)), responsable);
  }
}
