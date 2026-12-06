import "dotenv/config";
import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module";
import { configurarApp } from "./configurar";
import { validarEntorno } from "./auth/entorno";

async function arrancar() {
  validarEntorno(); // si falta DATABASE_URL, JWT_SECRET o FRONT_URL (en producción), no arranca
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: process.env.NODE_ENV === "production" ? ["error", "warn", "log"] : undefined });
  configurarApp(app);
  await app.listen(process.env.PORT ?? 3000);
}
arrancar().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
