import { afterEach, describe, expect, it, vi } from "vitest";
import { destinoSeguro } from "./navegacion";
import { limpiarDatosLocales } from "./almacenamiento";

describe("destino después del login", () => {
  it("acepta rutas internas", () => {
    expect(destinoSeguro("/ventas")).toBe("/ventas");
    expect(destinoSeguro("/compras/lotes?x=1")).toBe("/compras/lotes?x=1");
  });
  it("rechaza todo lo que podría llevar a otro sitio", () => {
    for (const malo of ["//otro.com", "/\\otro.com", "https://otro.com", "/\totro", "javascript:alert(1)", "", undefined, 3, "/" + "a".repeat(400)]) {
      expect(destinoSeguro(malo)).toBe("/");
    }
  });
});

describe("al cerrar sesión", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("se borra la venta en curso, los borradores y los filtros", () => {
    const local = new Map([["venta-en-curso", "{}"], ["compra-borrador", "{}"]]);
    const sesion = new Map([["filtro:ventas", "Hoy"]]);
    const falso = (m: Map<string, string>) => ({ clear: () => m.clear() });
    vi.stubGlobal("localStorage", falso(local));
    vi.stubGlobal("sessionStorage", falso(sesion));
    limpiarDatosLocales();
    expect(local.size).toBe(0);
    expect(sesion.size).toBe(0);
  });
});
