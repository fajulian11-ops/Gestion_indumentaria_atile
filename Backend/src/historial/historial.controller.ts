import { Controller, Get, Module } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { fechaHora, num } from "../comun/formato";

@Controller("historial")
export class HistorialController {
  constructor(private readonly prisma: PrismaService) {}
  @Get()
  async listar() {
    const filas = await this.prisma.registro.findMany({ orderBy: [{ creadoEn: "desc" }, { id: "desc" }] });
    return filas.map((r) => ({ id: r.id, fecha: fechaHora(r.creadoEn), tipo: r.tipo, detalle: r.detalle, responsable: r.responsable, importe: r.importe === null ? null : num(r.importe) }));
  }
}

@Module({ controllers: [HistorialController] })
export class HistorialModule {}
