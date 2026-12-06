import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import Aviso from "../../components/ui/Aviso";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import ConfirmModal from "../../components/ui/ConfirmModal";
import Modal from "../../components/ui/Modal";
import { AreaField } from "../../components/ui/Field";
import PrendaSearch from "../../components/ventas/PrendaSearch";
import PreviousSales from "../../components/ventas/PreviousSales";
import ResumenCobro from "../../components/ventas/ResumenCobro";
import SaleLines from "../../components/ventas/SaleLines";
import VariantPanel from "../../components/ventas/VariantPanel";
import { AvisoServidor } from "../../components/ventas/CobroFields";
import { armarVenta, calcularCobro, subtotalDe, validarCobro } from "../../components/ventas/cobro";
import { useDatos } from "../../store/DatosContext";
import { useVentaEnCurso } from "../../store/VentaEnCurso";
import { hoyISO, isoAFecha, mensajeError, pesos } from "../../utils/format";
import type { Producto, Variante } from "../../types";

/**
 * La venta se arma en ventanas, una por paso:
 * 1. Elegir la prenda (el catálogo de la página, o la ventana «Agregar otra prenda»).
 * 2. Talle, color y cantidad (solo lo disponible) → «Siguiente».
 * 3. Resumen de cobro: prendas, fecha, descuento, medio de pago, clienta, turno y reserva (con seña o pago total).
 * 4. Notas → «Confirmar venta» (queda registrada a nombre de la persona logueada).
 * La venta en curso se conserva aunque se cierren las ventanas o se cambie de sección.
 */
type Paso = "elegir" | "variante" | "resumen" | "notas" | null;

export default function Ventas() {
  const navigate = useNavigate();
  const { productos, registrarVenta } = useDatos();
  const { lineas, datos, enCarrito, agregar, cambiarCantidad, quitar, cambiarDatos, limpiar } = useVentaEnCurso();
  const [paso, setPaso] = useState<Paso>(null);
  const [producto, setProducto] = useState<Producto | null>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [limpiando, setLimpiando] = useState(false);
  const [errorApi, setErrorApi] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [registrada, setRegistrada] = useState("");

  const sinPrecio = productos.filter((p) => p.activo && p.precio === 0 && p.variantes.length > 0).length;
  const vendibles = productos.filter((p) => p.activo && p.precio > 0 && p.variantes.length > 0);
  // Lo que queda de cada prenda ya descontado lo que está en la venta.
  const disponible = useCallback((v: Variante) => v.stock - enCarrito(v.id), [enCarrito]);

  // Totales provisionales: el servidor calcula y devuelve el total definitivo.
  const subtotal = subtotalDe(lineas);
  const cobro = calcularCobro(subtotal, datos);
  const unidades = lineas.reduce((s, l) => s + l.cantidad, 0);

  // Los avisos aparecen al intentar seguir y se van apagando solos a medida que se corrigen.
  const actuales = Object.keys(errores).length ? validarCobro(lineas, datos) : {};
  const erroresVisibles = Object.fromEntries(Object.entries(actuales).filter(([k]) => k in errores));

  const elegir = (p: Producto) => {
    setProducto(p);
    setRegistrada("");
    setPaso("variante");
  };
  // Cerrar el paso 2 sin agregar: vuelve al resumen si ya hay prendas.
  const cerrarVariante = () => setPaso(lineas.length > 0 ? "resumen" : null);

  const aNotas = () => {
    const e = validarCobro(lineas, datos);
    setErrores(e);
    if (Object.keys(e).length === 0) {
      setErrorApi("");
      setPaso("notas");
    }
  };

  const confirmar = async () => {
    setErrorApi("");
    setEnviando(true);
    try {
      await registrarVenta(armarVenta(lineas, datos));
      setRegistrada(`Venta registrada: ${unidades} ${unidades === 1 ? "prenda" : "prendas"} por ${pesos(cobro.total)}.`);
      limpiar();
      setErrores({});
      setPaso(null);
    } catch (err) {
      setErrorApi(mensajeError(err));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight">Ventas</h1>
          <p className="mt-1 text-xs text-apagado">Tocá una prenda para venderla. La venta en curso se conserva aunque cambies de sección.</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button variante="secundario" onClick={() => navigate("/retiros")}>Pedidos para retirar</Button>
          <Button variante="secundario" onClick={() => navigate("/ventas/devoluciones")}>Devolución o cambio</Button>
        </div>
      </header>

      {sinPrecio > 0 && (
        <Aviso tipo="aviso">
          Hay {sinPrecio} {sinPrecio === 1 ? "producto" : "productos"} sin precio de venta: definilo en Costos y precios para poder venderlo.
        </Aviso>
      )}
      {registrada && <Aviso>{registrada}</Aviso>}

      {/* Venta a medio armar: se puede retomar desde acá. */}
      {paso === null && lineas.length > 0 && (
        <Aviso tipo="aviso" className="flex flex-wrap items-center justify-between gap-3">
          <span>Venta en curso: {unidades} {unidades === 1 ? "prenda" : "prendas"} · total {pesos(cobro.total)}.</span>
          <Button className="min-h-9 px-3.5" onClick={() => setPaso("resumen")}>Ver resumen de cobro</Button>
        </Aviso>
      )}

      {/* 1. Catálogo: como en Productos, tocar una prenda abre el paso 2. */}
      <Card>
        <h2 className="mb-3 text-base font-semibold">Elegí la prenda</h2>
        <PrendaSearch productos={vendibles} seleccionadoId={null} disponible={disponible} onElegir={elegir} />
      </Card>

      <PreviousSales />

      {paso === "elegir" && (
        <Modal titulo="Agregar otra prenda" ancho={860} onCerrar={() => setPaso("resumen")}>
          <PrendaSearch productos={vendibles} seleccionadoId={null} disponible={disponible} onElegir={elegir} autoFocus />
          <div className="pie-ventana mt-5 flex justify-end">
            <Button variante="secundario" onClick={() => setPaso("resumen")}>Volver al resumen</Button>
          </div>
        </Modal>
      )}

      {paso === "variante" && producto && (
        <Modal titulo="Talle, color y cantidad" ancho={640} onCerrar={cerrarVariante}>
          <VariantPanel
            key={producto.id}
            producto={producto}
            disponible={disponible}
            soloDisponibles
            textoAgregar="Siguiente"
            onAgregar={(varianteId, cantidad) => {
              agregar(varianteId, cantidad);
              setPaso("resumen");
            }}
          />
          <div className="pie-ventana mt-5 flex justify-end">
            <Button variante="secundario" onClick={cerrarVariante}>{lineas.length > 0 ? "Volver al resumen" : "Cancelar"}</Button>
          </div>
        </Modal>
      )}

      {paso === "resumen" && (
        <Modal titulo="Resumen de cobro" ancho={620} onCerrar={() => setPaso(null)}>
          <SaleLines lineas={lineas} onCantidad={cambiarCantidad} onQuitar={quitar} vacio={erroresVisibles.items ?? "Todavía no agregaste prendas a la venta."} />
          {erroresVisibles.items && lineas.length > 0 && <p role="alert" className="mb-2 text-xs font-medium text-[#8c2323]">{erroresVisibles.items}</p>}
          <Button variante="secundario" className="mb-4 mt-2 w-full" onClick={() => setPaso("elegir")}>
            <Plus size={16} aria-hidden="true" className="mr-1.5 inline align-[-3px]" />
            Agregar otra prenda
          </Button>
          <ResumenCobro datos={datos} subtotal={subtotal} errores={erroresVisibles} onCambiar={cambiarDatos} />
          <div className="pie-ventana mt-5 flex flex-wrap justify-end gap-2.5">
            <Button variante="secundario" className="sm:mr-auto" onClick={() => setLimpiando(true)}>Limpiar</Button>
            <Button variante="secundario" onClick={() => setPaso(null)}>Cerrar</Button>
            <Button onClick={aNotas}>Siguiente</Button>
          </div>
        </Modal>
      )}

      {paso === "notas" && (
        <Modal titulo="Notas y confirmación" ancho={560} onCerrar={() => setPaso("resumen")}>
          <div className="mb-4 flex flex-col gap-1.5 rounded-xl bg-fondo px-4 py-3 text-sm">
            <div className="flex justify-between gap-3"><span className="text-apagado">Prendas</span><span>{unidades} u.</span></div>
            {datos.fecha && datos.fecha !== hoyISO() && <div className="flex justify-between gap-3"><span className="text-apagado">Fecha</span><span>{isoAFecha(datos.fecha)}</span></div>}
            {datos.clienta.trim() && <div className="flex justify-between gap-3"><span className="text-apagado">Clienta</span><span>{datos.clienta.trim()}</span></div>}
            <div className="flex justify-between gap-3"><span className="text-apagado">Turno</span><span>{datos.turno}</span></div>
            {datos.retiro && <div className="flex justify-between gap-3"><span className="text-apagado">Reserva</span><span>{cobro.saldo > 0 ? `Señado ${pesos(cobro.abonado)} · resta ${pesos(cobro.saldo)}` : "Pagada completa"}</span></div>}
            <div className="flex justify-between gap-3 border-t border-borde pt-1.5 text-base font-bold"><span>Total</span><span>{pesos(cobro.total)}</span></div>
            <div className="text-xs text-apagado">{datos.medio}</div>
          </div>
          <AreaField
            etiqueta="Notas (opcional)"
            placeholder="Ej: bolsa 14, retira el sábado, avisar por WhatsApp"
            maxLength={500}
            value={datos.nota}
            onChange={(e) => cambiarDatos({ nota: e.target.value })}
          />
          <div className="mt-3.5">
          </div>
          <AvisoServidor />
          {errorApi && <Aviso tipo="error" className="mt-3">{errorApi}</Aviso>}
          <div className="pie-ventana mt-5 flex justify-end gap-2.5">
            <Button variante="secundario" onClick={() => setPaso("resumen")}>Volver</Button>
            <Button disabled={enviando} onClick={() => void confirmar()}>{enviando ? "Guardando…" : "Confirmar venta"}</Button>
          </div>
        </Modal>
      )}

      {limpiando && (
        <ConfirmModal
          titulo="¿Limpiar la venta?"
          filas={[{ etiqueta: "Prendas que se quitan", valor: `${unidades} u.` }]}
          aviso="Se vacía la venta y se borran los datos cargados (descuento, seña, clienta y notas). El stock no se toca."
          textoConfirmar="Limpiar venta"
          onConfirmar={() => {
            limpiar();
            setErrores({});
            setPaso(null);
          }}
          onCerrar={() => setLimpiando(false)}
        />
      )}
    </div>
  );
}
