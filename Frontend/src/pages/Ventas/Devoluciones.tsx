import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Aviso from "../../components/ui/Aviso";
import Button from "../../components/ui/Button";
import SaleSearch from "../../components/ventas/SaleSearch";
import DevolucionModal from "../../components/ventas/ReturnForm";
import CambioModal from "../../components/ventas/ExchangeForm";
import CobrarSaldoModal from "../../components/ventas/CobrarSaldoModal";
import ReturnsList from "../../components/ventas/ReturnsList";
import VentaDetalleModal from "../../components/ventas/VentaDetalleModal";
import { useDatos } from "../../store/DatosContext";
import { pesos } from "../../utils/format";

type Ventana = "detalle" | "devolucion" | "cambio" | "cobrar" | null;

// Devoluciones y cambios: se busca la venta, se ve su detalle y desde ahí se elige devolución o cambio (cada uno en su ventana).
export default function Devoluciones() {
  const navigate = useNavigate();
  const { ventas } = useDatos();
  const [ventaId, setVentaId] = useState<number | null>(null);
  const [ventana, setVentana] = useState<Ventana>(null);
  // Siempre la versión actual de la venta (cambia después de una devolución o de cobrar el saldo).
  const venta = ventas.find((v) => v.id === ventaId) ?? null;
  const cerrar = () => { setVentana(null); setVentaId(null); };
  const quedanPrendas = venta ? venta.items.some((i) => i.devolubles > 0) : false;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight">Devoluciones y cambios</h1>
          <p className="mt-1 text-xs text-apagado">Sobre una venta ya registrada</p>
        </div>
        <Button variante="secundario" onClick={() => navigate("/ventas")}>Volver a ventas</Button>
      </header>

      <SaleSearch ventas={ventas} onVer={(v) => { setVentaId(v.id); setVentana("detalle"); }} />
      <ReturnsList />

      <Aviso tipo="aviso">
        Cada operación se guarda en el historial con fecha, hora y la dueña que la realizó. No se puede procesar dos veces la misma devolución.
      </Aviso>

      {venta && ventana === "detalle" && (
        <VentaDetalleModal
          venta={venta}
          onCerrar={cerrar}
          extra={
            venta.saldo > 0 ? (
              <Aviso tipo="aviso">Esta venta tiene un saldo pendiente de {pesos(venta.saldo)}: cobralo antes de devolver o cambiar.</Aviso>
            ) : !quedanPrendas ? (
              <Aviso tipo="aviso">Todas las prendas de esta venta ya se devolvieron o cambiaron.</Aviso>
            ) : null
          }
          acciones={
            <>
              <Button variante="secundario" className="sm:mr-auto" onClick={cerrar}>Cancelar</Button>
              {venta.saldo > 0 ? (
                venta.envioId === null && <Button onClick={() => setVentana("cobrar")}>Cobrar saldo</Button>
              ) : (
                <>
                  <Button variante="secundario" disabled={!quedanPrendas} onClick={() => setVentana("cambio")}>Cambio</Button>
                  <Button disabled={!quedanPrendas} onClick={() => setVentana("devolucion")}>Devolución</Button>
                </>
              )}
            </>
          }
        />
      )}
      {venta && ventana === "devolucion" && <DevolucionModal venta={venta} onCerrar={cerrar} />}
      {venta && ventana === "cambio" && <CambioModal venta={venta} onCerrar={cerrar} />}
      {venta && ventana === "cobrar" && <CobrarSaldoModal venta={venta} onCerrar={() => setVentana("detalle")} />}
    </div>
  );
}
