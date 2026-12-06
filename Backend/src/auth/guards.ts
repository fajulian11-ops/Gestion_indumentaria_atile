import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { PrismaService } from "../prisma/prisma.service";
import { ES_PUBLICO } from "./decoradores";
import { origenesPermitidos } from "./entorno";
import { DatosToken, leerCookie, PedidoConSesion } from "./sesion";

const SEGUROS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Protección CSRF: además de SameSite=Strict en la cookie, toda escritura (POST, PUT, DELETE…) tiene que venir
 * de un origen permitido. Los navegadores siempre mandan Origin en estos pedidos; si falta, se rechaza.
 */
@Injectable()
export class OrigenGuard implements CanActivate {
  private readonly permitidos = new Set(origenesPermitidos());
  canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<PedidoConSesion>();
    if (SEGUROS.has(req.method)) return true;
    const origen = req.headers.origin;
    if (typeof origen !== "string" || !this.permitidos.has(origen)) throw new ForbiddenException("El pedido no viene de un origen permitido.");
    return true;
  }
}

/** Exige una sesión válida en todas las rutas salvo las marcadas con @Publico(). */
@Injectable()
export class SesionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly jwt: JwtService, private readonly prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext) {
    if (this.reflector.getAllAndOverride<boolean>(ES_PUBLICO, [ctx.getHandler(), ctx.getClass()])) return true;
    const req = ctx.switchToHttp().getRequest<PedidoConSesion>();
    const token = leerCookie(req);
    if (!token) throw new UnauthorizedException("Iniciá sesión para continuar.");

    let datos: DatosToken;
    try {
      datos = await this.jwt.verifyAsync<DatosToken>(token, { algorithms: ["HS256"] });
    } catch {
      throw new UnauthorizedException("Tu sesión venció. Volvé a iniciar sesión.");
    }
    // Se consulta en cada pedido: si el usuario se borró o cambió la contraseña (--reset), la sesión deja de valer,
    // y si se renombró a la persona en Configuración, el historial ya usa el nombre nuevo.
    const u = await this.prisma.usuario.findUnique({ where: { id: Number(datos.sub) }, include: { responsable: true } });
    if (!u || u.sesionVersion !== datos.ver) throw new UnauthorizedException("Tu sesión venció. Volvé a iniciar sesión.");
    req.usuario = { id: u.id, usuario: u.usuario, nombre: u.responsable.nombre };
    return true;
  }
}
