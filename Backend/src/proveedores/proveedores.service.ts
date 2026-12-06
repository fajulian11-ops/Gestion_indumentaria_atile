import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { fechaLarga, normalizar, num } from "../comun/formato";
import { aCentavos, dePesos } from "../dominio/dinero";

@Injectable()
export class ProveedoresService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(idProveedor?: number) {
    const proveedores = await this.prisma.proveedor.findMany({ where: idProveedor ? { id: idProveedor } : undefined, orderBy: { id: "asc" } });
    const compras = await this.prisma.compra.findMany({ where: { anuladaEn: null, proveedorId: { not: null } }, orderBy: [{ fecha: "desc" }, { id: "desc" }], include: { lotes: true } });
    return proveedores.map((p) => {
      const suyas = compras.filter((c) => c.proveedorId === p.id);
      const total = suyas.reduce((s, c) => s + c.lotes.reduce((t, l) => t + aCentavos(l.mayorista) * l.cantidad, 0) + aCentavos(c.envio) + aCentavos(c.otrosGastos), 0);
      return { id: p.id, nombre: p.nombre, telefono: p.telefono, ciudad: p.ciudad, compras: suyas.length, ultimaCompra: suyas[0] ? fechaLarga(suyas[0].fecha) : null, totalComprado: dePesos(total) };
    });
  }

  private async nombreLibre(nombre: string, propioId?: number) {
    const n = nombre.trim();
    if (!n) throw new BadRequestException("Escribí el nombre del proveedor.");
    const todos = await this.prisma.proveedor.findMany({ select: { id: true, nombre: true } });
    if (todos.some((p) => p.id !== propioId && normalizar(p.nombre) === normalizar(n))) throw new BadRequestException("Ya existe un proveedor con ese nombre.");
    return n;
  }

  async crear(d: { nombre: string; telefono: string; ciudad: string }) {
    const nombre = await this.nombreLibre(d.nombre);
    const p = await this.prisma.proveedor.create({ data: { nombre, telefono: d.telefono?.trim() ?? "", ciudad: d.ciudad?.trim() ?? "" } });
    return (await this.listar(p.id))[0];
  }

  async editar(id: number, d: { nombre: string; telefono: string; ciudad: string }) {
    if (!(await this.prisma.proveedor.findUnique({ where: { id } }))) throw new NotFoundException("El proveedor no existe.");
    const nombre = await this.nombreLibre(d.nombre, id);
    await this.prisma.proveedor.update({ where: { id }, data: { nombre, telefono: d.telefono?.trim() ?? "", ciudad: d.ciudad?.trim() ?? "" } });
    return (await this.listar(id))[0];
  }

  /** Las compras ya hechas conservan el nombre del proveedor (proveedorNombre). */
  async eliminar(id: number) {
    if (!(await this.prisma.proveedor.findUnique({ where: { id } }))) throw new NotFoundException("El proveedor no existe.");
    await this.prisma.proveedor.delete({ where: { id } });
  }
}
