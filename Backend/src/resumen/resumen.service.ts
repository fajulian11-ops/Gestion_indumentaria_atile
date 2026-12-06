import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { LotesService } from "../lotes/lotes.service";
import { ProductosService } from "../productos/productos.service";
import { fechaHora, num, pesosTexto } from "../comun/formato";
import { aCentavos, dePesos } from "../dominio/dinero";
import { inicioDeDia, inicioDeMes, partesArgentina, rangoDePeriodo, type Rango } from "../dominio/periodo";

const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MESES_CORTOS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

type VentaCalc = { fecha: Date; total: number; medioPago: string; pagos: { medioPago: string; monto: number }[]; items: { producto: string; cantidad: number }[] };

@Injectable()
export class ResumenService {
  constructor(private readonly prisma: PrismaService, private readonly lotes: LotesService, private readonly productos: ProductosService) {}

  private async ventasDesde(desde: Date, hasta: Date): Promise<VentaCalc[]> {
    const ventas = await this.prisma.venta.findMany({ where: { anuladaEn: null, fecha: { gte: desde, lt: hasta } }, include: { pagos: true, items: { include: { variante: { include: { producto: true } } } } } });
    return ventas.map((v) => ({
      fecha: v.fecha, medioPago: v.medioPago, pagos: v.pagos.map((p) => ({ medioPago: p.medioPago, monto: aCentavos(p.monto) })),
      total: v.items.reduce((s, i) => s + aCentavos(i.precioUnitario) * i.cantidad, 0) - aCentavos(v.descuento),
      items: v.items.map((i) => ({ producto: i.variante.producto.nombre, cantidad: i.cantidad })),
    }));
  }

  private suma = (v: VentaCalc[]) => dePesos(v.reduce((s, x) => s + x.total, 0));

  /** Fecha sin hora (columna @db.Date) para comparar con las fechas de las compras. */
  private soloFecha(d: Date) {
    const p = partesArgentina(d);
    return new Date(Date.UTC(p.anio, p.mes - 1, p.dia));
  }

  async dashboard() {
    const { anio, mes, dia } = partesArgentina(new Date());
    const hoy = inicioDeDia(anio, mes, dia);
    const manana = inicioDeDia(anio, mes, dia + 1);
    const mesDesde = inicioDeMes(anio, mes);
    const mesHasta = inicioDeMes(anio, mes + 1);
    const semanaDesde = inicioDeDia(anio, mes, dia - 6);
    const ventas = await this.ventasDesde(new Date(Math.min(semanaDesde.getTime(), mesDesde.getTime())), mesHasta > manana ? mesHasta : manana);

    const deHoy = ventas.filter((v) => v.fecha >= hoy && v.fecha < manana);
    const delMes = ventas.filter((v) => v.fecha >= mesDesde && v.fecha < mesHasta);
    const ventasSemana = Array.from({ length: 7 }, (_, k) => {
      const d = inicioDeDia(anio, mes, dia - 6 + k);
      const sig = inicioDeDia(anio, mes, dia - 5 + k);
      return { dia: DIAS[new Date(Date.UTC(anio, mes - 1, dia - 6 + k)).getUTCDay()], monto: this.suma(ventas.filter((v) => v.fecha >= d && v.fecha < sig)), hoy: k === 6 };
    });

    const productos = (await this.productos.listar()).filter((p) => p.activo);
    const variantes = productos.flatMap((p) => p.variantes.map((v) => ({ ...v, nombre: p.nombre })));
    const ganancia = (await this.lotes.listarConPeriodo("Este mes")).reduce((s, l) => s + aCentavos(l.gananciaPeriodo), 0);
    const ultimos = await this.prisma.registro.findMany({ orderBy: [{ creadoEn: "desc" }, { id: "desc" }], take: 5 });

    return {
      indicadores: [
        { etiqueta: "Productos en stock", valor: variantes.reduce((s, v) => s + v.stock, 0), formato: "unidades", detalle: `${variantes.length} variantes activas` },
        { etiqueta: "Ventas de hoy", valor: this.suma(deHoy), formato: "pesos", detalle: `${deHoy.length} ${deHoy.length === 1 ? "operación" : "operaciones"}` },
        { etiqueta: "Ventas del mes", valor: this.suma(delMes), formato: "pesos", detalle: MESES[mes - 1] },
        { etiqueta: "Ganancia real estimada", valor: dePesos(ganancia), formato: "pesos", detalle: "después de recuperar cada lote", destacado: true },
      ],
      ventasSemana,
      alertasStock: variantes.filter((v) => v.estado !== "normal").sort((a, b) => a.stock - b.stock).slice(0, 4).map((v) => ({ prenda: `${v.nombre} · ${v.talle} · ${v.color}`, unidades: v.stock })),
      ultimosMovimientos: ultimos.map((r) => ({ id: r.id, fecha: fechaHora(r.creadoEn), tipo: r.tipo, detalle: r.detalle, responsable: r.responsable, importe: r.importe === null ? null : num(r.importe) })),
    };
  }

  async reportes(periodo: string, rango?: Rango) {
    const { desde, hasta } = rango ?? rangoDePeriodo(periodo);
    const ventas = await this.ventasDesde(desde, hasta);
    const compras = await this.prisma.compra.findMany({ where: { anuladaEn: null, fecha: { gte: this.soloFecha(desde), lt: this.soloFecha(hasta) } }, include: { lotes: true } });
    const mercaderia = compras.reduce((s, c) => s + c.lotes.reduce((t, l) => t + aCentavos(l.mayorista) * l.cantidad, 0), 0);
    // Encomiendas: lo que se paga por traer la mercadería (envío y otros gastos de cada compra).
    const encomiendas = compras.reduce((s, c) => s + aCentavos(c.envio) + aCentavos(c.otrosGastos), 0);
    // Envíos a clientas: lo que se les cobró por llevarles el pedido. Solo informativo (no es venta, ni ganancia, ni gasto).
    // Cuentan los del período que no se cancelaron, con la fecha del envío (la misma de su venta).
    const enviosAClientas = await this.prisma.envio.findMany({ where: { estado: { not: "CANCELADO" }, venta: { anuladaEn: null, fecha: { gte: desde, lt: hasta } } }, select: { costo: true } });
    const montoEnvios = enviosAClientas.reduce((s, e) => s + aCentavos(e.costo), 0);

    const lotes = await this.lotes.listarConPeriodo(periodo, rango);
    const ganancia = lotes.reduce((s, l) => s + aCentavos(l.gananciaPeriodo), 0);
    const inventario = (await this.lotes.listar()).reduce((s, l) => s + aCentavos(l.costoReal) * l.quedan, 0);

    const { anio, mes } = partesArgentina(new Date());
    const meses = await Promise.all(
      Array.from({ length: 6 }, async (_, k) => {
        const m = mes - 5 + k;
        const v = await this.ventasDesde(inicioDeMes(anio, m), inicioDeMes(anio, m + 1));
        return { mes: MESES_CORTOS[(((m - 1) % 12) + 12) % 12], monto: this.suma(v), actual: k === 5 };
      }),
    );

    const unidades = new Map<string, number>();
    ventas.forEach((v) => v.items.forEach((i) => unidades.set(i.producto, (unidades.get(i.producto) ?? 0) + i.cantidad)));
    // Medios de pago: lo efectivamente cobrado de las ventas del período, cada pago con su propio medio (una seña puede ser en un medio y el saldo en otro).
    const medios = new Map<string, number>();
    ventas.forEach((v) => v.pagos.forEach((p) => medios.set(p.medioPago, (medios.get(p.medioPago) ?? 0) + p.monto)));

    return {
      indicadores: [
        { etiqueta: "Ventas del período", valor: this.suma(ventas), formato: "pesos" },
        { etiqueta: "Gasto en compras y encomiendas", valor: dePesos(mercaderia + encomiendas), formato: "pesos", detalle: `encomiendas: ${pesosTexto(dePesos(encomiendas))}` },
        { etiqueta: "Ganancia real estimada", valor: dePesos(ganancia), formato: "pesos", detalle: "una vez recuperada la inversión de cada lote", destacado: true },
        { etiqueta: "Valor del inventario", valor: dePesos(inventario), formato: "pesos", detalle: "a costo real" },
        {
          etiqueta: "Monto de envíos", valor: dePesos(montoEnvios), formato: "pesos",
          detalle: `${enviosAClientas.length} ${enviosAClientas.length === 1 ? "envío" : "envíos"} · cobrado a las clientas, solo informativo`,
        },
      ],
      ventasPorMes: meses,
      masVendidos: [...unidades].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([etiqueta, u]) => ({ etiqueta, unidades: u })),
      gastos: [{ etiqueta: "Compras de mercadería", monto: dePesos(mercaderia) }, { etiqueta: "Encomiendas", monto: dePesos(encomiendas) }],
      mediosDePago: [...medios].map(([etiqueta, m]) => ({ etiqueta, monto: dePesos(m) })),
    };
  }
}
