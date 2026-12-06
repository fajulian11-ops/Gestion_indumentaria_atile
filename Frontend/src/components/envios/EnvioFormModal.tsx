import { useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import Aviso from "../ui/Aviso";
import Cantidad from "../ui/Cantidad";
import FormModal from "../ui/FormModal";
import Segmentado from "../ui/Segmentado";
import { TextField } from "../ui/Field";
import BuscadorPrenda from "./BuscadorPrenda";
import { mediosPago } from "../../data/catalogos";
import { useDatos } from "../../store/DatosContext";
import { aEntero, pesos } from "../../utils/format";
import type { Envio, Producto } from "../../types";

type Props = {
  /** Si viene, se edita ese envío; si no, se registra uno nuevo. */
  envio?: Envio;
  /** Día con el que arranca la fecha al registrar (el elegido en el calendario). */
  fechaInicial: string;
  onCerrar: () => void;
  /** Después de guardar, con el día del envío (para mostrar ese día en el calendario). */
  onGuardado?: (fechaISO: string) => void;
};

type Linea = { clave: number; productoId: number; talle: string; color: string; cantidad: number };
type PagoAntes = "No" | "Seña" | "Todo";

const selector = "min-h-10 min-w-0 rounded-lg border bg-white px-2 text-sm font-medium text-tinta";
const fila = "flex items-center justify-between gap-3 text-sm";

// Registrar o editar un envío. Las prendas se buscan por texto y en cada renglón se elige talle, color y cantidad.
export default function EnvioFormModal({ envio, fechaInicial, onCerrar, onGuardado }: Props) {
  const { productos, talles, registrarEnvio, editarEnvio } = useDatos();
  const editando = !!envio;

  // Lo que ya tiene el envío: esas unidades ya están descontadas del stock y conservan el precio al que se vendieron.
  const originales = useMemo(() => {
    const m = new Map<number, { cantidad: number; precio: number }>();
    for (const i of envio?.items ?? []) m.set(i.varianteId, { cantidad: (m.get(i.varianteId)?.cantidad ?? 0) + i.cantidad, precio: i.precio });
    return m;
  }, [envio]);

  const proxima = useRef(1);
  const nuevaClave = () => proxima.current++;

  const [clienta, setClienta] = useState(envio?.clienta ?? "");
  const [direccion, setDireccion] = useState(envio?.direccion ?? "");
  const [fecha, setFecha] = useState(envio?.fechaISO ?? fechaInicial);
  const [lineas, setLineas] = useState<Linea[]>(() =>
    [...originales].flatMap(([varianteId, o]) => {
      const p = productos.find((x) => x.variantes.some((v) => v.id === varianteId));
      const v = p?.variantes.find((x) => x.id === varianteId);
      return p && v ? [{ clave: nuevaClave(), productoId: p.id, talle: v.talle, color: v.color, cantidad: o.cantidad }] : [];
    }),
  );
  const [costo, setCosto] = useState(envio ? String(envio.costoEnvio) : "");
  const [descuento, setDescuento] = useState(envio?.descuento ? String(envio.descuento) : "");
  const [pagoAntes, setPagoAntes] = useState<PagoAntes>("No");
  const [sena, setSena] = useState("");
  const [medio, setMedio] = useState(mediosPago[0]);
  const [errores, setErrores] = useState<Record<string, string>>({});

  const ordenTalle = useMemo(() => new Map(talles.map((t, i) => [t.nombre, i])), [talles]);
  const productoDe = (l: Linea) => productos.find((p) => p.id === l.productoId);
  const varianteDe = (l: Linea) => productoDe(l)?.variantes.find((v) => v.talle === l.talle && v.color === l.color) ?? null;
  // Unidades que se pueden poner en un renglón: el stock, más lo que ya tenía el envío, menos lo que usan los otros renglones.
  const disponible = (l: Linea, varianteId = varianteDe(l)?.id) => {
    if (varianteId === undefined) return 0;
    const v = productoDe(l)?.variantes.find((x) => x.id === varianteId);
    const otros = lineas.filter((x) => x.clave !== l.clave && varianteDe(x)?.id === varianteId).reduce((s, x) => s + x.cantidad, 0);
    return (v?.stock ?? 0) + (originales.get(varianteId)?.cantidad ?? 0) - otros;
  };
  const precioDe = (l: Linea) => {
    const v = varianteDe(l);
    return (v && originales.get(v.id)?.precio) ?? productoDe(l)?.precio ?? 0;
  };

  const vendibles = productos.filter((p) => p.activo && p.precio > 0 && p.variantes.length > 0);
  const subtotal = lineas.reduce((s, l) => s + (varianteDe(l) ? precioDe(l) * l.cantidad : 0), 0);
  const desc = aEntero(descuento) || 0;
  const costoEnvio = aEntero(costo) || 0;
  const totalVenta = subtotal - desc;
  const totalAPagar = totalVenta + costoEnvio;
  const pagado = editando ? envio.pagado : pagoAntes === "Todo" ? totalVenta : pagoAntes === "Seña" ? aEntero(sena) || 0 : 0;

  const cambiar = (clave: number, cambio: Partial<Linea>) => setLineas((ls) => ls.map((l) => (l.clave === clave ? { ...l, ...cambio } : l)));

  /** Talles de la prenda (en el orden de Configuración) y colores de un talle. */
  const tallesDe = (p: Producto) => [...new Set(p.variantes.map((v) => v.talle))].sort((a, b) => (ordenTalle.get(a) ?? 999) - (ordenTalle.get(b) ?? 999));
  const coloresDe = (p: Producto, talle: string) => p.variantes.filter((v) => v.talle === talle);

  const agregar = (p: Producto) => {
    const base: Linea = { clave: nuevaClave(), productoId: p.id, talle: "", color: "", cantidad: 1 };
    // Si hay un solo talle (o un solo color) con stock, queda elegido solo.
    const conStock = tallesDe(p).filter((t) => coloresDe(p, t).some((v) => disponible(base, v.id) > 0));
    if (conStock.length === 1) {
      base.talle = conStock[0];
      const colores = coloresDe(p, base.talle).filter((v) => disponible(base, v.id) > 0);
      if (colores.length === 1) base.color = colores[0].color;
    }
    setLineas((ls) => [...ls, base]);
  };

  const elegirTalle = (l: Linea, talle: string) => {
    const p = productoDe(l)!;
    const colores = coloresDe(p, talle).filter((v) => disponible(l, v.id) > 0);
    cambiar(l.clave, { talle, color: colores.length === 1 ? colores[0].color : "", cantidad: 1 });
  };

  const validar = () => {
    const e: Record<string, string> = {};
    if (!clienta.trim()) e.clienta = "Anotá el nombre de la clienta.";
    if (!direccion.trim()) e.direccion = "Anotá la dirección.";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) e.fecha = "Elegí el día del envío.";
    if (lineas.length === 0) e.items = "Agregá al menos una prenda.";
    else if (lineas.some((l) => !varianteDe(l))) e.items = "Elegí el talle y el color de cada prenda.";
    else if (lineas.some((l) => l.cantidad > disponible(l))) e.items = "Alguna prenda no tiene stock suficiente para esa cantidad.";
    if (desc > subtotal) e.descuento = "El descuento no puede superar el valor de las prendas.";
    if (!editando && pagoAntes === "Seña") {
      const s = aEntero(sena);
      if (!(s > 0)) e.sena = "Escribí el monto de la seña.";
      else if (s >= totalVenta) e.sena = "La seña tiene que ser menor que el total de las prendas. Si paga todo, elegí «Todo».";
    }
    return e;
  };
  // Los avisos aparecen al intentar guardar y se apagan solos a medida que se corrigen.
  const visibles = Object.fromEntries(Object.entries(Object.keys(errores).length ? validar() : {}).filter(([k]) => k in errores));

  const guardar = async () => {
    const e = validar();
    setErrores(e);
    if (Object.keys(e).length > 0) return false;
    const porVariante = new Map<number, number>();
    for (const l of lineas) {
      const id = varianteDe(l)!.id;
      porVariante.set(id, (porVariante.get(id) ?? 0) + l.cantidad);
    }
    const datos = {
      clienta: clienta.trim(), direccion: direccion.trim(), fecha,
      items: [...porVariante].map(([varianteId, cantidad]) => ({ varianteId, cantidad })),
      descuento: desc, costoEnvio,
    };
    if (editando) await editarEnvio(envio.id, datos);
    else await registrarEnvio({ ...datos, pagado, medioPago: medio });
    onGuardado?.(fecha);
    return true;
  };

  return (
    <FormModal
      titulo={editando ? `Editar envío · ${envio.codigo}` : "Registrar envío"}
      textoGuardar={editando ? "Guardar cambios" : "Registrar envío"}
      ancho={760}
      onGuardar={guardar}
      onCerrar={onCerrar}
    >
      <p className="-mt-2 text-xs text-apagado">
        {editando ? "Si cambiás la fecha, la venta pasa a contar ese día." : "La venta se registra junto con el envío, con la fecha del envío."}
      </p>

      <div className="grid gap-3.5 sm:grid-cols-2">
        <TextField etiqueta="Clienta" value={clienta} maxLength={80} onChange={(e) => setClienta(e.target.value)} error={visibles.clienta} />
        <div className="flex flex-col gap-1.5">
          <TextField etiqueta="Fecha del envío" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} error={visibles.fecha} />
          <span className="text-xs text-apagado">Puede ser un día pasado o futuro.</span>
        </div>
      </div>
      <TextField etiqueta="Dirección" value={direccion} maxLength={200} placeholder="Calle, número, depto · localidad" onChange={(e) => setDireccion(e.target.value)} error={visibles.direccion} />

      <BuscadorPrenda productos={vendibles} onElegir={agregar} error={lineas.length === 0 ? visibles.items : undefined} />

      {lineas.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-apagado">Prendas del envío</span>
          {lineas.map((l) => {
            const p = productoDe(l);
            if (!p) return null;
            const v = varianteDe(l);
            const max = Math.max(1, disponible(l));
            return (
              // En el celular: nombre y quitar, talle y color, cantidad e importe (tres renglones). Desde tablet, todo en uno.
              <div key={l.clave} className="grid grid-cols-2 items-center gap-2 rounded-xl border border-borde px-2.5 py-2 sm:flex sm:flex-wrap">
                <span className="order-1 min-w-0 text-sm font-semibold sm:order-none sm:min-w-36 sm:flex-1">{p.nombre}</span>
                <select
                  aria-label={`Talle de ${p.nombre}`}
                  className={`${selector} order-3 w-full sm:order-none sm:w-24 ${!l.talle && visibles.items ? "border-[#8c2323]" : "border-[#d9d0c7]"}`}
                  value={l.talle}
                  onChange={(e) => elegirTalle(l, e.target.value)}
                >
                  <option value="" disabled>Talle</option>
                  {tallesDe(p).map((t) => {
                    const hay = coloresDe(p, t).some((x) => disponible(l, x.id) > 0);
                    return <option key={t} value={t} disabled={!hay}>{t}{hay ? "" : " (sin stock)"}</option>;
                  })}
                </select>
                <select
                  aria-label={`Color de ${p.nombre}`}
                  className={`${selector} order-4 w-full sm:order-none sm:w-40 ${l.talle && !l.color && visibles.items ? "border-[#8c2323]" : "border-[#d9d0c7]"}`}
                  value={l.color}
                  disabled={!l.talle}
                  onChange={(e) => cambiar(l.clave, { color: e.target.value, cantidad: 1 })}
                >
                  <option value="" disabled>Color</option>
                  {coloresDe(p, l.talle).map((x) => {
                    const quedan = disponible(l, x.id);
                    return <option key={x.id} value={x.color} disabled={quedan <= 0}>{x.color} {quedan > 0 ? `(${quedan})` : "(sin stock)"}</option>;
                  })}
                </select>
                <div className="order-5 sm:order-none">
                  {v ? (
                    <Cantidad compacto valor={l.cantidad} max={max} onCambiar={(n) => cambiar(l.clave, { cantidad: n })} etiqueta={`${p.nombre} ${l.talle} ${l.color}`} />
                  ) : (
                    <span className="block w-[118px] text-xs text-apagado sm:text-center">{l.talle ? "Elegí el color" : "Elegí talle y color"}</span>
                  )}
                </div>
                <span className="order-6 text-right text-sm font-semibold tabular-nums sm:order-none sm:w-20 sm:font-normal">{v ? pesos(precioDe(l) * l.cantidad) : "—"}</span>
                <button
                  type="button"
                  aria-label={`Quitar ${p.nombre}`}
                  onClick={() => setLineas((ls) => ls.filter((x) => x.clave !== l.clave))}
                  className="order-2 grid size-10 cursor-pointer place-items-center justify-self-end rounded-lg text-apagado hover:bg-[#f2ece6] sm:order-none sm:size-9"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
            );
          })}
          {visibles.items && <p role="alert" className="text-xs font-medium text-[#8c2323]">{visibles.items}</p>}
        </div>
      )}

      <div className="grid gap-3.5 sm:grid-cols-2">
        <TextField etiqueta="Costo del envío" inputMode="numeric" placeholder="$ 0" value={costo} onChange={(e) => setCosto(e.target.value)} />
        <TextField etiqueta="Descuento" inputMode="numeric" placeholder="$ 0" value={descuento} onChange={(e) => setDescuento(e.target.value)} error={visibles.descuento} />
      </div>

      {editando ? (
        envio.pagado > 0 && (
          <Aviso tipo="aviso">
            Ya pagó {pesos(envio.pagado)} ({envio.pagos.map((p) => `${p.concepto.toLowerCase()} por ${p.medioPago.toLowerCase()}`).join(", ")}). Los pagos no se cambian acá: lo que falta se cobra al marcarlo como entregado.
          </Aviso>
        )
      ) : (
        <>
          <div className="grid items-start gap-3.5 sm:grid-cols-2">
            <Segmentado
              etiqueta="¿Paga algo antes del envío?"
              opciones={[{ valor: "No", texto: "No" }, { valor: "Seña", texto: "Seña" }, { valor: "Todo", texto: "Todo" }]}
              valor={pagoAntes}
              onCambiar={(v) => setPagoAntes(v as PagoAntes)}
            />
            {pagoAntes === "Seña" && <TextField etiqueta="Monto de la seña" inputMode="numeric" value={sena} onChange={(e) => setSena(e.target.value)} error={visibles.sena} />}
          </div>
          {pagoAntes !== "No" && (
            <Segmentado etiqueta={pagoAntes === "Seña" ? "Medio de pago de la seña" : "Medio de pago"} opciones={mediosPago.map((m) => ({ valor: m, texto: m }))} valor={medio} onCambiar={setMedio} />
          )}
        </>
      )}

      <div className="flex flex-col gap-1.5 rounded-xl bg-fondo px-4 py-3.5">
        <div className={fila}><span className="text-apagado">Prendas</span><span>{pesos(subtotal)}</span></div>
        {desc > 0 && <div className={fila}><span className="text-apagado">Descuento</span><span>− {pesos(desc)}</span></div>}
        <div className={fila}><span className="text-apagado">Envío</span><span>{pesos(costoEnvio)}</span></div>
        <div className={`${fila} mt-1 border-t border-borde pt-2 text-[17px] font-bold`}><span>Total a pagar</span><span>{pesos(totalAPagar)}</span></div>
        <span className="text-xs leading-relaxed text-apagado">
          {pagado > 0 && pagado < totalVenta
            ? `${editando ? "Ya pagó" : "Paga ahora"} ${pesos(pagado)}. Al marcarlo como entregado se cobran los ${pesos(totalAPagar - pagado)} restantes y se cierra la venta. `
            : pagado >= totalVenta && totalVenta > 0
              ? `Las prendas quedan pagas; al entregarlo se cobra el envío (${pesos(costoEnvio)}). `
              : "Todo se cobra al marcarlo como entregado. "}
          El envío se le cobra a la clienta pero no suma a la ganancia ni a los gastos.
        </span>
      </div>
    </FormModal>
  );
}
