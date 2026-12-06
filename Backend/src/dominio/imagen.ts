/** Tipos de imagen que se aceptan como foto de una prenda y su tamaño máximo. */
export const MAX_FOTO_BYTES = 4 * 1024 * 1024;

/** Reconoce JPG, PNG y WebP por el contenido del archivo (no por lo que diga su nombre). Devuelve el tipo MIME o null. */
export function tipoDeImagen(b: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((x, i) => b[i] === x)) return "image/png";
  if (b.length >= 12 && String.fromCharCode(...b.subarray(0, 4)) === "RIFF" && String.fromCharCode(...b.subarray(8, 12)) === "WEBP") return "image/webp";
  return null;
}
