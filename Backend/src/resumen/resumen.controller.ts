import { BadRequestException, Controller, Get, Module, Query } from "@nestjs/common";
import { ResumenService } from "./resumen.service";
import { PERIODOS, rangoEntreFechas } from "../dominio/periodo";
import { ProductosModule } from "../productos/productos.module";

@Controller()
export class ResumenController {
  constructor(private readonly servicio: ResumenService) {}
  @Get("dashboard") dashboard() { return this.servicio.dashboard(); }
  /** Con `desde` y `hasta` ("aaaa-mm-dd") el reporte cubre ese rango; si no, se usa el período elegido. */
  @Get("reportes") reportes(@Query("periodo") periodo?: string, @Query("desde") desde?: string, @Query("hasta") hasta?: string) {
    if ([periodo, desde, hasta].some((v) => (v?.length ?? 0) > 30)) throw new BadRequestException("El período no es válido.");
    const nombre = PERIODOS.includes(periodo as never) ? (periodo as string) : PERIODOS[0];
    if (desde || hasta) {
      const rango = rangoEntreFechas(desde ?? "", hasta ?? "");
      if (!rango) throw new BadRequestException("El rango de fechas no es válido: revisá que las fechas existan y que \"desde\" no sea posterior a \"hasta\".");
      return this.servicio.reportes(nombre, rango);
    }
    return this.servicio.reportes(nombre);
  }
}

@Module({ imports: [ProductosModule], providers: [ResumenService], controllers: [ResumenController] })
export class ResumenModule {}
