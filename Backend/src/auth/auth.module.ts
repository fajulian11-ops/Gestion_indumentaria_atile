import { ExecutionContext, Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { JwtModule } from "@nestjs/jwt";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { LIMITE_LOGIN } from "./decoradores";
import { secretoJwt } from "./entorno";
import { OrigenGuard, SesionGuard } from "./guards";
import { DURACION_SESION_SEG } from "./sesion";

const MINUTO = 60_000;
const entero = (v: string | undefined, porDefecto: number) => (v && /^\d+$/.test(v) ? Number(v) : porDefecto);
const esLogin = (ctx: ExecutionContext) => Reflect.getMetadata(LIMITE_LOGIN, ctx.getHandler()) === true;

@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => ({ secret: secretoJwt(), signOptions: { algorithm: "HS256", expiresIn: DURACION_SESION_SEG }, verifyOptions: { algorithms: ["HS256"] } }),
    }),
    // Límites por IP (con TRUST_PROXY la IP es la real del cliente, no la de Nginx/Cloudflare).
    ThrottlerModule.forRoot({
      throttlers: [
        { name: "general", ttl: MINUTO, limit: entero(process.env.LIMITE_PEDIDOS_POR_MINUTO, 600) },
        // Inicio de sesión: 5 intentos por minuto; al pasarse, la IP queda bloqueada 15 minutos.
        { name: "login", ttl: MINUTO, limit: 5, blockDuration: 15 * MINUTO, skipIf: (ctx) => !esLogin(ctx) },
      ],
      errorMessage: "Demasiados intentos. Esperá unos minutos y volvé a probar.",
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    // Orden: primero el límite de pedidos, después el origen (CSRF) y por último la sesión.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: OrigenGuard },
    { provide: APP_GUARD, useClass: SesionGuard },
  ],
})
export class AuthModule {}
