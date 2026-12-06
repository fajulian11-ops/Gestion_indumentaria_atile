import * as argon2 from "argon2";

/** Solo se exige un largo mínimo: sin reglas de mayúsculas ni símbolos (una frase larga es más segura y fácil de recordar). */
export const MIN_CLAVE = 12;
export const MAX_CLAVE = 200;
/** Usuario para entrar: minúsculas, números, punto, guion o guion bajo, de 3 a 30 caracteres. */
export const PATRON_USUARIO = /^[a-z0-9._-]{3,30}$/;
export const normalizarUsuario = (u: string) => u.trim().toLowerCase();

/** argon2id con 64 MiB de memoria y 3 pasadas (por encima del mínimo que recomienda OWASP: 19 MiB y 2 pasadas). */
export const OPCIONES_ARGON = { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 } as const;
export const hashClave = (clave: string) => argon2.hash(clave, OPCIONES_ARGON);
export const verificarClave = async (hash: string, clave: string) => {
  try {
    return await argon2.verify(hash, clave);
  } catch {
    return false;
  }
};
