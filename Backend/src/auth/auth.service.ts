import { BadRequestException, Injectable, OnModuleInit, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { randomBytes } from "crypto";
import { PrismaService } from "../prisma/prisma.service";
import { ComunService } from "../comun/comun.service";
import { limpiarNombre, normalizar } from "../comun/formato";
import { DatosToken, UsuarioSesion } from "./sesion";
import { hashClave, normalizarUsuario, verificarClave } from "./claves";

export const MENSAJE_LOGIN = "Usuario o contraseña incorrectos.";

@Injectable()
export class AuthService implements OnModuleInit {
  /** Hash de una clave al azar: si el usuario no existe se verifica igual contra este, para tardar lo mismo. */
  private hashFicticio = "";

  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService, private readonly comun: ComunService) {}

  async onModuleInit() {
    this.hashFicticio = await hashClave(randomBytes(32).toString("hex"));
  }

  async login(usuario: string, clave: string): Promise<{ token: string; usuario: UsuarioSesion }> {
    const u = await this.prisma.usuario.findUnique({ where: { usuario: normalizarUsuario(usuario) }, include: { responsable: true } });
    // Siempre se verifica un hash (el real o uno ficticio): tarda lo mismo exista o no el usuario.
    const valida = await verificarClave(u?.passwordHash ?? this.hashFicticio, clave);
    if (!u || !valida) throw new UnauthorizedException(MENSAJE_LOGIN);
    const datos: DatosToken = { sub: u.id, ver: u.sesionVersion };
    return { token: await this.jwt.signAsync(datos), usuario: { id: u.id, usuario: u.usuario, nombre: u.responsable.nombre } };
  }

  /**
   * La persona logueada cambia el nombre con que figura en el sistema. Todo lo que ya registró pasa a mostrar
   * el nombre nuevo (historial, ventas, pagos, compras, devoluciones, envíos, movimientos y cambios de precio),
   * así cada acción sigue a nombre de quien la hizo y el filtro del Historial la encuentra.
   */
  async cambiarNombre(u: UsuarioSesion, texto: string): Promise<UsuarioSesion> {
    const nombre = limpiarNombre(texto);
    if (!nombre) throw new BadRequestException("Escribí tu nombre.");
    if (nombre.startsWith("__")) throw new BadRequestException("Ese nombre no se puede usar.");
    await this.prisma.transaccion(async (tx) => {
      // Corre de a una con las operaciones comerciales, así ninguna queda guardada con el nombre viejo a mitad de camino.
      await this.comun.bloquear(tx);
      const yo = await tx.usuario.findUniqueOrThrow({ where: { id: u.id }, include: { responsable: true } });
      const anterior = yo.responsable.nombre;
      if (anterior === nombre) return;
      const otros = await tx.responsable.findMany({ where: { id: { not: yo.responsableId } } });
      if (otros.some((r) => normalizar(r.nombre) === normalizar(nombre))) throw new BadRequestException("Ese nombre ya lo usa la otra persona. Elegí uno distinto.");
      await tx.responsable.update({ where: { id: yo.responsableId }, data: { nombre } });
      const de = { where: { responsable: anterior }, data: { responsable: nombre } };
      await tx.registro.updateMany(de);
      await tx.compra.updateMany(de);
      await tx.venta.updateMany(de);
      await tx.ventaPago.updateMany(de);
      await tx.devolucion.updateMany(de);
      await tx.movimientoStock.updateMany(de);
      await tx.envio.updateMany(de);
      await tx.envio.updateMany({ where: { entregadoPor: anterior }, data: { entregadoPor: nombre } });
      await tx.envio.updateMany({ where: { canceladoPor: anterior }, data: { canceladoPor: nombre } });
      await tx.producto.updateMany({ where: { precioCambiadoPor: anterior }, data: { precioCambiadoPor: nombre } });
    });
    return { ...u, nombre };
  }
}
