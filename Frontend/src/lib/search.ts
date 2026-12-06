import { normalize } from './format';

// "pantalones" también encuentra "Pantalón": se prueba la palabra tal cual y sin la "s" / "es" final.
const stems = (t: string): string[] => {
  const out = [t];
  if (t.length > 3 && t.endsWith('es')) out.push(t.slice(0, -2));
  if (t.length > 2 && t.endsWith('s')) out.push(t.slice(0, -1));
  return out;
};

// Todas las palabras buscadas tienen que aparecer en el texto (sin importar tildes ni mayúsculas).
// Las palabras muy cortas (talles como "M" o "S") tienen que coincidir con una palabra entera.
export function matchesQuery(query: string, text: string): boolean {
  const words = normalize(text).split(/\s+/).filter(Boolean);
  return normalize(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((tok) => stems(tok).some((st) => (st.length <= 2 ? words.includes(st) : words.some((w) => w.includes(st)))));
}

// Talles: XS, S, M, L, XL, Talle Único, Talle 1, 2, 3 en su orden; los talles viejos que no están en la lista
// (XXL, 38, 40...) van después: números de menor a mayor y el resto alfabético.
const ORDER = ['xxs', 'xs', 's', 'm', 'l', 'xl', 'xxl', 'xxxl', 'talle unico', 'unico', 'u', 'talle 1', 'talle 2', 'talle 3'];
export function compareSizes(a: string, b: string): number {
  const x = normalize(a), y = normalize(b);
  const ix = ORDER.indexOf(x), iy = ORDER.indexOf(y);
  if (ix >= 0 && iy >= 0) return ix - iy;
  if (ix >= 0) return -1;
  if (iy >= 0) return 1;
  const nx = Number(x), ny = Number(y);
  if (!Number.isNaN(nx) && !Number.isNaN(ny)) return nx - ny;
  return x.localeCompare(y);
}
