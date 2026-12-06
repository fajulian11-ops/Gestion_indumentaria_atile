import "dotenv/config";
import { defineConfig } from "prisma/config";

// Sin valor por defecto: si falta la conexión, mejor un error claro que conectarse con credenciales de ejemplo.
const url = process.env.DATABASE_URL;
if (!url) throw new Error("Falta DATABASE_URL (por ejemplo en el archivo .env). Mirá .env.example.");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "ts-node prisma/seed.ts" },
  datasource: { url },
});
