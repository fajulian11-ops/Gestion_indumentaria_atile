import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { cobroInicial, subtotalDe, type DatosCobro, type LineaVista } from "../components/ventas/cobro";
import { useDatos } from "./DatosContext";

// La venta que se está armando vive acá, no en la pantalla de Ventas: así no se pierde al ir a otra sección.
// Se vacía solo al quitar las prendas a mano, con «Limpiar venta» o al confirmar la venta.
// Se guarda solo lo que se escribió (qué prenda, cuántas, y los datos del cobro); precios y stock se leen siempre del catálogo actual.

type Renglon = { varianteId: number; cantidad: number };
type Estado = { items: Renglon[]; datos: DatosCobro };

const CLAVE = "venta-en-curso";
const vacio = (): Estado => ({ items: [], datos: cobroInicial() });

function leer(): Estado {
  try {
    const crudo = localStorage.getItem(CLAVE);
    if (!crudo) return vacio();
    const j = JSON.parse(crudo) as Partial<Estado>;
    const items = Array.isArray(j.items) ? j.items.filter((i) => Number.isInteger(i?.varianteId) && Number.isInteger(i?.cantidad) && i.cantidad > 0) : [];
    return { items, datos: { ...cobroInicial(), ...(typeof j.datos === "object" && j.datos ? j.datos : {}) } };
  } catch {
    return vacio();
  }
}

type Valor = {
  lineas: LineaVista[];
  datos: DatosCobro;
  subtotal: number;
  /** Prendas (unidades) en la venta, para el aviso del menú. */
  unidades: number;
  enCarrito: (varianteId: number) => number;
  agregar: (varianteId: number, cantidad: number) => void;
  cambiarCantidad: (varianteId: number, cantidad: number) => void;
  quitar: (varianteId: number) => void;
  cambiarDatos: (cambios: Partial<DatosCobro>) => void;
  /** Vacía todo: prendas y datos del cobro. */
  limpiar: () => void;
};

const Contexto = createContext<Valor | null>(null);

export function VentaEnCursoProvider({ children }: { children: ReactNode }) {
  const { productos, cargandoInicial, errorCarga } = useDatos();
  const [estado, setEstado] = useState<Estado>(leer);

  useEffect(() => {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(estado));
    } catch {
      /* sin almacenamiento: la venta sigue viviendo mientras la página esté abierta */
    }
  }, [estado]);

  const porVariante = useMemo(() => {
    const m = new Map<number, { p: (typeof productos)[number]; v: (typeof productos)[number]["variantes"][number] }>();
    for (const p of productos) for (const v of p.variantes) m.set(v.id, { p, v });
    return m;
  }, [productos]);

  const lineas = useMemo<LineaVista[]>(
    () =>
      estado.items.flatMap((i) => {
        const f = porVariante.get(i.varianteId);
        return f ? [{ varianteId: i.varianteId, producto: f.p.nombre, codigo: f.p.codigo, talle: f.v.talle, color: f.v.color, hex: f.v.hex, precio: f.p.precio, cantidad: i.cantidad, max: f.v.stock }] : [];
      }),
    [estado.items, porVariante],
  );

  // Una prenda que ya no existe (se borró del catálogo) no puede quedar en la venta. Solo se revisa con el catálogo bien cargado:
  // si el servidor no responde, la venta se conserva intacta.
  useEffect(() => {
    if (cargandoInicial || errorCarga || productos.length === 0) return;
    setEstado((e) => (e.items.some((i) => !porVariante.has(i.varianteId)) ? { ...e, items: e.items.filter((i) => porVariante.has(i.varianteId)) } : e));
  }, [cargandoInicial, errorCarga, productos.length, porVariante]);

  const enCarrito = useCallback((id: number) => estado.items.find((i) => i.varianteId === id)?.cantidad ?? 0, [estado.items]);

  const valor: Valor = {
    lineas,
    datos: estado.datos,
    subtotal: subtotalDe(lineas),
    unidades: lineas.reduce((s, l) => s + l.cantidad, 0),
    enCarrito,
    agregar: (varianteId, cantidad) =>
      setEstado((e) =>
        e.items.some((i) => i.varianteId === varianteId)
          ? { ...e, items: e.items.map((i) => (i.varianteId === varianteId ? { ...i, cantidad: i.cantidad + cantidad } : i)) }
          : { ...e, items: [...e.items, { varianteId, cantidad }] },
      ),
    cambiarCantidad: (varianteId, cantidad) => setEstado((e) => ({ ...e, items: e.items.map((i) => (i.varianteId === varianteId ? { ...i, cantidad } : i)) })),
    quitar: (varianteId) => setEstado((e) => ({ ...e, items: e.items.filter((i) => i.varianteId !== varianteId) })),
    cambiarDatos: (cambios) => setEstado((e) => ({ ...e, datos: { ...e.datos, ...cambios } })),
    limpiar: () => setEstado(vacio()),
  };

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useVentaEnCurso() {
  const c = useContext(Contexto);
  if (!c) throw new Error("useVentaEnCurso debe usarse dentro de VentaEnCursoProvider");
  return c;
}
