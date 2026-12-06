import { useState } from "react";
import Button from "../ui/Button";
import Card from "../ui/Card";
import Chip from "../ui/Chip";
import ConfirmModal from "../ui/ConfirmModal";
import FilaResumen from "../ui/FilaResumen";
import Modal from "../ui/Modal";
import Vacio from "../ui/Vacio";
import { chipPorTipo } from "../../data/catalogos";
import { useDatos } from "../../store/DatosContext";
import { pesos } from "../../utils/format";
import type { Devolucion } from "../../types";

const fila = "flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-linea py-2.5 text-sm first:border-t-0";

// Devoluciones y cambios registrados: la prenda, la fecha y el importe. «Ver detalle» muestra todo y permite eliminarlo.
export default function ReturnsList() {
  const { devoluciones, eliminarDevolucion } = useDatos();
  const [viendo, setViendo] = useState<Devolucion | null>(null);
  const [eliminando, setEliminando] = useState<Devolucion | null>(null);
  return (
    <Card>
      <h2 className="mb-2 text-base font-semibold">Devoluciones y cambios registrados</h2>
      {devoluciones.length === 0 ? (
        <Vacio>Todavía no hay devoluciones ni cambios.</Vacio>
      ) : (
        <ul aria-label="Devoluciones y cambios registrados">
          {devoluciones.map((d) => (
            <FilaResumen
              key={d.id}
              titulo={
                <span className="inline-flex flex-wrap items-center gap-2">
                  <Chip tipo={chipPorTipo[d.tipo]}>{d.tipo}</Chip>
                  <span>{d.detalle}</span>
                </span>
              }
              detalle={`${d.fecha} · ${d.ventaCodigo} · por ${d.responsable}`}
              monto={pesos(d.importe)}
              textoBoton="Ver detalle"
              textoBotonCorto="Ver"
              etiquetaBoton={`Ver detalle de ${d.tipo === "Cambio" ? "el cambio" : "la devolución"} de ${d.ventaCodigo}`}
              onClick={() => setViendo(d)}
            />
          ))}
        </ul>
      )}

      {viendo && (
        <Modal titulo={viendo.tipo === "Cambio" ? "Cambio" : "Devolución"} onCerrar={() => setViendo(null)}>
          <div className={fila}><span className="text-apagado">Fecha</span><span>{viendo.fecha}</span></div>
          <div className={fila}><span className="text-apagado">Tipo</span><Chip tipo={chipPorTipo[viendo.tipo]}>{viendo.tipo}</Chip></div>
          <div className={fila}><span className="text-apagado">Venta</span><span>{viendo.ventaCodigo}</span></div>
          <div className={fila}><span className="text-apagado">Detalle</span><span className="text-right">{viendo.detalle}</span></div>
          <div className={fila}><span className="text-apagado">Responsable</span><span>{viendo.responsable}</span></div>
          <div className={`${fila} text-base`}><span className="font-semibold">Importe</span><b>{pesos(viendo.importe)}</b></div>
          <div className="pie-ventana mt-5 flex flex-wrap justify-end gap-2.5">
            <Button variante="secundario" className="sm:mr-auto" onClick={() => { setEliminando(viendo); setViendo(null); }}>Eliminar</Button>
            <Button onClick={() => setViendo(null)}>Cerrar</Button>
          </div>
        </Modal>
      )}
      {eliminando && (
        <ConfirmModal titulo={`¿Eliminar ${eliminando.tipo === "Cambio" ? "el cambio" : "la devolución"}?`} filas={[{ etiqueta: "Detalle", valor: eliminando.detalle }]} textoConfirmar="Eliminar" aviso="El servidor revierte el efecto de esta operación en el stock y en los lotes." onConfirmar={() => eliminarDevolucion(eliminando.id)} onCerrar={() => setEliminando(null)} />
      )}
    </Card>
  );
}
