import { Module } from "@nestjs/common";
import { VentasModule } from "../ventas/ventas.module";
import { EnviosService } from "./envios.service";
import { EnviosController } from "./envios.controller";

@Module({ imports: [VentasModule], providers: [EnviosService], controllers: [EnviosController] })
export class EnviosModule {}
