// Variables de entorno de seguridad. Si falta algo imprescindible, la app no arranca (mejor que arrancar insegura).

export const esProduccion = () => process.env.NODE_ENV === "production";

/** Secreto para firmar las sesiones. Obligatorio y de al menos 32 caracteres. */
export function secretoJwt(): string {
  const s = process.env.JWT_SECRET ?? "";
  if (s.length < 32) throw new Error("Falta JWT_SECRET (o tiene menos de 32 caracteres). Generá uno con: node -e \"console.log(require('crypto').randomBytes(48).toString('base64url'))\"");
  return s;
}

/** Orígenes desde los que se aceptan escrituras (y CORS en desarrollo). FRONT_URL admite varios separados por coma. */
export function origenesPermitidos(): string[] {
  const crudo = process.env.FRONT_URL ?? (esProduccion() ? "" : "http://localhost:5173");
  if (!crudo.trim()) throw new Error("Falta FRONT_URL: en producción es la dirección pública del sistema (por ejemplo https://gestion.tunegocio.com).");
  return crudo.split(",").map((o) => {
    try {
      return new URL(o.trim()).origin;
    } catch {
      throw new Error(`FRONT_URL no es una dirección válida: «${o.trim()}».`);
    }
  });
}

/** Valor para `trust proxy` de Express (detrás de Nginx o Cloudflare la IP real viene en X-Forwarded-For). */
export function confianzaProxy(): boolean | number | string {
  const v = (process.env.TRUST_PROXY ?? "").trim();
  if (!v || v === "false") return false;
  if (v === "true") return true;
  return /^\d+$/.test(v) ? Number(v) : v; // número de saltos, o "loopback", una IP o una subred
}

/** Revisa todo al arrancar, así el error aparece enseguida y no en el primer pedido. */
export function validarEntorno() {
  if (!process.env.DATABASE_URL) throw new Error("Falta DATABASE_URL (la conexión a PostgreSQL).");
  secretoJwt();
  origenesPermitidos();
}
