import { INestApplication } from "@nestjs/common";
import { api, levantarApp } from "./helpers/app";
import { tipoDeImagen } from "../src/dominio/imagen";

// PNG mínimo válido de 1×1 píxel.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32, 1)]);

describe("Foto de la prenda", () => {
  let app: INestApplication;
  let id: number;
  beforeAll(async () => {
    app = await levantarApp();
    const prov = (await api(app).post("/api/proveedores").send({ nombre: "Proveedor A", telefono: "", ciudad: "Buenos Aires" }).expect(201)).body;
    await api(app).post("/api/compras").send({
      proveedorId: prov.id, fecha: "01/11/2026", envio: 0, otrosGastos: 0, responsable: "Dueña 1",
      items: [{ producto: "Remera lisa", categoria: "Remeras", talle: "M", color: "Negro", cantidad: 5, precio: 5000 }],
    }).expect(201);
    id = (await api(app).get("/api/productos")).body[0]?.id;
  });
  afterAll(async () => { await app.close(); });

  it("el reconocimiento de imágenes mira el contenido, no el nombre", () => {
    expect(tipoDeImagen(PNG)).toBe("image/png");
    expect(tipoDeImagen(JPG)).toBe("image/jpeg");
    expect(tipoDeImagen(Buffer.from("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
    expect(tipoDeImagen(Buffer.from("<script>alert(1)</script>"))).toBeNull();
    expect(tipoDeImagen(new Uint8Array(0))).toBeNull();
  });

  it("sin foto, el producto viene con foto null y la ruta de la foto da 404", async () => {
    const lista = await api(app).get("/api/productos");
    expect(lista.body[0].foto).toBeNull();
    await api(app).get(`/api/productos/${id}/foto`).expect(404);
  });

  it("subir una foto la guarda y se puede descargar tal cual", async () => {
    const r = await api(app).put(`/api/productos/${id}/foto`).attach("foto", PNG, { filename: "a.png", contentType: "image/png" }).expect(200);
    expect(r.body.foto).toMatch(new RegExp(`^/productos/${id}/foto\\?v=\\d+$`));
    const img = await api(app).get(`/api/productos/${id}/foto`).buffer(true).parse((res, cb) => {
      const trozos: Buffer[] = []; res.on("data", (c: Buffer) => trozos.push(c)); res.on("end", () => cb(null, Buffer.concat(trozos)));
    }).expect(200);
    expect(img.headers["content-type"]).toContain("image/png");
    expect(img.headers["cache-control"]).toContain("immutable");
    // Privada: la guarda solo el navegador de quien inició sesión, ningún proxy ni CDN.
    expect(img.headers["cache-control"]).toMatch(/^private\b/);
    expect(img.headers["cache-control"]).not.toContain("public");
    expect(Buffer.compare(img.body, PNG)).toBe(0);
  });

  it("subir otra foto reemplaza a la anterior y cambia la versión de la ruta", async () => {
    const antes = (await api(app).get("/api/productos")).body[0].foto;
    await new Promise((r) => setTimeout(r, 15));
    const r = await api(app).put(`/api/productos/${id}/foto`).attach("foto", JPG, { filename: "b.jpg", contentType: "image/jpeg" }).expect(200);
    expect(r.body.foto).not.toBe(antes);
    const img = await api(app).get(`/api/productos/${id}/foto`).expect(200);
    expect(img.headers["content-type"]).toContain("image/jpeg");
  });

  it("rechaza lo que no es una imagen, aunque se llame .jpg", async () => {
    const r = await api(app).put(`/api/productos/${id}/foto`).attach("foto", Buffer.from("no soy una foto"), { filename: "x.jpg", contentType: "image/jpeg" }).expect(400);
    expect(r.body.message).toMatch(/no es una imagen válida/);
  });

  it("rechaza si no se manda ningún archivo", async () => {
    const r = await api(app).put(`/api/productos/${id}/foto`).expect(400);
    expect(r.body.message).toMatch(/Elegí una imagen/);
  });

  it("rechaza imágenes de más de 4 MB con un mensaje claro", async () => {
    const grande = Buffer.concat([PNG, Buffer.alloc(4 * 1024 * 1024 + 10)]);
    const r = await api(app).put(`/api/productos/${id}/foto`).attach("foto", grande, { filename: "g.png", contentType: "image/png" });
    expect(r.status).toBe(413);
    expect(r.body.message).toMatch(/pesada|4 MB/);
  });

  it("el producto inexistente da 404 y quitar la foto la deja en null", async () => {
    await api(app).put(`/api/productos/99999/foto`).attach("foto", PNG, { filename: "a.png", contentType: "image/png" }).expect(404);
    const r = await api(app).delete(`/api/productos/${id}/foto`).expect(200);
    expect(r.body.foto).toBeNull();
    await api(app).get(`/api/productos/${id}/foto`).expect(404);
  });
});
