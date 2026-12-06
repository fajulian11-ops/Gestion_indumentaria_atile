import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post } from "@nestjs/common";
import { Type } from "class-transformer";
import { ArrayMaxSize, ArrayMinSize, IsArray, IsInt, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString, Max, MaxLength, Min, ValidateNested } from "class-validator";
import { ComprasService } from "./compras.service";
import { LARGO, MAX_CANTIDAD, MAX_ID, MAX_ITEMS, MAX_MONTO } from "../comun/limites";
import { Responsable } from "../auth/decoradores";

export class LineaCompraDto {
  @IsString() @IsNotEmpty() @MaxLength(LARGO.nombre) producto: string;
  @IsString() @IsNotEmpty() @MaxLength(LARGO.corto) talle: string;
  @IsString() @IsNotEmpty() @MaxLength(LARGO.corto) color: string;
  @IsInt() @IsPositive() @Max(MAX_CANTIDAD) cantidad: number;
  @IsNumber() @IsPositive() @Max(MAX_MONTO) precio: number;
  @IsOptional() @IsString() @MaxLength(LARGO.nombre) categoria?: string;
}

export class NuevaCompraDto {
  @IsInt() @Min(1) @Max(MAX_ID) proveedorId: number;
  @IsString() @IsNotEmpty() @MaxLength(LARGO.fecha) fecha: string;
  @IsNumber() @Min(0) @Max(MAX_MONTO) envio: number;
  @IsNumber() @Min(0) @Max(MAX_MONTO) otrosGastos: number;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(MAX_ITEMS) @ValidateNested({ each: true }) @Type(() => LineaCompraDto) items: LineaCompraDto[];
}

@Controller("compras")
export class ComprasController {
  constructor(private readonly servicio: ComprasService) {}
  @Get() listar() { return this.servicio.listar(); }
  @Post() registrar(@Body() d: NuevaCompraDto, @Responsable() responsable: string) { return this.servicio.registrar({ ...d, responsable }); }
  @Delete(":id") @HttpCode(204) async anular(@Param("id", ParseIntPipe) id: number, @Responsable() responsable: string) { await this.servicio.anular(id, responsable); }
}
