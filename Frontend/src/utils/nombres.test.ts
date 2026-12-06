import { describe, expect, it } from "vitest";
import { mismoNombre, nombresParecidos } from "./format";

describe("nombres de prendas", () => {
  it("mayúsculas, tildes y espacios no cuentan", () => {
    expect(mismoNombre("remeraBasiCa", "Remera básica")).toBe(true);
    expect(mismoNombre(" Remera  basica ", "REMERA BASICA")).toBe(true);
    expect(mismoNombre("Remera basica", "Remera lisa")).toBe(false);
  });
  it("sugiere las parecidas y no la idéntica", () => {
    const lista = ["remeraBasiCa", "Remera lisa", "Jean recto", "Campera liviana"];
    expect(nombresParecidos("Remera basic", lista)).toEqual(["remeraBasiCa"]);
    expect(nombresParecidos("Remra lisa", lista)).toEqual(["Remera lisa"]);
    expect(nombresParecidos("Jean rectos", lista)).toEqual(["Jean recto"]);
    expect(nombresParecidos("Remera basica", lista)).toEqual([]);
    expect(nombresParecidos("Vestido", lista)).toEqual([]);
  });
});
