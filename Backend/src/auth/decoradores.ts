import { createParamDecorator, ExecutionContext, SetMetadata, UnauthorizedException } from "@nestjs/common";
import type { PedidoConSesion, UsuarioSesion } from "./sesion";

export const ES_PUBLICO = "esPublico";
/** La ruta no exige sesión (solo el login y el logout). */
export const Publico = () => SetMetadata(ES_PUBLICO, true);

export const LIMITE_LOGIN = "limiteLogin";
/** Aplica el límite estricto de intentos de inicio de sesión. */
export const LimiteLogin = () => SetMetadata(LIMITE_LOGIN, true);

const usuarioDe = (ctx: ExecutionContext): UsuarioSesion => {
  const u = ctx.switchToHttp().getRequest<PedidoConSesion>().usuario;
  if (!u) throw new UnauthorizedException("Iniciá sesión para continuar.");
  return u;
};

/** El usuario de la sesión. */
export const UsuarioActual = createParamDecorator((_: unknown, ctx: ExecutionContext) => usuarioDe(ctx));

/** El nombre con que la persona logueada figura en el historial y los movimientos (el «responsable»). */
export const Responsable = createParamDecorator((_: unknown, ctx: ExecutionContext) => usuarioDe(ctx).nombre);
