import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, Put } from "@nestjs/common";
import { IsHexColor, IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";
import { LARGO } from "../comun/limites";
import { ListasService, TipoLista } from "./listas.service";

export class ItemDto {
  @IsString() @IsNotEmpty() @MaxLength(LARGO.corto) nombre: string;
  @IsOptional() @IsString() @MaxLength(9) @IsHexColor() hex?: string;
}

class ListaBase {
  protected tipo: TipoLista;
  constructor(protected readonly servicio: ListasService) {}
  @Get() listar() { return this.servicio.listar(this.tipo); }
  @Post() crear(@Body() d: ItemDto) { return this.servicio.crear(this.tipo, d); }
  @Put(":id") editar(@Param("id", ParseIntPipe) id: number, @Body() d: ItemDto) { return this.servicio.editar(this.tipo, id, d); }
  @Delete(":id") @HttpCode(204) async eliminar(@Param("id", ParseIntPipe) id: number) { await this.servicio.eliminar(this.tipo, id); }
}

// Cada controlador declara su constructor para que Nest inyecte el servicio.
@Controller("categorias") export class CategoriasController extends ListaBase { protected tipo: TipoLista = "categorias"; constructor(s: ListasService) { super(s); } }
@Controller("talles") export class TallesController extends ListaBase { protected tipo: TipoLista = "talles"; constructor(s: ListasService) { super(s); } }
@Controller("colores") export class ColoresController extends ListaBase { protected tipo: TipoLista = "colores"; constructor(s: ListasService) { super(s); } }
