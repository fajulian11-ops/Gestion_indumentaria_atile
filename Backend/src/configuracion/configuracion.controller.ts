import { Body, Controller, Get, Put } from "@nestjs/common";
import { IsInt, Max, Min } from "class-validator";
import { MAX_CANTIDAD } from "../comun/limites";
import { ConfiguracionService } from "./configuracion.service";

// Los nombres de las personas ya no se editan acá: cada una cambia el suyo con PUT /auth/yo.
export class ConfiguracionDto {
  @IsInt() @Min(0) @Max(MAX_CANTIDAD) stockMinimo: number;
  @IsInt() @Min(0) @Max(10_000) recargo: number;
}

@Controller("configuracion")
export class ConfiguracionController {
  constructor(private readonly servicio: ConfiguracionService) {}
  @Get() obtener() { return this.servicio.obtener(); }
  @Put() guardar(@Body() d: ConfiguracionDto) { return this.servicio.guardar(d); }
}
