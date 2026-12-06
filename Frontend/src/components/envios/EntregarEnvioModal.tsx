import { useState } from "react";
import FormModal from "../ui/FormModal";
import Segmentado from "../ui/Segmentado";
import { mediosPago } from "../../data/catalogos";
import { useDatos } from "../../store/DatosContext";
import { pesos } from "../../utils/format";
import type { Envio } from "../../types";

// El monto (último texto de cada renglón) no se corta.
const fila = "flex items-center justify-between gap-3 text-sm [&>span:last-child]:shrink-0 [&>span:last-child]:whitespace-nowrap";

// Al entregar se cierra la venta: se cobra todo lo que falta (con el medio que se elija) y el envío.
export default function EntregarEnvioModal({ envio: e, onCerrar }: { envio: Envio; onCerrar: () => void }) {
  const { entregarEnvio } = useDatos();
  const [medio, setMedio] = useState(mediosPago[0]);
  const conSaldo = e.saldo > 0;

  const guardar = async () => {
    await entregarEnvio(e.id, { medioPago: conSaldo ? medio : undefined });
    return true;
  };

  return (
    <FormModal titulo={`¿Se entregó el envío de ${e.clienta}?`} textoGuardar={`Entregado · cobrar ${pesos(e.aCobrar)}`} textoCerrar="Volver" onGuardar={guardar} onCerrar={onCerrar}>
      <p className="-mt-2 text-[13px] text-apagado">{e.codigo} · {e.direccion}</p>
      <div className="flex flex-col gap-1.5 rounded-xl bg-fondo px-4 py-3.5">
        <div className={fila}><span className="text-apagado">Prendas</span><span>{pesos(e.subtotal)}</span></div>
        {e.descuento > 0 && <div className={fila}><span className="text-apagado">Descuento</span><span>− {pesos(e.descuento)}</span></div>}
        <div className={fila}><span className="text-apagado">Envío</span><span>{pesos(e.costoEnvio)}</span></div>
        <div className={`${fila} border-t border-borde pt-1.5 font-semibold`}><span>Total a pagar</span><span>{pesos(e.totalAPagar)}</span></div>
        {e.pagos.filter((p) => p.monto !== 0).map((p) => (
          <div key={p.id} className={fila}><span className="text-apagado">Ya cobrado ({p.concepto.toLowerCase()} · {p.medioPago} · {p.fecha})</span><span>− {pesos(p.monto)}</span></div>
        ))}
        <div className={`${fila} mt-1 border-t border-borde pt-2 text-lg font-bold text-bordo`}><span>A cobrar ahora</span><span>{pesos(e.aCobrar)}</span></div>
      </div>

      {conSaldo ? (
        <Segmentado etiqueta="¿Cómo pagó?" opciones={mediosPago.map((m) => ({ valor: m, texto: m }))} valor={medio} onCambiar={setMedio} />
      ) : (
        <p className="text-[13px] text-apagado">Las prendas ya están pagas: solo falta cobrar el envío.</p>
      )}
      <p className="text-xs leading-relaxed text-apagado">
        La venta queda cerrada y paga.{e.costoEnvio > 0 && ` De los ${pesos(e.aCobrar)}, los ${pesos(e.costoEnvio)} del envío no suman a la ganancia ni a los gastos.`}
      </p>
    </FormModal>
  );
}
