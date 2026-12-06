import { useState } from "react";
import Aviso from "../ui/Aviso";
import FormModal from "../ui/FormModal";
import { AreaField } from "../ui/Field";
import { diaLargo } from "./estados";
import { useDatos } from "../../store/DatosContext";
import { pesos } from "../../utils/format";
import type { Envio } from "../../types";

const fila = "grid grid-cols-[140px_minmax(0,1fr)] gap-2 text-sm";

// Cancelar un envío anula su venta: pide el motivo, que queda guardado en el envío junto con quién lo canceló (la persona logueada).
export default function CancelarEnvioModal({ envio: e, onCerrar }: { envio: Envio; onCerrar: () => void }) {
  const { cancelarEnvio } = useDatos();
  const [motivo, setMotivo] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const unidades = e.items.reduce((s, i) => s + i.cantidad, 0);

  const guardar = async () => {
    const er: Record<string, string> = {};
    if (!motivo.trim()) er.motivo = "Anotá el motivo de la cancelación.";
    setErrores(er);
    if (Object.keys(er).length > 0) return false;
    await cancelarEnvio(e.id, { motivo: motivo.trim() });
    return true;
  };

  return (
    <FormModal titulo={`¿Cancelar el envío de ${e.clienta}?`} textoGuardar="Cancelar envío y anular venta" textoCerrar="Volver" onGuardar={guardar} onCerrar={onCerrar}>
      <div className="flex flex-col gap-2">
        <div className={fila}><span className="text-apagado">Venta</span><span>{e.codigo}</span></div>
        <div className={fila}><span className="text-apagado">Fecha del envío</span><span>{diaLargo(e.fechaISO)}</span></div>
        <div className={fila}><span className="text-apagado">Prendas</span><span>{e.items.map((i) => `${i.producto} ${i.talle}${i.cantidad > 1 ? ` ×${i.cantidad}` : ""}`).join(", ")}</span></div>
        {e.pagado > 0 && <div className={fila}><span className="text-apagado">Cobrado</span><span>{pesos(e.pagado)} · {e.medios}</span></div>}
      </div>
      <Aviso tipo="aviso">
        Se anula la venta {e.codigo}: {unidades === 1 ? "la prenda vuelve" : `las ${unidades} prendas vuelven`} al stock{e.pagado > 0 ? ` y lo cobrado (${pesos(e.pagado)}) se revierte` : ""}. El envío queda en gris como «Cancelado».
      </Aviso>
      <AreaField etiqueta="Motivo de la cancelación" maxLength={300} value={motivo} onChange={(ev) => setMotivo(ev.target.value)} error={errores.motivo && !motivo.trim() ? errores.motivo : undefined} />
    </FormModal>
  );
}
