import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { ComunService } from "../comun/comun.service";

@Injectable()
export class ConfiguracionService {
  constructor(private readonly prisma: PrismaService, private readonly comun: ComunService) {}

  /** `responsables`: los nombres de las dos personas (los usa el filtro del Historial). */
  async obtener() {
    const c = await this.comun.config(this.prisma);
    const r = await this.prisma.responsable.findMany({ orderBy: { orden: "asc" } });
    return { stockMinimo: c.stockMinimo, recargo: c.recargoPct, responsables: r.map((x) => x.nombre) };
  }

  async guardar(d: { stockMinimo: number; recargo: number }) {
    await this.prisma.configuracion.upsert({ where: { id: 1 }, create: { id: 1, stockMinimo: d.stockMinimo, recargoPct: d.recargo }, update: { stockMinimo: d.stockMinimo, recargoPct: d.recargo } });
    return this.obtener();
  }
}
