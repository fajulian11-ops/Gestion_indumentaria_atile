import { useEffect, useMemo, useState } from "react";
import Aviso from "../ui/Aviso";
import Button from "../ui/Button";
import Cantidad from "../ui/Cantidad";
import ColorDot from "../ui/ColorDot";
import Foto from "../ui/Foto";
import Vacio from "../ui/Vacio";
import { useDatos } from "../../store/DatosContext";
import { pesos } from "../../utils/format";
import type { Producto, Variante } from "../../types";

type Props = {
  producto: Producto | null;
  disponible: (v: Variante) => number;
  onAgregar: (varianteId: number, cantidad: number) => void;
  /** Texto del botón (por defecto «Agregar a la venta»; en la venta nueva es «Siguiente»). */
  textoAgregar?: string;
  /** Muestra solo los talles y colores que tienen stock disponible. */
  soloDisponibles?: boolean;
};

const opcion = "flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-[10px] border px-3.5 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-45";
const activa = "border-bordo bg-[#f7e9ee] text-bordo";
const inactiva = "border-[#d9d0c7] bg-white text-tinta enabled:hover:bg-[#f2ece6]";

// Paso 2: la prenda elegida. Talle (con su stock), color y cantidad; recién ahí se agrega a la venta.
export default function VariantPanel({ producto, disponible, onAgregar, textoAgregar = "Agregar a la venta", soloDisponibles = false }: Props) {
  const { talles } = useDatos();
  const [talle, setTalle] = useState("");
  const [varianteId, setVarianteId] = useState<number | null>(null);
  const [cantidad, setCantidad] = useState(1);
  const [agregada, setAgregada] = useState("");

  // Talles de la prenda, en el orden en que están cargados en Configuración.
  const listaTalles = useMemo(() => {
    const orden = new Map(talles.map((t, i) => [t.nombre, i]));
    const unicos = [...new Set((producto?.variantes ?? []).filter((v) => !soloDisponibles || disponible(v) > 0).map((v) => v.talle))];
    return unicos.sort((a, b) => (orden.get(a) ?? 999) - (orden.get(b) ?? 999));
  }, [producto, talles, soloDisponibles, disponible]);

  const delTalle = (producto?.variantes ?? []).filter((v) => v.talle === talle && (!soloDisponibles || disponible(v) > 0 || v.id === varianteId));
  const elegida = producto?.variantes.find((v) => v.id === varianteId) ?? null;
  const quedan = elegida ? disponible(elegida) : 0;

  // Si hay un solo talle o un solo color con stock, queda elegido solo: un toque menos.
  useEffect(() => {
    if (!producto) return;
    const conStock = listaTalles.filter((t) => producto.variantes.some((v) => v.talle === t && disponible(v) > 0));
    if (!talle && conStock.length === 1) setTalle(conStock[0]);
  }, [producto, listaTalles, talle, disponible]);

  useEffect(() => {
    if (!talle) return;
    const conStock = delTalle.filter((v) => disponible(v) > 0);
    if (varianteId === null && conStock.length === 1) setVarianteId(conStock[0].id);
  }, [talle, delTalle, varianteId, disponible]);

  // La cantidad nunca pasa de lo que queda (por ejemplo, después de agregar unidades a la venta).
  useEffect(() => {
    if (quedan > 0 && cantidad > quedan) setCantidad(quedan);
  }, [quedan, cantidad]);

  if (!producto) return <Vacio>Elegí una prenda en el buscador para ver sus talles y colores.</Vacio>;

  const elegirTalle = (t: string) => {
    setTalle(t);
    setVarianteId(null);
    setAgregada("");
  };

  const agregar = () => {
    if (!elegida || quedan < 1) return;
    onAgregar(elegida.id, cantidad);
    setAgregada(`Agregaste ${cantidad} × ${producto.nombre} · ${elegida.talle} · ${elegida.color}.`);
    setCantidad(1);
  };

  return (
    <div className="grid gap-5 sm:grid-cols-[150px_1fr]">
      <Foto src={producto.foto} className="h-28 w-full sm:h-52" />
      <div className="flex min-w-0 flex-col gap-4">
        <div>
          <div className="text-xs text-apagado">Código {producto.codigo} · {producto.categoria}</div>
          <div className="mt-1 text-lg font-semibold leading-snug">{producto.nombre}</div>
          <div className="text-xl font-bold text-bordo">{pesos(producto.precio)}</div>
        </div>

        <div role="group" aria-label="Talle" className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-apagado">Talle</span>
          <div className="flex flex-wrap gap-2">
            {listaTalles.map((t) => {
              const stock = producto.variantes.filter((v) => v.talle === t).reduce((s, v) => s + disponible(v), 0);
              return (
                <button key={t} type="button" aria-pressed={t === talle} disabled={stock === 0} onClick={() => elegirTalle(t)} className={`${opcion} ${t === talle ? activa : inactiva}`}>
                  <b>{t}</b>
                  <span className="text-xs font-normal text-apagado">{stock === 0 ? "sin stock" : `${stock} u.`}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div role="group" aria-label="Color" className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-apagado">Color</span>
          {!talle ? (
            <p className="text-sm text-apagado">Elegí primero el talle.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {delTalle.map((v) => {
                const stock = disponible(v);
                return (
                  <button key={v.id} type="button" aria-pressed={v.id === varianteId} disabled={stock === 0} onClick={() => { setVarianteId(v.id); setAgregada(""); }} className={`${opcion} ${v.id === varianteId ? activa : inactiva}`}>
                    <span><ColorDot hex={v.hex} /><b>{v.color}</b></span>
                    <span className="text-xs font-normal text-apagado">{stock === 0 ? "sin stock" : `${stock} u.`}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-apagado">Cantidad</span>
            <Cantidad valor={Math.min(cantidad, Math.max(quedan, 1))} max={Math.max(quedan, 1)} onCambiar={setCantidad} etiqueta={elegida ? `${producto.nombre} ${elegida.talle} ${elegida.color}` : producto.nombre} />
          </div>
          <Button className="min-w-48 flex-1" disabled={!elegida || quedan < 1} onClick={agregar}>{textoAgregar}</Button>
        </div>

        {!elegida ? (
          <p className="text-xs text-apagado">{talle ? "Elegí el color para poder agregarla." : "Elegí talle y color para poder agregarla."}</p>
        ) : quedan < 1 ? (
          <p className="text-xs text-apagado">Ya agregaste todo el stock disponible de esta prenda.</p>
        ) : null}
        <div role="status">{agregada && <Aviso className="py-2">{agregada}</Aviso>}</div>
      </div>
    </div>
  );
}
