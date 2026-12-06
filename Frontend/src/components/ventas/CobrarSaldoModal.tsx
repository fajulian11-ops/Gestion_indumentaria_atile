import { useState } from "react";
import FormModal from "../ui/FormModal";
import { SelectField, TextField } from "../ui/Field";
import { mediosPago } from "../../data/catalogos";
import { useDatos } from "../../store/DatosContext";
import { aEntero, pesos } from "../../utils/format";
import type { Venta } from "../../types";

const fila = "flex items-center justify-between gap-3 border-t border-linea py-2 text-sm first:border-t-0";

// Registra el pago del saldo de una seña (todo lo que falta o una parte).
type Props = {
  venta: Venta;
  onCerrar: () => void;
  /** Después de registrar el pago, con lo que todavía queda por cobrar (0 si se cobró todo). */
  onCobrado?: (resta: number) => void;
};

export default function CobrarSaldoModal({ venta, onCerrar, onCobrado }: Props) {
  const { cobrarVenta } = useDatos();
  const [monto, setMonto] = useState(String(venta.saldo));
  const [medio, setMedio] = useState(mediosPago[0]);
  const [errores, setErrores] = useState<Record<string, string>>({});

  const guardar = async () => {
    const m = aEntero(monto);
    const e: Record<string, string> = {};
    if (!(m > 0)) e.monto = "Escribí un monto mayor a cero.";
    else if (m > venta.saldo) e.monto = `No puede superar lo que falta cobrar (${pesos(venta.saldo)}).`;
    setErrores(e);
    if (Object.keys(e).length > 0) return false;
    await cobrarVenta(venta.id, { monto: m, medioPago: medio });
    onCobrado?.(venta.saldo - m);
    return true;
  };

  const restante = venta.saldo - (aEntero(monto) || 0);
  return (
    <FormModal titulo={`Cobrar saldo · ${venta.codigo}`} textoGuardar="Registrar pago" onGuardar={guardar} onCerrar={onCerrar}>
      <div>
        {venta.clienta && <div className={fila}><span>Clienta</span><b>{venta.clienta}</b></div>}
        <div className={fila}><span>Total de la venta</span><b>{pesos(venta.total)}</b></div>
        <div className={fila}><span>Cobrado hasta ahora</span><b>{pesos(venta.pagado)}</b></div>
        <div className={fila}><span>Saldo pendiente</span><b className="text-bordo">{pesos(venta.saldo)}</b></div>
      </div>
      <TextField etiqueta="Monto que abona ahora" inputMode="numeric" value={monto} onChange={(e) => setMonto(e.target.value)} error={errores.monto} />
      {restante > 0 && restante < venta.saldo && <p className="-mt-2 text-xs text-apagado">Después de este pago quedan {pesos(restante)} por cobrar.</p>}
      <SelectField etiqueta="Medio de pago" opciones={mediosPago} value={medio} onChange={(e) => setMedio(e.target.value)} />
    </FormModal>
  );
}
