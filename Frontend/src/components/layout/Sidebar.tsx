import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useDatos } from "../../store/DatosContext";
import { useVentaEnCurso } from "../../store/VentaEnCurso";
import MenuUsuario from "./MenuUsuario";
import {
  BarChart3,
  History,
  LayoutDashboard,
  PackageCheck,
  Receipt,
  Shirt,
  ShoppingCart,
  Menu,
  Tag,
  X,
  type LucideIcon,
} from "lucide-react";

type Item = { to: string; label: string; icon: LucideIcon; /** Número que se muestra al lado (por ejemplo, bolsas esperando). */ aviso?: number; avisoTexto?: string };

const principal: Item[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/productos", label: "Productos", icon: Shirt },
  { to: "/compras", label: "Compras y proveedores", icon: ShoppingCart },
  { to: "/costos", label: "Costos y precios", icon: Tag },
  { to: "/ventas", label: "Ventas", icon: Receipt },
  { to: "/retiros", label: "Retiros y envíos", icon: PackageCheck },
  { to: "/reportes", label: "Reportes", icon: BarChart3 },
  { to: "/historial", label: "Historial", icon: History },
];

function Enlace({ to, label, icon: Icon, aviso, avisoTexto }: Item) {
  return (
    <NavLink
      to={to}
      end={to === "/"}
      className={({ isActive }) =>
        `flex min-h-11 items-center gap-3 whitespace-nowrap rounded-[10px] px-3 text-sm font-medium ${
          isActive ? "bg-bordo text-white" : "text-marfil hover:bg-tinta-suave"
        }`
      }
    >
      <Icon size={20} strokeWidth={1.7} aria-hidden="true" />
      {label}
      {aviso ? (
        <span className="ml-auto grid min-w-5.5 place-items-center rounded-full bg-rosa px-1.5 text-xs font-bold text-tinta" title={avisoTexto}>
          <span aria-hidden="true">{aviso}</span>
          <span className="sr-only">{avisoTexto}</span>
        </span>
      ) : null}
    </NavLink>
  );
}

export default function Sidebar() {
  const { ventas, envios } = useDatos();
  const { unidades } = useVentaEnCurso();
  const bolsas = ventas.filter((v) => v.retiroPendiente).length;
  const porEnviar = envios.filter((e) => e.estado === "Pendiente").length;
  const textoRetiros = [bolsas ? `${bolsas} ${bolsas === 1 ? "bolsa esperando" : "bolsas esperando"}` : "", porEnviar ? `${porEnviar} ${porEnviar === 1 ? "envío pendiente" : "envíos pendientes"}` : ""].filter(Boolean).join(" y ");
  // Avisos en el menú: la venta que quedó a medias, y las bolsas que esperan en el local más los envíos pendientes.
  const items = principal.map((i) =>
    i.to === "/ventas" ? { ...i, aviso: unidades, avisoTexto: `${unidades} prendas en la venta en curso` } : i.to === "/retiros" ? { ...i, aviso: bolsas + porEnviar, avisoTexto: textoRetiros } : i,
  );
  // En el celular el menú se abre con el botón hamburguesa y se cierra al elegir una sección,
  // con la tecla Escape o tocando afuera. Desde tablet en adelante queda fijo a la izquierda.
  const { pathname } = useLocation();
  const [abierto, setAbierto] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const actual = [...items, { to: "/configuracion", label: "Configuración" }].find((i) => (i.to === "/" ? pathname === "/" : pathname.startsWith(i.to)))?.label ?? "";
  const totalAvisos = items.reduce((n, i) => n + (i.aviso ?? 0), 0);

  useEffect(() => setAbierto(false), [pathname]);
  useEffect(() => {
    if (!abierto) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.querySelector<HTMLElement>("a, button")?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAbierto(false);
        boton.current?.focus();
      }
    };
    // Si la pantalla se agranda con el menú abierto, se cierra solo.
    const ancho = window.matchMedia("(min-width: 768px)");
    const cambio = () => ancho.matches && setAbierto(false);
    document.addEventListener("keydown", tecla);
    ancho.addEventListener("change", cambio);
    return () => {
      document.body.style.overflow = anterior;
      document.removeEventListener("keydown", tecla);
      ancho.removeEventListener("change", cambio);
    };
  }, [abierto]);

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 bg-tinta px-3 text-white md:hidden">
        <button
          ref={boton}
          type="button"
          onClick={() => setAbierto(true)}
          aria-label="Abrir menú"
          aria-expanded={abierto}
          aria-controls="menu-principal"
          className="relative grid size-11 place-items-center rounded-[10px] hover:bg-tinta-suave"
        >
          <Menu size={24} strokeWidth={1.8} aria-hidden="true" />
          {totalAvisos > 0 && <span className="absolute right-1.5 top-1.5 size-2.5 rounded-full bg-rosa" aria-hidden="true" />}
        </button>
        <span className="truncate text-base font-semibold">{actual}</span>
      </header>

      <div
        aria-hidden="true"
        onClick={() => setAbierto(false)}
        className={`fixed inset-0 z-40 bg-black/45 transition-opacity md:hidden ${abierto ? "opacity-100" : "pointer-events-none opacity-0"}`}
      />

      <aside
        ref={panel}
        id="menu-principal"
        aria-label="Menú principal"
        className={`fixed inset-y-0 left-0 z-50 flex w-[min(18rem,85vw)] flex-col gap-1.5 overflow-y-auto bg-tinta px-4 py-5 shadow-2xl transition-[transform,visibility] duration-200 max-md:pb-[max(1.25rem,env(safe-area-inset-bottom))] md:visible md:sticky md:top-0 md:z-20 md:h-screen md:w-62 md:translate-x-0 md:self-start md:overflow-x-hidden md:py-7 md:shadow-none md:transition-none ${
          abierto ? "visible translate-x-0" : "invisible -translate-x-full"
        }`}
      >
        <div className="flex items-start justify-between gap-2 px-3 pb-5 pt-1">
          <div className="font-serif text-[19px] leading-tight text-white">
            Gestión de
            <br />
            indumentaria
          </div>
          <button
            type="button"
            onClick={() => {
              setAbierto(false);
              boton.current?.focus();
            }}
            aria-label="Cerrar menú"
            className="-mr-2 -mt-1 grid size-10 place-items-center rounded-[10px] text-marfil hover:bg-tinta-suave md:hidden"
          >
            <X size={22} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>

        <nav className="flex flex-col gap-1.5">
          {items.map((i) => (
            <Enlace key={i.to} {...i} />
          ))}
        </nav>

        <div className="min-h-4 flex-1" />

        <MenuUsuario />
      </aside>
    </>
  );
}
