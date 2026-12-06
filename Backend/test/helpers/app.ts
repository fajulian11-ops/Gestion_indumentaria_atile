import { Test } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import { Client } from "pg";
import request from "supertest";
import TestAgent from "supertest/lib/agent";
import { hashClave } from "../../src/auth/claves";
import { generarDDL } from "./ddl";

const ADMIN = process.env.TEST_ADMIN_URL ?? "postgresql://postgres:postgres@localhost:5432/postgres";
export const BASE_TEST = process.env.TEST_DB_URL ?? "postgresql://postgres:postgres@localhost:5432/gestion_test";

/** Origen permitido en las pruebas (FRONT_URL por defecto en desarrollo). */
export const ORIGEN = "http://localhost:5173";
/** Usuarios de prueba: «dueña1» es Dueña 1 y «dueña2» es Dueña 2. */
export const USUARIOS = { d1: { usuario: "duena1", contrasena: "clave de prueba uno" }, d2: { usuario: "duena2", contrasena: "clave de prueba dos" } };

process.env.JWT_SECRET ??= "secreto-de-pruebas-de-al-menos-32-caracteres";
process.env.LIMITE_PEDIDOS_POR_MINUTO ??= "100000";

const sesiones = new WeakMap<INestApplication, Record<string, TestAgent>>();

/** Crea una base vacía con las tablas del schema, carga las listas y las dos personas, y levanta la API. */
export async function levantarApp(): Promise<INestApplication> {
  const admin = new Client({ connectionString: ADMIN });
  await admin.connect();
  await admin.query("DROP DATABASE IF EXISTS gestion_test WITH (FORCE)");
  await admin.query("CREATE DATABASE gestion_test");
  await admin.end();

  const db = new Client({ connectionString: BASE_TEST });
  await db.connect();
  await db.query(generarDDL());
  await db.query(`INSERT INTO "Responsable"(nombre, orden) VALUES ('Dueña 1', 1), ('Dueña 2', 2)`);
  const [h1, h2] = await Promise.all([hashClave(USUARIOS.d1.contrasena), hashClave(USUARIOS.d2.contrasena)]);
  await db.query(`INSERT INTO "Usuario"(usuario, "passwordHash", "responsableId") VALUES ($1, $2, 1), ($3, $4, 2)`, [USUARIOS.d1.usuario, h1, USUARIOS.d2.usuario, h2]);
  await db.query(`INSERT INTO "Configuracion"(id, "stockMinimo", "recargoPct") VALUES (1, 3, 100)`);
  await db.query(`INSERT INTO "Categoria"(nombre) VALUES ('Remeras'), ('Pantalones'), ('Faldas')`);
  await db.query(`INSERT INTO "Talle"(nombre, orden) VALUES ('S', 1), ('M', 2), ('L', 3), ('38', 4)`);
  await db.query(`INSERT INTO "Color"(nombre, hex) VALUES ('Negro', '#1f1b1a'), ('Verde', '#6c8a6b'), ('Azul', '#2f4e7a')`);
  await db.end();

  process.env.DATABASE_URL = BASE_TEST;
  const { AppModule } = await import("../../src/app.module.js");
  const { configurarApp } = await import("../../src/configurar.js");
  const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = modulo.createNestApplication();
  configurarApp(app);
  await app.init();
  await prepararSesiones(app);
  return app;
}

/** Un cliente con la sesión iniciada (cookie) y el encabezado Origin, como el navegador. */
export async function iniciarSesion(app: INestApplication, quien: keyof typeof USUARIOS = "d1"): Promise<TestAgent> {
  const agente = request.agent(app.getHttpServer()).set("Origin", ORIGEN);
  await agente.post("/api/auth/login").send(USUARIOS[quien]).expect(200);
  return agente;
}

/** Pedidos con la sesión de Dueña 1 (o de Dueña 2 con quien = "d2"). Hay que llamar antes a `prepararSesiones`. */
export const api = (app: INestApplication, quien: keyof typeof USUARIOS = "d1") => {
  const agente = sesiones.get(app)?.[quien];
  if (!agente) throw new Error("Falta llamar a prepararSesiones(app) en beforeAll.");
  return agente;
};

/** Inicia sesión con las dos personas y las deja listas para `api(app)` / `api(app, "d2")`. */
export async function prepararSesiones(app: INestApplication) {
  sesiones.set(app, { d1: await iniciarSesion(app, "d1"), d2: await iniciarSesion(app, "d2") });
}

/** Pedidos sin sesión (para probar que la API los rechaza). */
export const sinSesion = (app: INestApplication) => request(app.getHttpServer());

/**
 * Las pruebas siguen diciendo quién hace cada operación con `responsable` (en el cuerpo o en ?responsable=).
 * Desde que hay login, el servidor no acepta ese dato del cliente: acá solo elige con qué sesión se hace el pedido,
 * y no se envía. Ana y Beto son los nombres que una prueba de Configuración les pone a las dos personas.
 */
const QUIEN: Record<string, keyof typeof USUARIOS> = { "Dueña 1": "d1", "Dueña 2": "d2", Ana: "d1", Beto: "d2" };

export function pedido(app: INestApplication, metodo: "post" | "put" | "delete", ruta: string, cuerpo: object = {}) {
  const [camino, consulta] = ruta.split("?");
  const parametros = new URLSearchParams(consulta ?? "");
  const { responsable, ...resto } = cuerpo as { responsable?: string };
  const quien = responsable ?? parametros.get("responsable") ?? "Dueña 1";
  if (!(quien in QUIEN)) throw new Error(`La prueba usa un responsable sin usuario: «${quien}».`);
  parametros.delete("responsable");
  const q = parametros.toString();
  const req = api(app, QUIEN[quien])[metodo](`/api${camino}${q ? `?${q}` : ""}`);
  return metodo === "delete" ? req : req.send(resto);
}
