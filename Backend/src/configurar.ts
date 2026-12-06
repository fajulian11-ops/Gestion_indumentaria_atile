import { INestApplication, ValidationPipe } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { fabricaErrores } from "./comun/filtro-errores";
import { FiltroErroresGlobal } from "./comun/filtro-global";
import { confianzaProxy, esProduccion, origenesPermitidos, validarEntorno } from "./auth/entorno";

/** Tamaño máximo del cuerpo JSON. La operación más grande (una compra con muchas prendas) ocupa unos pocos KB. */
export const LIMITE_CUERPO = "256kb";

/** Configuración común de la API (la usan main.ts y las pruebas). */
export function configurarApp(app: INestApplication) {
  validarEntorno();
  const express = app as NestExpressApplication;
  const produccion = esProduccion();

  // Detrás de Nginx/Cloudflare: así req.ip es la IP real (para el límite de pedidos) y req.secure refleja HTTPS.
  express.set("trust proxy", confianzaProxy());
  express.disable("x-powered-by");

  express.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "https://fonts.googleapis.com"],
          fontSrc: ["'self'", "https://fonts.gstatic.com"],
          // Fotos propias, y blob:/data: para la vista previa antes de subirlas.
          imgSrc: ["'self'", "blob:", "data:"],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
          ...(produccion ? { upgradeInsecureRequests: [] } : {}),
        },
      },
      hsts: produccion ? { maxAge: 31_536_000, includeSubDomains: true } : false,
      crossOriginEmbedderPolicy: false,
    }),
  );
  express.useBodyParser("json", { limit: LIMITE_CUERPO });
  express.useBodyParser("urlencoded", { limit: LIMITE_CUERPO, extended: false });
  express.use(cookieParser());

  // En producción el front y la API comparten origen: no hace falta CORS. En desarrollo se permite FRONT_URL con cookies.
  if (!produccion) express.enableCors({ origin: origenesPermitidos(), credentials: true });

  express.setGlobalPrefix("api");
  express.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, exceptionFactory: fabricaErrores }));
  express.useGlobalFilters(new FiltroErroresGlobal(express.getHttpAdapter()));
}
