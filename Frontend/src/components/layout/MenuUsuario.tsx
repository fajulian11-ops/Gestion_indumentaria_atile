import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { ChevronUp, LogOut, Settings } from "lucide-react";
import { useSesion, useUsuario } from "../../store/Sesion";
import { modoDemo } from "../../services/http";

const opcion = "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-[10px] px-3 text-sm font-medium text-left";

// La foto (inicial) y el nombre de la persona logueada, al pie del menú. Al tocarla se despliega su menú:
// Configuración y Cerrar sesión. Se cierra al elegir una opción, con Escape o tocando afuera.
export default function MenuUsuario() {
  const yo = useUsuario();
  const { cerrar } = useSesion();
  const { pathname } = useLocation();
  const [abierto, setAbierto] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const idMenu = useId();
  const enConfiguracion = pathname.startsWith("/configuracion");
  const inicial = yo.nombre.trim().charAt(0).toUpperCase() || "?";

  useEffect(() => setAbierto(false), [pathname]);
  useEffect(() => {
    if (!abierto) return;
    caja.current?.querySelector<HTMLElement>("[role=menu] a, [role=menu] button")?.focus();
    const afuera = (e: PointerEvent) => {
      if (!caja.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener("pointerdown", afuera);
    return () => document.removeEventListener("pointerdown", afuera);
  }, [abierto]);

  // Escape cierra solo este menú (no el menú lateral del celular) y devuelve el foco a la foto.
  const tecla = (e: KeyboardEvent) => {
    if (e.key === "Escape" && abierto) {
      e.stopPropagation();
      setAbierto(false);
      boton.current?.focus();
    }
  };

  return (
    <div ref={caja} className="relative mt-3 border-t border-tinta-suave pt-3" onKeyDown={tecla}>
      {abierto && (
        <div id={idMenu} role="menu" aria-label="Menú de tu cuenta" className="absolute inset-x-0 bottom-full mb-2 rounded-[12px] border border-tinta-suave bg-[#2b2522] p-1.5 shadow-xl">
          <NavLink
            to="/configuracion"
            role="menuitem"
            className={({ isActive }) => `${opcion} ${isActive ? "bg-bordo text-white" : "text-marfil hover:bg-tinta-suave"}`}
          >
            <Settings size={20} strokeWidth={1.7} aria-hidden="true" />
            Configuración
          </NavLink>
          {!modoDemo && (
            <button
              type="button"
              role="menuitem"
              disabled={saliendo}
              onClick={() => {
                setSaliendo(true);
                void cerrar();
              }}
              className={`${opcion} text-marfil hover:bg-tinta-suave disabled:opacity-60`}
            >
              <LogOut size={20} strokeWidth={1.7} aria-hidden="true" />
              {saliendo ? "Cerrando sesión…" : "Cerrar sesión"}
            </button>
          )}
        </div>
      )}

      <button
        ref={boton}
        type="button"
        onClick={() => setAbierto((a) => !a)}
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-controls={abierto ? idMenu : undefined}
        aria-label={`Menú de ${yo.nombre}: configuración y cerrar sesión`}
        title={`Usuario: ${yo.usuario}`}
        className={`flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-[10px] px-3 py-1.5 text-left ${abierto || enConfiguracion ? "bg-tinta-suave" : "hover:bg-tinta-suave"}`}
      >
        <span className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold ${enConfiguracion ? "bg-bordo text-white" : "bg-rosa text-tinta"}`} aria-hidden="true">
          {inicial}
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-sm font-semibold text-white">{yo.nombre}</span>
          <span className="block truncate text-xs text-marfil/70">{modoDemo ? "sin servidor" : `@${yo.usuario}`}</span>
        </span>
        <ChevronUp size={18} strokeWidth={1.8} aria-hidden="true" className={`shrink-0 text-marfil/70 transition-transform ${abierto ? "" : "rotate-180"}`} />
      </button>
    </div>
  );
}
