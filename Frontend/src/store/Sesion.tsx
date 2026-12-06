import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "../services/api";
import { avisarSesionPerdida, modoDemo } from "../services/http";
import { limpiarDatosLocales } from "../utils/almacenamiento";
import type { UsuarioSesion } from "../types";

type EstadoSesion = { estado: "cargando" } | { estado: "sin-sesion"; aviso?: string } | { estado: "activa"; usuario: UsuarioSesion };

type Sesion = {
  sesion: EstadoSesion;
  /** Lanza el error del servidor si los datos no son correctos. */
  iniciar: (usuario: string, contrasena: string) => Promise<void>;
  cerrar: () => Promise<void>;
  /** Cambia el nombre con que la persona logueada figura en el sistema. Lanza el error del servidor si no se pudo. */
  cambiarNombre: (nombre: string) => Promise<void>;
};

const Contexto = createContext<Sesion | null>(null);

// En modo demostración no hay servidor ni login: se entra directo.
const DEMO: EstadoSesion = { estado: "activa", usuario: { usuario: "demo", nombre: "Demostración" } };

export function SesionProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<EstadoSesion>(modoDemo ? DEMO : { estado: "cargando" });

  // Al abrir la app se pregunta al servidor si la cookie sigue valiendo.
  useEffect(() => {
    if (modoDemo) return;
    let vigente = true;
    api.yo().then(
      (usuario) => vigente && setSesion({ estado: "activa", usuario }),
      () => vigente && setSesion({ estado: "sin-sesion" }),
    );
    return () => {
      vigente = false;
    };
  }, []);

  // Si cualquier pedido responde 401, se limpia todo y se vuelve al login con un aviso.
  useEffect(() => {
    if (modoDemo) return;
    avisarSesionPerdida(() => {
      limpiarDatosLocales();
      setSesion((s) => (s.estado === "activa" ? { estado: "sin-sesion", aviso: "Tu sesión venció. Volvé a iniciar sesión." } : s.estado === "cargando" ? { estado: "sin-sesion" } : s));
    });
    return () => avisarSesionPerdida(null);
  }, []);

  const iniciar = useCallback(async (usuario: string, contrasena: string) => {
    const u = await api.login(usuario, contrasena);
    limpiarDatosLocales(); // por si quedó algo de otra persona en este equipo
    setSesion({ estado: "activa", usuario: u });
  }, []);

  const cerrar = useCallback(async () => {
    if (modoDemo) return;
    try {
      await api.logout();
    } catch {
      /* aunque el servidor no responda, en este equipo se sale igual */
    }
    limpiarDatosLocales();
    setSesion({ estado: "sin-sesion" });
  }, []);

  const cambiarNombre = useCallback(async (nombre: string) => {
    const u = await api.cambiarMiNombre(nombre);
    setSesion((s) => (s.estado === "activa" ? { estado: "activa", usuario: u } : s));
  }, []);

  return <Contexto.Provider value={{ sesion, iniciar, cerrar, cambiarNombre }}>{children}</Contexto.Provider>;
}

export function useSesion() {
  const c = useContext(Contexto);
  if (!c) throw new Error("useSesion debe usarse dentro de SesionProvider");
  return c;
}

/** La persona logueada (solo dentro de las rutas protegidas). */
export function useUsuario(): UsuarioSesion {
  const { sesion } = useSesion();
  if (sesion.estado !== "activa") throw new Error("useUsuario requiere una sesión activa");
  return sesion.usuario;
}
