import Chip from "../ui/Chip";
import Foto from "../ui/Foto";
import Vacio from "../ui/Vacio";
import { TextField } from "../ui/Field";
import { useDatos } from "../../store/DatosContext";
import { useFiltro } from "../../hooks/useFiltro";
import { normalizar, pesos } from "../../utils/format";
import { ordenarProductos } from "../../utils/orden";
import type { Producto, Variante } from "../../types";

type Props = {
  /** Prendas que se pueden vender (activas y con precio). */
  productos: Producto[];
  seleccionadoId: number | null;
  /** Unidades que quedan de una variante, ya descontado lo que está en la venta. */
  disponible: (v: Variante) => number;
  onElegir: (p: Producto) => void;
  autoFocus?: boolean;
};

const SIN_BUSQUEDA = 12; // prendas que se muestran antes de escribir (las de más movimiento)
const MAXIMO = 24; // resultados que se muestran al buscar

// Paso 1: buscador en tiempo real. Filtra mientras se escribe por nombre, código o categoría.
export default function PrendaSearch({ productos, seleccionadoId, disponible, onElegir, autoFocus }: Props) {
  const { config } = useDatos();
  const [busqueda, setBusqueda] = useFiltro("ventas.buscarPrenda", "");
  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
  const texto = (p: Producto) => normalizar(`${p.nombre} ${p.codigo} ${p.categoria}`);
  const coinciden = ordenarProductos(palabras.length ? productos.filter((p) => palabras.every((w) => texto(p).includes(w))) : productos, "Últimas ventas");
  const visibles = coinciden.slice(0, palabras.length ? MAXIMO : SIN_BUSQUEDA);

  const resumen = !palabras.length
    ? productos.length <= SIN_BUSQUEDA
      ? `${productos.length} ${productos.length === 1 ? "prenda para vender" : "prendas para vender"}, las de más movimiento primero. Escribí para filtrar.`
      : `Se muestran las ${visibles.length} prendas con más movimiento. Escribí para buscar entre las ${productos.length}.`
    : coinciden.length === 0
      ? "No hay prendas con esa búsqueda."
      : coinciden.length > MAXIMO
        ? `Se muestran ${MAXIMO} de ${coinciden.length} prendas. Escribí más para acotar.`
        : `${coinciden.length} ${coinciden.length === 1 ? "prenda encontrada" : "prendas encontradas"}.`;

  return (
    <div>
      <TextField
        etiqueta="Buscar prenda"
        type="search"
        placeholder="Nombre, código o categoría"
        autoFocus={autoFocus}
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
      />
      <p role="status" className="mb-3 mt-2 text-xs text-apagado">{resumen}</p>

      {productos.length === 0 ? (
        <Vacio>No hay prendas para vender. Cargá una compra y definí su precio en Costos y precios.</Vacio>
      ) : (
        <section aria-label="Prendas encontradas" className="grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(min(150px,100%),1fr))] sm:gap-3">
          {visibles.map((p) => {
            const quedan = p.variantes.reduce((s, v) => s + disponible(v), 0);
            const bajo = quedan > 0 && quedan <= config.stockMinimo;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={p.id === seleccionadoId}
                aria-label={`${p.nombre}, código ${p.codigo}, ${pesos(p.precio)}, ${quedan} disponibles`}
                disabled={quedan === 0}
                onClick={() => onElegir(p)}
                className={`flex cursor-pointer flex-col gap-2 rounded-2xl border bg-white p-2.5 text-left disabled:cursor-not-allowed disabled:opacity-55 ${
                  p.id === seleccionadoId ? "border-bordo ring-2 ring-[#e8cbd5]" : "border-borde enabled:hover:border-rosa"
                }`}
              >
                <Foto src={p.foto} className="h-24 w-full" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold leading-snug">{p.nombre}</div>
                  <div className="mt-0.5 truncate text-xs text-apagado">{p.codigo} · {p.categoria}</div>
                </div>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <span className="text-sm font-bold">{pesos(p.precio)}</span>
                  {quedan === 0 ? <Chip tipo="error">Sin stock</Chip> : bajo ? <Chip tipo="aviso">Quedan {quedan}</Chip> : <span className="text-xs text-apagado">Stock {quedan}</span>}
                </div>
              </button>
            );
          })}
        </section>
      )}
    </div>
  );
}
