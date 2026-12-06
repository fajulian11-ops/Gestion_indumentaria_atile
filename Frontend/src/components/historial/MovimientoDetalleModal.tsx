import Button from "../ui/Button";
import Chip from "../ui/Chip";
import Modal from "../ui/Modal";
import { chipPorTipo } from "../../data/catalogos";
import { pesos } from "../../utils/format";
import type { RegistroHistorial } from "../../types";

const fila = "flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-linea py-2.5 text-sm first:border-t-0";

// Detalle de un movimiento: qué pasó, quién lo hizo y por cuánto. Lo usan el Historial y el Dashboard.
export default function MovimientoDetalleModal({ registro, onCerrar }: { registro: RegistroHistorial; onCerrar: () => void }) {
  return (
    <Modal titulo="Movimiento" onCerrar={onCerrar}>
      <div className={fila}><span className="text-apagado">Fecha y hora</span><span>{registro.fecha}</span></div>
      <div className={fila}><span className="text-apagado">Tipo</span><Chip tipo={chipPorTipo[registro.tipo] ?? "ajuste"}>{registro.tipo}</Chip></div>
      <div className="border-t border-linea py-2.5 text-sm">
        <div className="mb-1 text-apagado">Detalle</div>
        <p className="leading-relaxed">{registro.detalle}</p>
      </div>
      <div className={fila}><span className="text-apagado">Responsable</span><span>{registro.responsable}</span></div>
      <div className={`${fila} text-base`}><span className="font-semibold">Importe</span><b>{registro.importe === null ? "—" : pesos(registro.importe)}</b></div>
      <div className="pie-ventana mt-5 flex justify-end">
        <Button onClick={onCerrar}>Cerrar</Button>
      </div>
    </Modal>
  );
}
