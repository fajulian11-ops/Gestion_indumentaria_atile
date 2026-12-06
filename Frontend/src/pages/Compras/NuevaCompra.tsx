import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import PurchaseForm, { lineaVacia, type Borrador, type Linea } from "../../components/compras/PurchaseForm";
import PreviousPurchases from "../../components/compras/PreviousPurchases";
import Aviso from "../../components/ui/Aviso";
import Button from "../../components/ui/Button";
import ConfirmModal from "../../components/ui/ConfirmModal";
import Modal from "../../components/ui/Modal";
import { prendasProvisional, subtotalProvisional } from "../../components/compras/totales";
import { useDatos } from "../../store/DatosContext";
import { usePersistente } from "../../hooks/usePersistente";
import type { LineaCompra } from "../../types";
import { aEntero, fechaValida, hoy, mensajeError, claveNombre, mismoNombre, pesos } from "../../utils/format";

// La compra que se está armando se guarda sola en el navegador: no se pierde al ir a otra sección (por ejemplo, a Configuración
// a crear una categoría que faltaba), al recargar la página ni al cerrarla. Se vacía al confirmar la compra o con «Limpiar compra».
const CLAVE_COMPRA = "compra-en-curso";
const CLAVE_PRENDA = "compra-prenda-en-curso";

const texto = (x: unknown) => (typeof x === "string" ? x : "");
const entero = (x: unknown): x is number => Number.isInteger(x) && (x as number) > 0;

function leerCompra(crudo: unknown): Borrador | null {
  if (typeof crudo !== "object" || crudo === null) return null;
  const j = crudo as Record<string, unknown>;
  const items = (Array.isArray(j.items) ? j.items : []).flatMap((i): LineaCompra[] => {
    const r = (i ?? {}) as Record<string, unknown>;
    if (typeof r.producto !== "string" || typeof r.talle !== "string" || typeof r.color !== "string" || !entero(r.cantidad) || !entero(r.precio)) return [];
    return [{ producto: r.producto, talle: r.talle, color: r.color, cantidad: r.cantidad, precio: r.precio, ...(typeof r.categoria === "string" ? { categoria: r.categoria } : {}) }];
  });
  return { proveedorId: Number.isInteger(j.proveedorId) ? (j.proveedorId as number) : null, fecha: texto(j.fecha) || hoy(), envio: texto(j.envio), otros: texto(j.otros), items };
}
// La fecha solo se guarda si se cambió a mano: una compra a medio armar de ayer no debe quedar con la fecha de ayer sin querer.
const guardarCompra = (b: Borrador) => ({ ...b, fecha: b.fecha === hoy() ? "" : b.fecha });

function leerPrenda(crudo: unknown): Linea | null {
  if (typeof crudo !== "object" || crudo === null) return null;
  const j = crudo as Record<string, unknown>;
  return { producto: texto(j.producto), categoriaElegida: texto(j.categoriaElegida), talleElegido: texto(j.talleElegido), colorElegido: texto(j.colorElegido), cantidad: texto(j.cantidad), precio: texto(j.precio) };
}

type Paso = "formulario" | "resumen" | null;
const fila = "flex items-center justify-between gap-3 border-t border-linea py-2.5 text-sm first:border-t-0";

// Compras: la pantalla muestra las compras anteriores. «Nueva compra» abre el formulario en una ventana; al aceptarlo
// aparece el resumen provisional, y desde ahí se confirma (o se vuelve a editar).
export default function NuevaCompra() {
  const { proveedores, productos, registrarCompra } = useDatos();
  const vacio = (): Borrador => ({ proveedorId: proveedores[0]?.id ?? null, fecha: hoy(), envio: "", otros: "", items: [] });
  const [borrador, setBorrador] = usePersistente<Borrador>(CLAVE_COMPRA, vacio, leerCompra, guardarCompra);
  const [linea, setLinea] = usePersistente<Linea>(CLAVE_PRENDA, lineaVacia, leerPrenda);
  const [limpiando, setLimpiando] = useState(false);
  const [paso, setPaso] = useState<Paso>(null);
  const [errorApi, setErrorApi] = useState("");
  const [enviando, setEnviando] = useState(false);

  // Si el proveedor guardado ya no existe (se borró), o todavía no había ninguno, se usa el primero de la lista.
  useEffect(() => {
    if (proveedores.length === 0) return;
    if (borrador.proveedorId === null || !proveedores.some((p) => p.id === borrador.proveedorId)) setBorrador((b) => ({ ...b, proveedorId: proveedores[0].id }));
  }, [proveedores, borrador.proveedorId, setBorrador]);
  const [errores, setErrores] = useState<Record<string, string>>({});

  // «Nueva compra» (arriba, o desde Productos) llega con ?nueva=1 y abre el formulario.
  const [parametros, setParametros] = useSearchParams();
  const pedirNueva = parametros.get("nueva");
  useEffect(() => {
    if (!pedirNueva) return;
    setPaso("formulario");
    setParametros({}, { replace: true });
  }, [pedirNueva, setParametros]);

  const envio = aEntero(borrador.envio) || 0;
  const otros = aEntero(borrador.otros) || 0;
  const subtotal = subtotalProvisional(borrador.items);
  const prendas = prendasProvisional(borrador.items);
  const nuevos = new Set(borrador.items.filter((i) => !productos.some((p) => mismoNombre(p.nombre, i.producto))).map((i) => claveNombre(i.producto))).size;
  const proveedor = proveedores.find((p) => p.id === borrador.proveedorId)?.nombre ?? "";

  const continuar = () => {
    const e: Record<string, string> = {};
    if (borrador.proveedorId === null) e.proveedor = "Elegí un proveedor (o cargalo en Proveedores).";
    if (!fechaValida(borrador.fecha)) e.fecha = "Usá el formato dd/mm/aaaa.";
    if (borrador.items.length === 0) e.items = "Agregá al menos una prenda.";
    setErrores(e);
    if (Object.keys(e).length === 0) {
      setErrorApi("");
      setPaso("resumen");
    }
  };

  const confirmar = async () => {
    if (borrador.proveedorId === null) return;
    setErrorApi("");
    setEnviando(true);
    try {
      await registrarCompra({ proveedorId: borrador.proveedorId, fecha: borrador.fecha, envio, otrosGastos: otros, items: borrador.items });
      setBorrador(vacio());
      setLinea(lineaVacia());
      setPaso(null);
    } catch (err) {
      setErrorApi(mensajeError(err));
    } finally {
      setEnviando(false);
    }
  };

  const hayAlgo = borrador.items.length > 0 || borrador.envio !== "" || borrador.otros !== "" || borrador.fecha !== hoy() || Object.values(linea).some((v) => v !== "");
  const limpiar = () => {
    setBorrador(vacio());
    setLinea(lineaVacia());
    setErrores({});
  };

  return (
    <>
      {/* La compra a medio armar se guarda sola: si se cerró la ventana, se puede retomar. */}
      {paso === null && borrador.items.length > 0 && (
        <Aviso tipo="aviso" className="flex flex-wrap items-center justify-between gap-3">
          <span>Tenés una compra a medio armar: {prendas} u. · total provisional {pesos(subtotal + envio + otros)}.</span>
          <Button className="min-h-9 px-3.5" onClick={() => setPaso("formulario")}>Continuar compra</Button>
        </Aviso>
      )}
      <PreviousPurchases />

      {paso === "formulario" && (
        <Modal titulo="Nueva compra" ancho={860} onCerrar={() => setPaso(null)}>
          <p className="-mt-2 mb-4 text-xs text-apagado">Lo que cargues se guarda solo: si cerrás la ventana, la compra te espera para seguir.</p>
          <PurchaseForm borrador={borrador} errores={errores} onCambiar={setBorrador} linea={linea} onLinea={setLinea} sinTarjeta />
          <div className="pie-ventana mt-5 flex flex-wrap items-center justify-end gap-2.5">
            <Button variante="secundario" className="sm:mr-auto" disabled={!hayAlgo} onClick={() => setLimpiando(true)}>Limpiar</Button>
            <Button variante="secundario" onClick={() => setPaso(null)}>Cerrar</Button>
            <Button onClick={continuar}>Aceptar</Button>
          </div>
        </Modal>
      )}

      {paso === "resumen" && (
        <Modal titulo="Resumen provisional" ancho={560} onCerrar={() => setPaso(null)}>
          <div className="flex flex-col">
            <div className={fila}><span className="text-apagado">Proveedor</span><b>{proveedor}</b></div>
            <div className={fila}><span className="text-apagado">Fecha</span><span>{borrador.fecha}</span></div>
            <div className={fila}><span className="text-apagado">Prendas</span><span>{prendas} u.{nuevos > 0 && ` · ${nuevos} ${nuevos === 1 ? "producto nuevo" : "productos nuevos"}`}</span></div>
            <div className={fila}><span className="text-apagado">Subtotal prendas</span><span>{pesos(subtotal)}</span></div>
            <div className={fila}><span className="text-apagado">Envío + otros gastos</span><span>{pesos(envio + otros)}</span></div>
            <div className={`${fila} text-base`}><span className="font-semibold">Total provisional</span><b>{pesos(subtotal + envio + otros)}</b></div>
          </div>
          <ul aria-label="Prendas de la compra" className="mt-2 max-h-48 overflow-y-auto rounded-xl bg-fondo px-3.5 py-2 text-[13px]">
            {borrador.items.map((i, n) => (
              <li key={n} className="flex justify-between gap-3 py-1">
                <span>{i.producto} {i.talle} {i.color} ×{i.cantidad}</span>
                <span className="shrink-0 whitespace-nowrap">{pesos(i.cantidad * i.precio)}</span>
              </li>
            ))}
          </ul>
          <Aviso className="mt-3.5">
            Al confirmar, el servidor registra las prendas en Productos, genera un lote por prenda, reparte los gastos y calcula el costo real. Esos valores definitivos se ven en Lotes y costos.
          </Aviso>
          <div className="mt-3.5">
          </div>
          {errorApi && <Aviso tipo="error" className="mt-3">{errorApi}</Aviso>}
          <div className="pie-ventana mt-5 flex justify-end gap-2.5">
            <Button variante="secundario" onClick={() => setPaso("formulario")}>Volver a editar</Button>
            <Button disabled={enviando} onClick={() => void confirmar()}>{enviando ? "Guardando…" : "Confirmar compra"}</Button>
          </div>
        </Modal>
      )}

      {limpiando && (
        <ConfirmModal
          titulo="¿Limpiar la compra?"
          filas={[{ etiqueta: "Prendas que se quitan", valor: `${prendas} u.` }]}
          aviso="Se vacía la lista y se borran los datos cargados (envío, otros gastos y la prenda que estabas escribiendo). No se registra nada."
          textoConfirmar="Limpiar compra"
          onConfirmar={limpiar}
          onCerrar={() => setLimpiando(false)}
        />
      )}
    </>
  );
}
