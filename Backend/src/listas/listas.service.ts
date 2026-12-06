import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { normalizar } from "../comun/formato";

export type TipoLista = "categorias" | "talles" | "colores";
export type ItemLista = { id: number; nombre: string; hex?: string; usos: number };

@Injectable()
export class ListasService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(tipo: TipoLista): Promise<ItemLista[]> {
    if (tipo === "categorias") {
      const filas = await this.prisma.categoria.findMany({ orderBy: { id: "asc" }, include: { _count: { select: { productos: true } } } });
      return filas.map((f) => ({ id: f.id, nombre: f.nombre, usos: f._count.productos }));
    }
    if (tipo === "talles") {
      const filas = await this.prisma.talle.findMany({ orderBy: [{ orden: "asc" }, { id: "asc" }], include: { _count: { select: { variantes: true } } } });
      return filas.map((f) => ({ id: f.id, nombre: f.nombre, usos: f._count.variantes }));
    }
    const filas = await this.prisma.color.findMany({ orderBy: { id: "asc" }, include: { _count: { select: { variantes: true } } } });
    return filas.map((f) => ({ id: f.id, nombre: f.nombre, hex: f.hex, usos: f._count.variantes }));
  }

  private async nombres(tipo: TipoLista) {
    return (await this.listar(tipo)).map((i) => ({ id: i.id, nombre: i.nombre }));
  }

  private async validar(tipo: TipoLista, nombre: string, hex: string | undefined, propioId?: number) {
    const n = nombre.trim();
    if (!n) throw new BadRequestException("Escribí un nombre.");
    const existentes = await this.nombres(tipo);
    if (existentes.some((e) => e.id !== propioId && normalizar(e.nombre) === normalizar(n))) throw new BadRequestException("Ya existe uno con ese nombre.");
    if (tipo === "colores" && !/^#[0-9a-f]{6}$/i.test(hex ?? "")) throw new BadRequestException("El tono del color no es válido.");
    return n;
  }

  async crear(tipo: TipoLista, d: { nombre: string; hex?: string }) {
    const nombre = await this.validar(tipo, d.nombre, d.hex);
    if (tipo === "categorias") await this.prisma.categoria.create({ data: { nombre } });
    else if (tipo === "talles") {
      const max = await this.prisma.talle.aggregate({ _max: { orden: true } });
      await this.prisma.talle.create({ data: { nombre, orden: (max._max.orden ?? 0) + 1 } });
    } else await this.prisma.color.create({ data: { nombre, hex: d.hex!.toLowerCase() } });
    return (await this.listar(tipo)).find((i) => i.nombre === nombre)!;
  }

  /** Las variantes y productos apuntan a la lista por id, así que renombrar se propaga solo. */
  async editar(tipo: TipoLista, id: number, d: { nombre: string; hex?: string }) {
    const actual = (await this.listar(tipo)).find((i) => i.id === id);
    if (!actual) throw new NotFoundException("No existe.");
    const nombre = await this.validar(tipo, d.nombre, d.hex ?? actual.hex ?? "#cccccc", id);
    if (tipo === "categorias") await this.prisma.categoria.update({ where: { id }, data: { nombre } });
    else if (tipo === "talles") await this.prisma.talle.update({ where: { id }, data: { nombre } });
    else await this.prisma.color.update({ where: { id }, data: { nombre, hex: (d.hex ?? actual.hex!).toLowerCase() } });
    return (await this.listar(tipo)).find((i) => i.id === id)!;
  }

  async eliminar(tipo: TipoLista, id: number) {
    const actual = (await this.listar(tipo)).find((i) => i.id === id);
    if (!actual) throw new NotFoundException("No existe.");
    if (actual.usos > 0) {
      const que = tipo === "categorias" ? (actual.usos === 1 ? "producto" : "productos") : actual.usos === 1 ? "variante" : "variantes";
      throw new BadRequestException(`No se puede eliminar: está en uso en ${actual.usos} ${que}.`);
    }
    if (tipo === "categorias") await this.prisma.categoria.delete({ where: { id } });
    else if (tipo === "talles") await this.prisma.talle.delete({ where: { id } });
    else await this.prisma.color.delete({ where: { id } });
  }
}
