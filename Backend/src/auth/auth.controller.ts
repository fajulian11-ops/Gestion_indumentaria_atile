import { Body, Controller, Get, HttpCode, Post, Put, Res } from "@nestjs/common";
import type { Response } from "express";
import { IsNotEmpty, IsString, MaxLength, MinLength } from "class-validator";
import { LARGO } from "../comun/limites";
import { AuthService } from "./auth.service";
import { MAX_CLAVE } from "./claves";
import { LimiteLogin, Publico, UsuarioActual } from "./decoradores";
import { borrarCookie, ponerCookie, UsuarioSesion } from "./sesion";

export class LoginDto {
  @IsString() @MinLength(1) @MaxLength(50) usuario: string;
  @IsString() @MinLength(1) @MaxLength(MAX_CLAVE) contrasena: string;
}

export class NombreDto {
  @IsString() @IsNotEmpty() @MaxLength(LARGO.nombre) nombre: string;
}

const publicar = (u: UsuarioSesion) => ({ usuario: u.usuario, nombre: u.nombre });

@Controller("auth")
export class AuthController {
  constructor(private readonly servicio: AuthService) {}

  @Post("login") @Publico() @LimiteLogin() @HttpCode(200)
  async login(@Body() d: LoginDto, @Res({ passthrough: true }) res: Response) {
    const { token, usuario } = await this.servicio.login(d.usuario, d.contrasena);
    ponerCookie(res, token);
    return publicar(usuario);
  }

  /** Cierra la sesión en este dispositivo. Es pública para poder salir aunque la sesión ya haya vencido. */
  @Post("logout") @Publico() @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response) {
    borrarCookie(res);
  }

  @Get("yo")
  yo(@UsuarioActual() u: UsuarioSesion) {
    return publicar(u);
  }

  /** Cambia el nombre con que la persona logueada figura en el sistema (Configuración). */
  @Put("yo")
  async cambiarNombre(@UsuarioActual() u: UsuarioSesion, @Body() d: NombreDto) {
    return publicar(await this.servicio.cambiarNombre(u, d.nombre));
  }
}
