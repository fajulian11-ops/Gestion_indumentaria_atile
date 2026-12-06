import { useState } from "react";
import FilaResumen from "../ui/FilaResumen";
import Card from "../ui/Card";
import ConfirmModal from "../ui/ConfirmModal";
import Vacio from "../ui/Vacio";
import PurchaseDetailModal from "./PurchaseDetailModal";
import { useDatos } from "../../store/DatosContext";
import { pesos } from "../../utils/format";
import type { Compra } from "../../types";

export default function PreviousPurchases() {
  const { compras, eliminarCompra } = useDatos();
  const [viendo, setViendo] = useState<Compra | null>(null);
  const [eliminando, setEliminando] = useState<Compra | null>(null);

  return (
    <Card>
      <h2 className="mb-2 text-base font-semibold">Compras anteriores</h2>
      {compras.length === 0 ? (
        <Vacio>Todavía no hay compras registradas.</Vacio>
      ) : (
        <ul aria-label="Compras anteriores">
          {compras.map((c) => (
            <FilaResumen
              key={c.id}
              titulo={c.proveedor}
              detalle={`${c.fecha} · ${c.cantidadPrendas} prendas · por ${c.responsable}`}
              monto={pesos(c.total)}
              montoDetalle="total"
              textoBoton="Ver detalle"
              textoBotonCorto="Ver"
              etiquetaBoton={`Ver compra del ${c.fecha}`}
              onClick={() => setViendo(c)}
            />
          ))}
        </ul>
      )}
      {viendo && <PurchaseDetailModal compra={viendo} onEliminar={() => { setEliminando(viendo); setViendo(null); }} onCerrar={() => setViendo(null)} />}
      {eliminando && (
        <ConfirmModal
          titulo="¿Eliminar la compra?"
          filas={[{ etiqueta: "Fecha", valor: eliminando.fecha }, { etiqueta: "Proveedor", valor: eliminando.proveedor }, { etiqueta: "Total", valor: pesos(eliminando.total) }]}
          aviso="Solo se puede eliminar si todavía no se vendió ni ajustó ninguna prenda de esta compra. El servidor descuenta su stock y deja sus lotes fuera de las cuentas."
          textoConfirmar="Eliminar"
          onConfirmar={() => eliminarCompra(eliminando.id)}
          onCerrar={() => setEliminando(null)}
        />
      )}
    </Card>
  );
}
