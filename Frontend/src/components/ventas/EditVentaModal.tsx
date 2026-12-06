import { useMemo, useState } from "react";
import Aviso from "../ui/Aviso";
import Button from "../ui/Button";
import FormModal from "../ui/FormModal";
import CobroFields from "./CobroFields";
import PrendaSearch from "./PrendaSearch";
import SaleLines from "./SaleLines";
import VariantPanel from "./VariantPanel";
import { armarVenta, subtotalDe, validarCobro, type DatosCobro, type LineaVista } from "./cobro";
import { useDatos } from "../../store/DatosContext";
import { pesos } from "../../utils/format";
import type { Variante, Venta } from "../../types";

type Renglon = { varianteId: number; cantidad: number };

/** Junta los renglones de la misma prenda (las ventas viejas pueden tenerla repetida). */
function agrupar(items: Renglon[]): Renglon[] {
  const m = new Map<number, number>();
  for (const i of items) m.set(i.varianteId, (m.get(i.varianteId) ?? 0) + i.cantidad);
  return [...m].map(([varianteId, cantidad]) => ({ varianteId, cantidad }));
}

// Modifica una venta ya confirmada sin eliminarla ni cargarla de nuevo: prendas, cantidades, descuento, cobro, clienta, turno, retiro y notas.
export default function EditVentaModal({ venta, onCerrar }: { venta: Venta; onCerrar: () => void }) {
  const { productos, editarVenta } = useDatos();
  const originales = useMemo(() => {
    const m = new Map<number, { cantidad: number; precio: number }>();
    for (const i of venta.items) if (i.varianteId !== null) m.set(i.varianteId, { cantidad: (m.get(i.varianteId)?.cantidad ?? 0) + i.cantidad, precio: i.precio });
    return m;
  }, [venta]);
  // Con devoluciones o cambios no se pueden tocar las prendas ni el descuento (el servidor lo impide).
  const bloqueada = venta.items.some((i) => i.devolubles !== i.cantidad);

  const [items, setItems] = useState<Renglon[]>(() => agrupar([...originales].map(([varianteId, o]) => ({ varianteId, cantidad: o.cantidad }))));
  const [datos, setDatos] = useState<DatosCobro>({
    descuento: venta.descuento ? String(venta.descuento) : "",
    modoPago: "parcial",
    abonado: String(venta.pagado),
    medio: venta.medioPago,
    clienta: venta.clienta,
    turno: venta.turno,
    retiro: venta.retiroPendiente,
    nota: venta.nota,
    fecha: venta.fechaISO,
  });
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [agregando, setAgregando] = useState(false);
  const [elegidoId, setElegidoId] = useState<number | null>(null);

  const porVariante = useMemo(() => {
    const m = new Map<number, { p: (typeof productos)[number]; v: Variante }>();
    for (const p of productos) for (const v of p.variantes) m.set(v.id, { p, v });
    return m;
  }, [productos]);

  // Las unidades que ya tiene esta venta cuentan como disponibles: ya están descontadas del stock.
  const enVenta = (id: number) => items.find((i) => i.varianteId === id)?.cantidad ?? 0;
  const disponible = (v: Variante) => v.stock + (originales.get(v.id)?.cantidad ?? 0) - enVenta(v.id);

  const lineas: LineaVista[] = items.map((i) => {
    const f = porVariante.get(i.varianteId);
    const fuente = venta.items.find((x) => x.varianteId === i.varianteId);
    const orig = originales.get(i.varianteId);
    return {
      varianteId: i.varianteId,
      producto: f?.p.nombre ?? fuente?.producto ?? "Prenda",
      codigo: f?.p.codigo ?? "",
      talle: f?.v.talle ?? fuente?.talle ?? "",
      color: f?.v.color ?? fuente?.color ?? "",
      hex: f?.v.hex ?? "#cfc6bd",
      // Lo que ya estaba conserva el precio al que se vendió; lo que se agrega ahora usa el precio actual.
      precio: orig?.precio ?? f?.p.precio ?? 0,
      cantidad: i.cantidad,
      max: (f?.v.stock ?? 0) + (orig?.cantidad ?? 0),
    };
  });

  const vendibles = productos.filter((p) => p.activo && p.precio > 0 && p.variantes.length > 0);
  const elegido = vendibles.find((p) => p.id === elegidoId) ?? null;

  const validar = () => {
    const e = validarCobro(lineas, datos, true);
    return e;
  };
  // Los avisos aparecen al intentar guardar y se apagan solos a medida que se corrigen.
  const erroresVisibles = Object.fromEntries(Object.entries(Object.keys(errores).length ? validar() : {}).filter(([k]) => k in errores));

  const guardar = async () => {
    const e = validar();
    setErrores(e);
    if (Object.keys(e).length > 0) return false;
    await editarVenta(venta.id, armarVenta(lineas, datos));
    return true;
  };

  return (
    <FormModal titulo={`Editar venta ${venta.codigo}`} textoGuardar="Guardar cambios" ancho={1000} onGuardar={guardar} onCerrar={onCerrar}>
      <p className="-mt-2 text-xs text-apagado">Registrada el {venta.fecha} por {venta.responsable}. Si hace falta, corregí la fecha en «Fecha de la venta».</p>
      {bloqueada && (
        <Aviso tipo="aviso">
          Esta venta tiene devoluciones o cambios: no se pueden modificar sus prendas ni el descuento. Sí podés editar la clienta, el turno, las notas, el retiro y lo cobrado.
        </Aviso>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <div>
            <h3 className="mb-1 text-sm font-semibold">Prendas</h3>
            <SaleLines
              lineas={lineas}
              bloqueada={bloqueada}
              vacio={erroresVisibles.items ?? "La venta no tiene prendas."}
              onCantidad={(id, cantidad) => setItems((l) => l.map((i) => (i.varianteId === id ? { ...i, cantidad } : i)))}
              onQuitar={(id) => setItems((l) => l.filter((i) => i.varianteId !== id))}
            />
            {erroresVisibles.items && lineas.length > 0 && <p role="alert" className="text-xs font-medium text-[#8c2323]">{erroresVisibles.items}</p>}
            <div className="flex justify-between border-t border-borde pt-2 text-sm"><span>Subtotal provisional</span><b>{pesos(subtotalDe(lineas))}</b></div>
          </div>

          {!bloqueada && (
            <div className="rounded-2xl border border-borde bg-[#fbf9f6] p-3.5">
              {!agregando ? (
                <Button variante="secundario" onClick={() => setAgregando(true)}>Agregar otra prenda</Button>
              ) : (
                <div className="grid gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">Agregar otra prenda</h3>
                    <Button variante="secundario" className="min-h-9 px-3" onClick={() => { setAgregando(false); setElegidoId(null); }}>Cerrar</Button>
                  </div>
                  <PrendaSearch productos={vendibles} seleccionadoId={elegidoId} disponible={disponible} onElegir={(p) => setElegidoId(p.id)} />
                  <VariantPanel
                    key={elegido?.id ?? "ninguna"}
                    producto={elegido}
                    disponible={disponible}
                    onAgregar={(varianteId, cantidad) => setItems((l) => (l.some((i) => i.varianteId === varianteId) ? l.map((i) => (i.varianteId === varianteId ? { ...i, cantidad: i.cantidad + cantidad } : i)) : [...l, { varianteId, cantidad }]))}
                  />
                </div>
              )}
            </div>
          )}

          <div>
            <h3 className="mb-1 text-sm font-semibold">Pagos registrados</h3>
            {venta.pagos.length === 0 ? (
              <p className="text-sm text-apagado">Todavía no se cobró nada.</p>
            ) : (
              <ul className="divide-y divide-linea text-sm">
                {venta.pagos.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-1.5">
                    <span>{p.concepto} · {p.medioPago} <span className="text-xs text-apagado">({p.fecha} · cobró {p.responsable})</span></span>
                    <b>{pesos(p.monto)}</b>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="min-w-0">
          <CobroFields datos={datos} subtotal={subtotalDe(lineas)} errores={erroresVisibles} edicion descuentoBloqueado={bloqueada} onCambiar={(c) => setDatos((d) => ({ ...d, ...c }))} />
        </div>
      </div>
    </FormModal>
  );
}
