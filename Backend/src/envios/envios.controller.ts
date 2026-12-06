import { Body, Controller, Get, Param, ParseIntPipe, Post, Put } from "@nestjs/common";
import { Type } from "class-transformer";
import { ArrayMaxSize, ArrayMinSize, IsArray, IsInt, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString, Matches, Max, MaxLength, Min, ValidateNested } from "class-validator";
import { EnviosService } from "./envios.service";
import { LARGO, MAX_CANTIDAD, MAX_ID, MAX_ITEMS, MAX_MONTO } from "../comun/limites";
import { Responsable } from "../auth/decoradores";

class ItemEnvioDto {
  @IsInt() @Min(1) @Max(MAX_ID) varianteId: number;
  @IsInt() @IsPositive() @Max(MAX_CANTIDAD) cantidad: number;
}

/** Datos del envío al editarlo (y la base para registrarlo). */
export class EnvioDto {
  @IsString() @IsNotEmpty() @MaxLength(LARGO.nombre) clienta: string;
  @IsString() @IsNotEmpty() @MaxLength(LARGO.direccion) direccion: string;
  /** Día del envío, "aaaa-mm-dd". Puede ser pasado o futuro. */
  @IsString() @MaxLength(LARGO.fecha) @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: "Elegí la fecha del envío." }) fecha: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(MAX_ITEMS) @ValidateNested({ each: true }) @Type(() => ItemEnvioDto) items: ItemEnvioDto[];
  @IsNumber() @Min(0) @Max(MAX_MONTO) descuento: number;
  /** Lo que se le cobra a la clienta por el envío (solo informativo). */
  @IsNumber() @Min(0) @Max(MAX_MONTO) costoEnvio: number;
}

export class NuevoEnvioDto extends EnvioDto {
  /** Lo que paga antes del envío: 0, una seña o el total de la venta. Si se omite, no paga nada todavía. */
  @IsOptional() @IsNumber() @Min(0) @Max(MAX_MONTO) pagado?: number;
  @IsString() @IsNotEmpty() @MaxLength(LARGO.corto) medioPago: string;
}

export class EntregaDto {
  /** Cómo pagó lo que faltaba. Obligatorio si la venta tiene saldo. */
  @IsOptional() @IsString() @MaxLength(LARGO.corto) medioPago?: string;
}

export class CancelacionDto {
  @IsString() @IsNotEmpty() @MaxLength(LARGO.motivo) motivo: string;
}

@Controller("envios")
export class EnviosController {
  constructor(private readonly servicio: EnviosService) {}
  @Get() listar() { return this.servicio.listar(); }
  @Post() crear(@Body() d: NuevoEnvioDto, @Responsable() responsable: string) { return this.servicio.crear({ ...d, responsable }); }
  @Put(":id") editar(@Param("id", ParseIntPipe) id: number, @Body() d: EnvioDto, @Responsable() responsable: string) { return this.servicio.editar(id, { ...d, responsable }); }
  @Post(":id/entrega") entregar(@Param("id", ParseIntPipe) id: number, @Body() d: EntregaDto, @Responsable() responsable: string) { return this.servicio.entregar(id, { ...d, responsable }); }
  @Post(":id/cancelacion") cancelar(@Param("id", ParseIntPipe) id: number, @Body() d: CancelacionDto, @Responsable() responsable: string) { return this.servicio.cancelar(id, { ...d, responsable }); }
}
