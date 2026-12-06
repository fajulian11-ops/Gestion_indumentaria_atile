import type { Request, Response } from "express";
import { esProduccion } from "./entorno";

/** Lo que el guard deja en el pedido: quién es y con qué nombre figura en el historial. */
export type UsuarioSesion = { id: number; usuario: string; nombre: string };
export type PedidoConSesion = Request & { usuario?: UsuarioSesion };

/** Contenido del JWT: solo el id del usuario y la versión de sus sesiones. */
export type DatosToken = { sub: number; ver: number };

export const DURACION_SESION_SEG = 12 * 60 * 60;

// En producción el prefijo __Host- obliga a Secure, Path=/ y sin Domain: la cookie no se puede pisar desde un subdominio.
export const nombreCookie = () => (esProduccion() ? "__Host-sesion" : "sesion");

const opciones = () => ({ httpOnly: true, sameSite: "strict" as const, secure: esProduccion(), path: "/" });

export function ponerCookie(res: Response, token: string) {
  res.cookie(nombreCookie(), token, { ...opciones(), maxAge: DURACION_SESION_SEG * 1000 });
}

export function borrarCookie(res: Response) {
  res.clearCookie(nombreCookie(), opciones());
}

export const leerCookie = (req: Request): string | undefined => {
  const v = (req as Request & { cookies?: Record<string, string> }).cookies?.[nombreCookie()];
  return typeof v === "string" && v ? v : undefined;
};
