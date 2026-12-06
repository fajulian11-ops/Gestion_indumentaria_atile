import { Module } from "@nestjs/common";
import { join } from "path";
import { ServeStaticModule } from "@nestjs/serve-static";
import { PrismaModule } from "./prisma/prisma.module";
import { AuthModule } from "./auth/auth.module";
import { ComunModule } from "./comun/comun.module";
import { ListasModule } from "./listas/listas.module";
import { ConfiguracionModule } from "./configuracion/configuracion.module";
import { ProductosModule } from "./productos/productos.module";
import { ProveedoresModule } from "./proveedores/proveedores.module";
import { ComprasModule } from "./compras/compras.module";
import { LotesModule } from "./lotes/lotes.module";
import { VentasModule } from "./ventas/ventas.module";
import { EnviosModule } from "./envios/envios.module";
import { DevolucionesModule } from "./devoluciones/devoluciones.module";
import { HistorialModule } from "./historial/historial.controller";
import { ResumenModule } from "./resumen/resumen.controller";

@Module({
  imports: [
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, "..", "client"),
      exclude: ["/api{*path}"],
    }),
    PrismaModule,
    AuthModule,
    ComunModule,
    ListasModule,
    ConfiguracionModule,
    ProductosModule,
    ProveedoresModule,
    ComprasModule,
    LotesModule,
    VentasModule,
    EnviosModule,
    DevolucionesModule,
    HistorialModule,
    ResumenModule,
  ],
})
export class AppModule {}