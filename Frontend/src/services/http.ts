// Único punto de comunicación con el servidor.
// Con VITE_USE_MOCKS=true solo se pueden LEER datos de ejemplo (src/mocks); ninguna operación se guarda ni se simula.
// La sesión viaja en una cookie HttpOnly que pone el servidor: el front nunca ve ni guarda el token.

export class ErrorApi extends Error {}
/** El servidor respondió 401: no hay sesión o venció. */
export class SesionVencida extends ErrorApi {}

// Mismo origen por defecto: en producción el back sirve el front; en desarrollo Vite redirige /api al back.
const BASE = import.meta.env.VITE_API_URL || "/api";
export const modoDemo = import.meta.env.VITE_USE_MOCKS === "true";

/** Dirección completa de una ruta de la API (las fotos vienen como ruta relativa). */
export const urlApi = (ruta: string) => `${BASE}${ruta}`;

const mocks = import.meta.glob<{ default: unknown }>("../mocks/**/*.json", { eager: true });

type Metodo = "GET" | "POST" | "PUT" | "DELETE";

let alPerderSesion: (() => void) | null = null;
/** Lo registra el contexto de sesión: se llama cuando cualquier pedido responde 401. */
export function avisarSesionPerdida(fn: (() => void) | null) {
  alPerderSesion = fn;
}

export async function pedir<T>(metodo: Metodo, ruta: string, cuerpo?: unknown): Promise<T> {
  if (modoDemo) {
    if (metodo !== "GET") {
      throw new ErrorApi("Modo demostración: el servidor no está conectado, por eso los cambios no se guardan.");
    }
    const dato = mocks[`../mocks/${ruta.split("?")[0].replace(/^\//, "")}.json`];
    if (!dato) throw new ErrorApi(`No hay datos de ejemplo para ${ruta}.`);
    return structuredClone(dato.default) as T;
  }

  let respuesta: Response;
  try {
    respuesta = await fetch(`${BASE}${ruta}`, {
      method: metodo,
      credentials: "include",
      // Un archivo viaja como formulario (el navegador pone el encabezado); lo demás, como JSON.
      headers: cuerpo instanceof FormData ? undefined : { "Content-Type": "application/json" },
      body: cuerpo === undefined ? undefined : cuerpo instanceof FormData ? cuerpo : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ErrorApi("No se pudo conectar con el servidor.");
  }

  // Sin sesión (o vencida): se avisa para volver al login. El login con datos incorrectos también es 401,
  // pero ahí solo se muestra el mensaje.
  if (respuesta.status === 401 && ruta !== "/auth/login") {
    alPerderSesion?.();
    throw new SesionVencida("Tu sesión venció. Volvé a iniciar sesión.");
  }

  if (!respuesta.ok) {
    let mensaje = `El servidor respondió con un error (${respuesta.status}).`;
    try {
      const json = await respuesta.json();
      if (typeof json.message === "string") mensaje = json.message;
      else if (Array.isArray(json.message)) mensaje = json.message.join(" ");
    } catch {
      /* se usa el mensaje por defecto */
    }
    throw new ErrorApi(mensaje);
  }
  return respuesta.status === 204 ? (undefined as T) : ((await respuesta.json()) as T);
}
