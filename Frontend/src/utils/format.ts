const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const dos = (n: number) => String(n).padStart(2, "0");

export const pesos = (n: number) => `${n < 0 ? "− " : ""}$ ${miles.format(Math.abs(n))}`;
export const unidades = (n: number) => `${miles.format(n)} u.`;
export const porcentaje = (parte: number, total: number) => (total > 0 ? Math.round((parte / total) * 100) : 0);

/** Convierte lo que escribe la usuaria ("14.000", "$ 14000") en un número entero. NaN si no hay dígitos. */
export const aEntero = (texto: string) => parseInt(texto.replace(/\D/g, ""), 10);

/** Número entero con signo: acepta "-1", "−1" o "+3". NaN si no es válido. */
export const aEnteroConSigno = (t: string) => parseInt(t.replace("−", "-").replace(/[^\d-]/g, ""), 10);

/** Fecha de hoy como valor inicial de un formulario (dd/mm/aaaa). La fecha definitiva la registra el servidor. */
export const hoy = () => {
  const d = new Date();
  return `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()}`;
};

/** Hoy como "aaaa-mm-dd", el formato del selector de fecha del navegador. */
export const hoyISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
};

/** "2026-10-10" → "10/10/2026". */
export const isoAFecha = (iso: string) => iso.split("-").reverse().join("/");

/** "2026-10-10" → "octubre de 2026". */
export const mesDeFecha = (iso: string) => {
  const [anio, mes] = iso.split("-").map(Number);
  return new Date(anio, mes - 1, 1).toLocaleDateString("es-AR", { month: "long", year: "numeric" });
};

export const fechaValida = (t: string) => /^\d{2}\/\d{2}\/\d{4}$/.test(t);

/** Para buscar sin importar mayúsculas ni tildes. */
export const normalizar = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Clave para comparar nombres como lo hace el servidor: sin mayúsculas, sin tildes y sin ningún espacio. */
export const claveNombre = (t: string) => normalizar(t).replace(/\s+/g, "");
export const mismoNombre = (a: string, b: string) => claveNombre(a) === claveNombre(b);
/** Nombre para guardar: sin espacios en las puntas y uno solo entre palabras. */
export const limpiarNombre = (t: string) => t.trim().replace(/\s+/g, " ");

/** Cuántas letras hay que cambiar, agregar o quitar para pasar de un texto al otro. */
const distancia = (a: string, b: string) => {
  let previa = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const fila = [i];
    for (let j = 1; j <= b.length; j++) fila[j] = Math.min(previa[j] + 1, fila[j - 1] + 1, previa[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    previa = fila;
  }
  return previa[b.length];
};

/** Nombres de la lista que se parecen al escrito (un error de tipeo, una letra de más o de menos,
 *  o uno que contiene al otro), ordenados del más parecido al menos. No incluye el idéntico. */
export function nombresParecidos(nombre: string, lista: string[], maximo = 3) {
  const a = claveNombre(nombre);
  if (a.length < 3) return [];
  return lista
    .map((n) => {
      const b = claveNombre(n);
      if (b === a) return null;
      const d = distancia(a, b);
      const largo = Math.max(a.length, b.length);
      const corto = Math.min(a.length, b.length);
      const contiene = (a.includes(b) || b.includes(a)) && corto / largo >= 0.6;
      return d <= Math.max(1, Math.floor(largo * 0.25)) || contiene ? { n, d } : null;
    })
    .filter((x): x is { n: string; d: number } => x !== null)
    .sort((x, y) => x.d - y.d)
    .slice(0, maximo)
    .map((x) => x.n);
}

export const mensajeError = (e: unknown) => (e instanceof Error ? e.message : "Ocurrió un error inesperado.");

export const millones = (n: number) => `$ ${(n / 1_000_000).toFixed(1).replace(".", ",")} M`;
