// Seguridad: sesión obligatoria, login, cookie, CSRF por Origin, límites de intentos y de datos,
// y que el responsable salga de la sesión (no de lo que manda el cliente).
import { INestApplication } from "@nestjs/common";
import { api, levantarApp, ORIGEN, sinSesion, USUARIOS } from "./helpers/app";

// Con TRUST_PROXY cada prueba de login simula su propia IP (X-Forwarded-For), como detrás de Nginx.
process.env.TRUST_PROXY = "true";

let app: INestApplication;
let ipLibre = 10;
const otraIp = () => `203.0.113.${ipLibre++}`;
const login = (cuerpo: object, ip = otraIp()) => sinSesion(app).post("/api/auth/login").set("Origin", ORIGEN).set("X-Forwarded-For", ip).send(cuerpo);
const cookieDe = (res: { headers: Record<string, unknown> }) => ([] as string[]).concat((res.headers["set-cookie"] as string[]) ?? []).find((c) => c.startsWith("sesion="));

beforeAll(async () => { app = await levantarApp(); });
afterAll(async () => { await app.close(); });

/** Todas las rutas que registró Nest (método + camino), leídas del router de Express. */
function rutas(): { metodo: string; camino: string }[] {
  const express = app.getHttpAdapter().getInstance();
  const pila = (express.router ?? express._router).stack as { route?: { path: string; methods: Record<string, boolean> } }[];
  return pila
    .filter((c) => c.route?.path.startsWith("/api/"))
    .flatMap((c) => Object.keys(c.route!.methods).filter((m) => m !== "_all").map((m) => ({ metodo: m.toUpperCase(), camino: c.route!.path })));
}

describe("Sin sesión no se accede a nada", () => {
  it("cada ruta de cada controlador responde 401 sin cookie (salvo login y logout)", async () => {
    const todas = rutas();
    const publicas = todas.filter((r) => ["/api/auth/login", "/api/auth/logout"].includes(r.camino));
    expect(publicas).toHaveLength(2);
    const protegidas = todas.filter((r) => !publicas.includes(r));
    expect(protegidas.length).toBeGreaterThan(40);
    // Un controlador por prefijo: así se ve que ninguno quedó afuera.
    const prefijos = new Set(protegidas.map((r) => r.camino.split("/")[2]));
    for (const p of ["productos", "precios", "proveedores", "compras", "lotes", "ventas", "envios", "devoluciones", "cambios", "historial", "categorias", "talles", "colores", "configuracion", "dashboard", "reportes", "auth"]) expect(prefijos).toContain(p);

    const fallas: string[] = [];
    for (const r of protegidas) {
      const camino = r.camino.replace(/:[a-zA-Z]+/g, "1");
      const pedido = (sinSesion(app) as any)[r.metodo.toLowerCase()](camino).set("Origin", ORIGEN);
      const res = await pedido;
      if (res.status !== 401) fallas.push(`${r.metodo} ${camino} → ${res.status}`);
    }
    expect(fallas).toEqual([]);
  });

  it("incluye la foto de un producto", async () => {
    await sinSesion(app).get("/api/productos/1/foto").expect(401);
  });

  it("una cookie alterada, vencida o de otro secreto no sirve", async () => {
    const buena = cookieDe(await login(USUARIOS.d1))!.split(";")[0];
    const token = buena.split("=")[1];
    const [cab, datos, firma] = token.split(".");
    const alterado = `${cab}.${Buffer.from(JSON.stringify({ sub: 2, ver: 0, iat: 1, exp: 4102444800 })).toString("base64url")}.${firma}`;
    await sinSesion(app).get("/api/auth/yo").set("Cookie", `sesion=${alterado}`).expect(401);
    await sinSesion(app).get("/api/auth/yo").set("Cookie", `sesion=${cab}.${datos}.firmaFalsa`).expect(401);
    const sinFirma = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString("base64url")}.${datos}.`;
    await sinSesion(app).get("/api/auth/yo").set("Cookie", `sesion=${sinFirma}`).expect(401);
    await sinSesion(app).get("/api/auth/yo").set("Cookie", buena).expect(200);
  });
});

describe("Inicio de sesión", () => {
  it("con usuario y contraseña correctos devuelve quién es y deja la cookie con los flags correctos", async () => {
    const r = await login({ usuario: "  DUENA2 ", contrasena: USUARIOS.d2.contrasena }).expect(200);
    expect(r.body).toEqual({ usuario: "duena2", nombre: "Dueña 2" });
    const cookie = cookieDe(r)!;
    expect(cookie).toMatch(/; HttpOnly/i);
    expect(cookie).toMatch(/; SameSite=Strict/i);
    expect(cookie).toMatch(/; Path=\//);
    expect(cookie).toMatch(/; Max-Age=43200/); // 12 horas
    expect(cookie).not.toMatch(/; Secure/i); // en desarrollo no hay https; en producción sí (ver abajo)
    expect(r.body).not.toHaveProperty("token"); // el token solo viaja en la cookie HttpOnly
    const yo = await sinSesion(app).get("/api/auth/yo").set("Cookie", cookie.split(";")[0]).expect(200);
    expect(yo.body).toEqual({ usuario: "duena2", nombre: "Dueña 2" });
  });

  it("con datos incorrectos responde siempre lo mismo, exista o no el usuario, y tarda parecido", async () => {
    const t0 = Date.now();
    const malClave = await login({ usuario: USUARIOS.d1.usuario, contrasena: "no es la clave correcta" }).expect(401);
    const t1 = Date.now();
    const noExiste = await login({ usuario: "fantasma", contrasena: "no es la clave correcta" }).expect(401);
    const t2 = Date.now();
    expect(malClave.body.message).toBe("Usuario o contraseña incorrectos.");
    expect(noExiste.body).toEqual(malClave.body);
    expect(cookieDe(malClave)).toBeUndefined();
    // Los dos verifican un hash argon2 (el real o uno ficticio): ninguno responde "al instante".
    const [a, b] = [t1 - t0, t2 - t1];
    expect(Math.min(a, b) / Math.max(a, b)).toBeGreaterThan(0.3);
  });

  it("valida los datos de entrada", async () => {
    await login({ usuario: "duena1" }).expect(400);
    await login({ usuario: "x".repeat(51), contrasena: "algo" }).expect(400);
    await login({ usuario: "duena1", contrasena: "x".repeat(201) }).expect(400);
  });

  it("después de 5 intentos por minuto, la IP queda bloqueada aunque la clave sea correcta", async () => {
    const ip = otraIp();
    for (let i = 0; i < 5; i++) await login({ usuario: "duena1", contrasena: `intento ${i} equivocado` }, ip).expect(401);
    const bloqueado = await login(USUARIOS.d1, ip).expect(429);
    expect(bloqueado.body.message).toMatch(/Demasiados intentos/);
    // Otra IP no está afectada.
    await login(USUARIOS.d1, otraIp()).expect(200);
  });

  it("cerrar sesión borra la cookie", async () => {
    const r = await login(USUARIOS.d1);
    const cookie = cookieDe(r)!.split(";")[0];
    const salida = await sinSesion(app).post("/api/auth/logout").set("Origin", ORIGEN).set("Cookie", cookie).expect(204);
    const borrada = cookieDe(salida)!;
    expect(borrada).toMatch(/^sesion=;/);
    expect(borrada).toMatch(/Expires=Thu, 01 Jan 1970/);
  });

  it("cambiar la contraseña (subir sesionVersion) invalida las sesiones abiertas", async () => {
    const cookie = cookieDe(await login(USUARIOS.d2))!.split(";")[0];
    await sinSesion(app).get("/api/auth/yo").set("Cookie", cookie).expect(200);
    const prisma = app.get((await import("../src/prisma/prisma.service")).PrismaService);
    await prisma.usuario.update({ where: { usuario: "duena2" }, data: { sesionVersion: { increment: 1 } } });
    await sinSesion(app).get("/api/auth/yo").set("Cookie", cookie).expect(401);
    await prisma.usuario.update({ where: { usuario: "duena2" }, data: { sesionVersion: { decrement: 1 } } });
  });
});

describe("Protección CSRF por Origin", () => {
  it("rechaza escrituras sin Origin o de otro origen, aun con sesión", async () => {
    const cookie = cookieDe(await login(USUARIOS.d1))!.split(";")[0];
    const sinOrigen = await sinSesion(app).post("/api/proveedores").set("Cookie", cookie).send({ nombre: "Malicioso" }).expect(403);
    expect(sinOrigen.body.message).toMatch(/origen/);
    await sinSesion(app).post("/api/proveedores").set("Cookie", cookie).set("Origin", "https://otro-sitio.example").send({ nombre: "Malicioso" }).expect(403);
    await sinSesion(app).delete("/api/proveedores/1").set("Cookie", cookie).set("Origin", "null").expect(403);
    // También el login (evita forzar a alguien a entrar con otra cuenta).
    await sinSesion(app).post("/api/auth/login").send(USUARIOS.d1).expect(403);
    // Las lecturas no necesitan Origin.
    await sinSesion(app).get("/api/proveedores").set("Cookie", cookie).expect(200);
  });
});

describe("El responsable sale de la sesión", () => {
  it("lo que mande el cliente en el cuerpo o en ?responsable= se ignora", async () => {
    const prov = (await api(app).post("/api/proveedores").send({ nombre: "Prov seguridad", telefono: "", ciudad: "" }).expect(201)).body;
    // Dueña 2 compra diciendo que es Dueña 1: queda Dueña 2.
    await api(app, "d2").post("/api/compras").send({ proveedorId: prov.id, fecha: "01/12/2026", envio: 0, otrosGastos: 0, responsable: "Dueña 1", items: [{ producto: "Remera seg", categoria: "Remeras", talle: "M", color: "Negro", cantidad: 3, precio: 1000 }] }).expect(201);
    expect((await api(app).get("/api/historial")).body[0]).toMatchObject({ tipo: "Compra", responsable: "Dueña 2" });

    const p = (await api(app).get("/api/productos")).body.find((x: any) => x.nombre === "Remera seg");
    await api(app).put("/api/precios").send({ cambios: [{ productoId: p.id, precio: 5000 }] }).expect(200);
    const venta = (await api(app, "d2").post("/api/ventas").send({ items: [{ varianteId: p.variantes[0].id, cantidad: 1 }], descuento: 0, medioPago: "Efectivo", responsable: "Alguien" }).expect(201)).body;
    expect((await api(app).get("/api/historial")).body[0]).toMatchObject({ tipo: "Venta", responsable: "Dueña 2" });
    expect(venta.pagos[0].responsable).toBe("Dueña 2");

    await api(app).delete(`/api/ventas/${venta.id}?responsable=${encodeURIComponent("Dueña 2")}`).expect(204);
    expect((await api(app).get("/api/historial")).body[0]).toMatchObject({ responsable: "Dueña 1" });
  });
});

describe("Límites en los datos", () => {
  const ventaBase = (extra: object) => ({ items: [{ varianteId: 1, cantidad: 1 }], descuento: 0, medioPago: "Efectivo", ...extra });
  it("rechaza textos demasiado largos", async () => {
    const r = await api(app).post("/api/ventas").send(ventaBase({ nota: "x".repeat(501) })).expect(400);
    expect(r.body.message).toEqual(expect.arrayContaining([expect.stringMatching(/«nota» es demasiado largo/)]));
    await api(app).post("/api/proveedores").send({ nombre: "x".repeat(81) }).expect(400);
  });
  it("rechaza listas con demasiados elementos", async () => {
    const items = Array.from({ length: 201 }, () => ({ producto: "Remera", talle: "M", color: "Negro", cantidad: 1, precio: 1 }));
    const r = await api(app).post("/api/compras").send({ proveedorId: 1, fecha: "01/12/2026", envio: 0, otrosGastos: 0, items }).expect(400);
    expect(r.body.message).toEqual(expect.arrayContaining([expect.stringMatching(/demasiados elementos/)]));
  });
  it("rechaza números fuera de rango", async () => {
    const r = await api(app).post("/api/ventas").send(ventaBase({ descuento: 1e15 })).expect(400);
    expect(r.body.message).toEqual(expect.arrayContaining([expect.stringMatching(/demasiado grande/)]));
    await api(app).post("/api/ventas").send({ ...ventaBase({}), items: [{ varianteId: 99999999999, cantidad: 1 }] }).expect(400);
  });
  it("rechaza un cuerpo de más de 256 KB", async () => {
    await api(app).post("/api/proveedores").set("Content-Type", "application/json").send(JSON.stringify({ nombre: "a", relleno: "x".repeat(300 * 1024) })).expect(413);
  });
});

describe("Encabezados y errores", () => {
  it("helmet: CSP compatible con el front y sin X-Powered-By", async () => {
    const r = await api(app).get("/api/configuracion").expect(200);
    const csp = r.headers["content-security-policy"];
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("style-src 'self' https://fonts.googleapis.com");
    expect(csp).toContain("font-src 'self' https://fonts.gstatic.com");
    expect(csp).toContain("img-src 'self' blob: data:");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(r.headers["x-powered-by"]).toBeUndefined();
    expect(r.headers["x-content-type-options"]).toBe("nosniff");
  });
  it("un error inesperado no muestra detalles internos", async () => {
    const { FiltroErroresGlobal } = await import("../src/comun/filtro-global");
    let enviado: any;
    const res = { headersSent: false, status: () => ({ json: (b: unknown) => (enviado = b) }) };
    const filtro = new FiltroErroresGlobal();
    (filtro as any).log = { error: () => undefined };
    filtro.catch(new Error("relation \"Venta\" does not exist at /home/app/x.ts:10"), { switchToHttp: () => ({ getResponse: () => res }) } as any);
    expect(enviado).toEqual({ statusCode: 500, message: "Ocurrió un error en el servidor. Probá de nuevo en un momento." });
  });
});

describe("Variables de entorno", () => {
  let guardado: NodeJS.ProcessEnv;
  beforeEach(() => { guardado = { ...process.env }; });
  afterEach(() => { process.env = guardado; });
  it("sin JWT_SECRET (o con uno corto) la app no arranca", async () => {
    const { validarEntorno } = await import("../src/auth/entorno");
    delete process.env.JWT_SECRET;
    expect(() => validarEntorno()).toThrow(/JWT_SECRET/);
    process.env.JWT_SECRET = "corto";
    expect(() => validarEntorno()).toThrow(/JWT_SECRET/);
  });
  it("en producción exige FRONT_URL y la cookie es __Host- con Secure", async () => {
    const { validarEntorno } = await import("../src/auth/entorno");
    const { ponerCookie } = await import("../src/auth/sesion");
    process.env.NODE_ENV = "production";
    delete process.env.FRONT_URL;
    expect(() => validarEntorno()).toThrow(/FRONT_URL/);
    let nombre = "", opciones: any = {};
    ponerCookie({ cookie: (n: string, _v: string, o: object) => { nombre = n; opciones = o; } } as any, "token");
    expect(nombre).toBe("__Host-sesion");
    expect(opciones).toMatchObject({ httpOnly: true, sameSite: "strict", secure: true, path: "/", maxAge: 43_200_000 });
  });
  it("sin DATABASE_URL tampoco arranca", async () => {
    const { validarEntorno } = await import("../src/auth/entorno");
    delete process.env.DATABASE_URL;
    expect(() => validarEntorno()).toThrow(/DATABASE_URL/);
  });
});

describe("Errores del cuerpo del pedido", () => {
  it("un JSON mal formado responde 400 sin mostrar el error interno", async () => {
    const r = await api(app).post("/api/proveedores").set("Content-Type", "application/json").send('{"nombre": "a",').expect(400);
    expect(r.body).toEqual({ statusCode: 400, message: "Los datos enviados no son válidos." });
  });
});
