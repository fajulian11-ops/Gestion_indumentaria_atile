import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, Put } from "@nestjs/common";
import { Type } from "class-transformer";
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsInt, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString, Matches, Max, MaxLength, Min, ValidateNested } from "class-validator";
import { VentasService } from "./ventas.service";
import { LARGO, MAX_CANTIDAD, MAX_ID, MAX_ITEMS, MAX_MONTO } from "../comun/limites";
import { Responsable } from "../auth/decoradores";

class ItemVentaDto {
  @IsInt() @Min(1) @Max(MAX_ID) varianteId: number;
  @IsInt() @IsPositive() @Max(MAX_CANTIDAD) cantidad: number;
}

export class NuevaVentaDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(MAX_ITEMS) @ValidateNested({ each: true }) @Type(() => ItemVentaDto) items: ItemVentaDto[];
  @IsNumber() @Min(0) @Max(MAX_MONTO) descuento: number;
  @IsString() @IsNotEmpty() @MaxLength(LARGO.corto) medioPago: string;
  @IsOptional() @IsString() @MaxLength(LARGO.nota) nota?: string;
  /** Nombre de la clienta: obligatorio si queda saldo pendiente o la bolsa queda reservada. */
  @IsOptional() @IsString() @MaxLength(LARGO.nombre) clienta?: string;
  /** "Mañana" o "Tarde". */
  @IsOptional() @IsString() @MaxLength(LARGO.corto) turno?: string;
  /** Lo que abona ahora; si se omite se cobra el total. Menos que el total es una seña. */
  @IsOptional() @IsNumber() @Min(0) @Max(MAX_MONTO) pagado?: number;
  @IsOptional() @IsBoolean() retiroPendiente?: boolean;
  /** Día de la venta, "aaaa-mm-dd". Si se omite (o es hoy) queda la fecha y hora actuales; sirve para cargar una venta que se olvidó o una vieja. No puede ser futura. */
  @IsOptional() @IsString() @MaxLength(LARGO.fecha) @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: "La fecha de la venta no es válida." }) fecha?: string;
}

/** Editar una venta reemplaza todos sus datos editables (mismo cuerpo que al registrarla). */
export class EditarVentaDto extends NuevaVentaDto {}

export class CobroDto {
  @IsNumber() @IsPositive() @Max(MAX_MONTO) monto: number;
  @IsString() @IsNotEmpty() @MaxLength(LARGO.corto) medioPago: string;
}

export class RetiroDto {
  @IsBoolean() pendiente: boolean;
}

@Controller("ventas")
export class VentasController {
  constructor(private readonly servicio: VentasService) {}
  @Get() listar() { return this.servicio.listar(); }
  // El responsable es la persona logueada (no lo manda el cliente).
  @Post() registrar(@Body() d: NuevaVentaDto, @Responsable() responsable: string) { return this.servicio.registrar({ ...d, responsable }); }
  @Put(":id") editar(@Param("id", ParseIntPipe) id: number, @Body() d: EditarVentaDto, @Responsable() responsable: string) { return this.servicio.editar(id, { ...d, responsable }); }
  @Post(":id/pagos") cobrar(@Param("id", ParseIntPipe) id: number, @Body() d: CobroDto, @Responsable() responsable: string) { return this.servicio.cobrar(id, { ...d, responsable }); }
  @Put(":id/retiro") retiro(@Param("id", ParseIntPipe) id: number, @Body() d: RetiroDto, @Responsable() responsable: string) { return this.servicio.marcarRetiro(id, { ...d, responsable }); }
  @Delete(":id") @HttpCode(204) async anular(@Param("id", ParseIntPipe) id: number, @Responsable() responsable: string) { await this.servicio.anular(id, responsable); }
}
