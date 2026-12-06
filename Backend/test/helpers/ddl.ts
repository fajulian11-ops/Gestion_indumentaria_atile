// Arma el SQL de las tablas a partir de prisma/schema.prisma, para crear una base de pruebas sin depender de
// `prisma migrate` (que necesita descargar su motor). En un entorno normal se usa `npx prisma migrate dev`.
import { readFileSync } from "node:fs";

const ESCALARES: Record<string, string> = { Int: "INTEGER", String: "TEXT", Boolean: "BOOLEAN", DateTime: "TIMESTAMP(3)", Decimal: "DECIMAL(65,30)", Bytes: "BYTEA" };

/** Contenido de @default(...) respetando paréntesis anidados (autoincrement(), now()). */
function valorPorDefecto(resto: string): string | null {
  const inicio = resto.indexOf("@default(");
  if (inicio < 0) return null;
  let nivel = 0;
  for (let i = inicio + 8; i < resto.length; i++) {
    if (resto[i] === "(") nivel++;
    if (resto[i] === ")" && --nivel === 0) return resto.slice(inicio + 9, i);
  }
  return null;
}

export function generarDDL(ruta = "prisma/schema.prisma"): string {
  const schema = readFileSync(ruta, "utf8");
  const enums = [...schema.matchAll(/^enum (\w+) \{\n([\s\S]*?)^\}/gm)].map((m) => ({ nombre: m[1], valores: m[2].split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("//")) }));
  const modelos = [...schema.matchAll(/^model (\w+) \{\n([\s\S]*?)^\}/gm)].map((m) => ({ nombre: m[1], lineas: m[2].split("\n").map((l) => l.replace(/\s*\/\/.*$/, "").trim()).filter(Boolean) }));
  const nombresModelo = new Set(modelos.map((m) => m.nombre));
  const nombresEnum = new Set(enums.map((e) => e.nombre));
  const salida: string[] = enums.map((e) => `CREATE TYPE "${e.nombre}" AS ENUM (${e.valores.map((v) => `'${v}'`).join(", ")});`);
  const claves: string[] = [];

  for (const m of modelos) {
    const columnas: string[] = [];
    const uniques: string[] = [];
    for (const l of m.lineas) {
      if (l.startsWith("@@unique")) {
        const campos = /\[(.*?)\]/.exec(l)![1].split(",").map((c) => `"${c.trim()}"`);
        uniques.push(`UNIQUE (${campos.join(", ")})`);
        continue;
      }
      if (l.startsWith("@@")) continue;
      const f = /^(\w+)\s+(\w+)(\[\])?(\?)?(.*)$/.exec(l);
      if (!f) continue;
      const [, nombre, tipo, lista, opcional, resto] = f;
      if (lista) continue;
      if (nombresModelo.has(tipo)) {
        const rel = /@relation\(fields: \[(\w+)\], references: \[(\w+)\](?:, onDelete: (\w+))?\)/.exec(resto);
        if (rel) {
          const accion = rel[3] === "Cascade" ? "CASCADE" : rel[3] === "SetNull" || opcional ? "SET NULL" : "RESTRICT";
          claves.push(`ALTER TABLE "${m.nombre}" ADD FOREIGN KEY ("${rel[1]}") REFERENCES "${tipo}"("${rel[2]}") ON DELETE ${accion};`);
        }
        continue;
      }
      let sql = nombresEnum.has(tipo) ? `"${tipo}"` : ESCALARES[tipo];
      const decimal = /@db\.Decimal\((\d+), ?(\d+)\)/.exec(resto);
      if (decimal) sql = `DECIMAL(${decimal[1]},${decimal[2]})`;
      if (/@db\.Date/.test(resto)) sql = "DATE";
      const esId = /@id/.test(resto);
      if (esId && /autoincrement\(\)/.test(resto)) sql = "SERIAL";
      let col = `"${nombre}" ${sql}`;
      if (esId) col += " PRIMARY KEY";
      else if (!opcional) col += " NOT NULL";
      const def = valorPorDefecto(resto);
      if (def && def !== "autoincrement()") {
        // Un valor de enum (@default(PENDIENTE)) va entre comillas simples, como un texto.
        const valor = def === "now()" ? "CURRENT_TIMESTAMP" : def.startsWith('"') ? `'${def.slice(1, -1)}'` : nombresEnum.has(tipo) ? `'${def}'` : def;
        col += ` DEFAULT ${valor}`;
      }
      if (/@unique/.test(resto)) col += " UNIQUE";
      columnas.push(col);
    }
    salida.push(`CREATE TABLE "${m.nombre}" (\n  ${[...columnas, ...uniques].join(",\n  ")}\n);`);
  }
  return [...salida, ...claves].join("\n");
}
