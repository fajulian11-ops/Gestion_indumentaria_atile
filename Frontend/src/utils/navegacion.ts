/**
 * Solo se vuelve a una ruta interna: empieza con una sola "/" y no tiene barras invertidas, tabulaciones ni saltos de línea.
 * Así un enlace armado (por ejemplo "/\otro-sitio.com") no puede llevar a otro sitio después del login.
 */
export function destinoSeguro(desde: unknown): string {
  if (typeof desde !== "string" || desde.length > 300) return "/";
  if (!desde.startsWith("/") || desde.startsWith("//") || /[\\\s]/.test(desde)) return "/";
  return desde;
}
