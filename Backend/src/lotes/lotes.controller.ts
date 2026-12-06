import { BadRequestException, Controller, Get, Param, Query } from "@nestjs/common";
import { LotesService } from "./lotes.service";

@Controller("lotes")
export class LotesController {
  constructor(private readonly servicio: LotesService) {}
  @Get() listar(@Query("periodo") periodo?: string) { return this.servicio.listar(periodo); }
  @Get(":codigo") detalle(@Param("codigo") codigo: string) {
    if (codigo.length > 20) throw new BadRequestException("El código del lote no es válido.");
    return this.servicio.detalle(codigo);
  }
}
