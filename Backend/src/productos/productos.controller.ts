import { ArgumentsHost, Body, Catch, Controller, ExceptionFilter, PayloadTooLargeException, UseFilters, Delete, Get, Header, HttpCode, Param, ParseIntPipe, Post, Put, StreamableFile, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { MAX_FOTO_BYTES } from "../dominio/imagen";
import { Type } from "class-transformer";
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min, ValidateNested } from "class-validator";
import { ProductosService } from "./productos.service";
import { LARGO, MAX_CANTIDAD, MAX_ID, MAX_MONTO, MAX_PRECIOS } from "../comun/limites";
import { Responsable } from "../auth/decoradores";

export class EditarProductoDto {
  @IsString() @IsNotEmpty() @MaxLength(LARGO.nombre) nombre: string;
  @IsString() @IsNotEmpty() @MaxLength(LARGO.codigo) codigo: string;
  @IsString() @IsNotEmpty() @MaxLength(LARGO.nombre) categoria: string;
  @IsString() @MaxLength(LARGO.descripcion) descripcion: string;
}
export class EstadoDto { @IsBoolean() activo: boolean; }
export class EditarVarianteDto {
  @IsString() @IsNotEmpty() @MaxLength(LARGO.corto) talle: string;
  @IsString() @IsNotEmpty() @MaxLength(LARGO.corto) color: string;
}
export class AjusteDto {
  @IsInt() @Min(-MAX_CANTIDAD) @Max(MAX_CANTIDAD) cambio: number;
  @IsString() @IsNotEmpty() @MaxLength(LARGO.corto) motivo: string;
  @IsOptional() @IsString() @MaxLength(LARGO.motivo) descripcion: string;
}
class CambioPrecioDto {
  @IsInt() @Min(1) @Max(MAX_ID) productoId: number;
  @IsNumber() @Min(0) @Max(MAX_MONTO) precio: number;
}
export class PreciosDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(MAX_PRECIOS) @ValidateNested({ each: true }) @Type(() => CambioPrecioDto) cambios: CambioPrecioDto[];
}

/** El límite de tamaño de la foto lo corta el cargador de archivos: acá se lo muestra en español. */
@Catch(PayloadTooLargeException)
class FotoPesadaFiltro implements ExceptionFilter {
  catch(_: PayloadTooLargeException, host: ArgumentsHost) {
    host.switchToHttp().getResponse().status(413).json({ statusCode: 413, message: "La imagen es demasiado pesada (máximo 4 MB).", error: "Payload Too Large" });
  }
}

@Controller()
export class ProductosController {
  constructor(private readonly servicio: ProductosService) {}

  @Get("productos") listar() { return this.servicio.listar(); }
  @Put("productos/:id") editar(@Param("id", ParseIntPipe) id: number, @Body() d: EditarProductoDto) { return this.servicio.editar(id, d); }
  @Put("productos/:id/foto") @UseFilters(FotoPesadaFiltro) @UseInterceptors(FileInterceptor("foto", { limits: { fileSize: MAX_FOTO_BYTES, files: 1 } }))
  subirFoto(@Param("id", ParseIntPipe) id: number, @UploadedFile() foto?: { buffer: Buffer; size: number }) { return this.servicio.guardarFoto(id, foto); }
  @Delete("productos/:id/foto") quitarFoto(@Param("id", ParseIntPipe) id: number) { return this.servicio.quitarFoto(id); }
  // Privada: solo el navegador de quien inició sesión la guarda (ningún proxy ni CDN intermedio).
  // La URL cambia (?v=) cuando se sube otra foto, por eso se puede guardar mucho tiempo.
  @Get("productos/:id/foto") @Header("Cache-Control", "private, max-age=31536000, immutable")
  async verFoto(@Param("id", ParseIntPipe) id: number) {
    const f = await this.servicio.foto(id);
    return new StreamableFile(f.datos, { type: f.tipo });
  }
  @Put("productos/:id/estado") estado(@Param("id", ParseIntPipe) id: number, @Body() d: EstadoDto) { return this.servicio.cambiarEstado(id, d.activo); }
  @Delete("productos/:id") @HttpCode(204) async eliminar(@Param("id", ParseIntPipe) id: number) { await this.servicio.eliminar(id); }
  @Put("productos/:id/variantes/:vid") editarVariante(@Param("id", ParseIntPipe) id: number, @Param("vid", ParseIntPipe) vid: number, @Body() d: EditarVarianteDto) { return this.servicio.editarVariante(id, vid, d); }
  @Delete("productos/:id/variantes/:vid") @HttpCode(204) async quitarVariante(@Param("id", ParseIntPipe) id: number, @Param("vid", ParseIntPipe) vid: number) { await this.servicio.eliminarVariante(id, vid); }
  @Post("productos/:id/variantes/:vid/ajustes") ajustar(@Param("id", ParseIntPipe) id: number, @Param("vid", ParseIntPipe) vid: number, @Body() d: AjusteDto, @Responsable() responsable: string) { return this.servicio.ajustar(id, vid, { ...d, descripcion: d.descripcion ?? "", responsable }); }
  @Put("precios") precios(@Body() d: PreciosDto, @Responsable() responsable: string) { return this.servicio.guardarPrecios({ ...d, responsable }); }
}
