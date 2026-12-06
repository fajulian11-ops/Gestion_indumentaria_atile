import TablaResponsive from "../ui/TablaResponsive";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import { pesos } from "../../utils/format";
import type { Compra } from "../../types";

export default function PurchaseDetailModal({ compra, onEliminar, onCerrar }: { compra: Compra; onEliminar?: () => void; onCerrar: () => void }) {
  const fila = "flex justify-between gap-3 border-t border-linea py-2.5 text-sm";
  return (
    <Modal titulo={`Compra del ${compra.fecha}`} onCerrar={onCerrar}>
      <p className="-mt-2 mb-3 text-xs text-apagado">{compra.proveedor} · registró {compra.responsable}</p>
      <TablaResponsive>
        <table className="w-full min-w-80 border-collapse text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold text-apagado">
              <th className="pb-2">Prenda</th>
              <th className="pb-2 text-right">Cant.</th>
              <th className="pb-2 text-right">Precio</th>
            </tr>
          </thead>
          <tbody>
            {compra.items.map((i, n) => (
              <tr key={n} className="border-t border-linea">
                <td className="py-2.5">{i.producto} · {i.talle} · {i.color}</td>
                <td className="text-right">{i.cantidad}</td>
                <td className="text-right">{pesos(i.precio)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TablaResponsive>
      <div className={`${fila} mt-2`}><span>Subtotal</span><b>{pesos(compra.subtotal)}</b></div>
      <div className={fila}><span>Envío</span><b>{pesos(compra.envio)}</b></div>
      <div className={fila}><span>Otros gastos</span><b>{pesos(compra.otrosGastos)}</b></div>
      <div className={`${fila} text-base`}><span>Total</span><b>{pesos(compra.total)}</b></div>
      <div className="pie-ventana mt-4 flex flex-wrap justify-end gap-2.5">
        {onEliminar && <Button variante="secundario" className="sm:mr-auto" onClick={onEliminar}>Eliminar compra</Button>}
        <Button onClick={onCerrar}>Cerrar</Button>
      </div>
    </Modal>
  );
}
