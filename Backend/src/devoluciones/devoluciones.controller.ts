import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post } from "@nestjs/common";
import { IsInt, IsNotEmpty, IsPositive, IsString, Max, MaxLength, Min } from "class-validator";
import { LARGO, MAX_CANTIDAD, MAX_ID } from "../comun/limites";
import { Responsable } from "../auth/decoradores";
import { DevolucionesService } from "./devoluciones.service";

export class NuevaDevolucionDto {
  @IsInt() @Min(1) @Max(MAX_ID) ventaId: number;
  @IsInt() @Min(1) @Max(MAX_ID) itemId: number;
  @IsInt() @IsPositive() @Max(MAX_CANTIDAD) cantidad: number;
  @IsString() @IsNotEmpty() @MaxLength(LARGO.motivo) motivo: string;
  @IsString() @IsNotEmpty() @MaxLength(LARGO.nombre) destino: string;
}
export class NuevoCambioDto {
  @IsInt() @Min(1) @Max(MAX_ID) ventaId: number;
  @IsInt() @Min(1) @Max(MAX_ID) itemId: number;
  @IsInt() @Min(1) @Max(MAX_ID) nuevaVarianteId: number;
  @IsString() @IsNotEmpty() @MaxLength(LARGO.corto) medioPago: string;
}

@Controller()
export class DevolucionesController {
  constructor(private readonly servicio: DevolucionesService) {}
  @Get("devoluciones") listar() { return this.servicio.listar(); }
  @Post("devoluciones") devolver(@Body() d: NuevaDevolucionDto, @Responsable() responsable: string) { return this.servicio.devolver({ ...d, responsable }); }
  @Post("cambios") cambiar(@Body() d: NuevoCambioDto, @Responsable() responsable: string) { return this.servicio.cambiar({ ...d, responsable }); }
  @Delete("devoluciones/:id") @HttpCode(204) async anular(@Param("id", ParseIntPipe) id: number, @Responsable() responsable: string) { await this.servicio.anular(id, responsable); }
}
