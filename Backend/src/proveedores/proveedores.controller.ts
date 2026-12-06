import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, Put } from "@nestjs/common";
import { IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";
import { LARGO } from "../comun/limites";
import { ProveedoresService } from "./proveedores.service";

export class ProveedorDto {
  @IsString() @IsNotEmpty() @MaxLength(LARGO.nombre) nombre: string;
  @IsOptional() @IsString() @MaxLength(LARGO.corto) telefono: string;
  @IsOptional() @IsString() @MaxLength(LARGO.nombre) ciudad: string;
}

@Controller("proveedores")
export class ProveedoresController {
  constructor(private readonly servicio: ProveedoresService) {}
  @Get() listar() { return this.servicio.listar(); }
  @Post() crear(@Body() d: ProveedorDto) { return this.servicio.crear(d); }
  @Put(":id") editar(@Param("id", ParseIntPipe) id: number, @Body() d: ProveedorDto) { return this.servicio.editar(id, d); }
  @Delete(":id") @HttpCode(204) async eliminar(@Param("id", ParseIntPipe) id: number) { await this.servicio.eliminar(id); }
}
