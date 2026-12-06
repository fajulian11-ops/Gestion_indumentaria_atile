import Button from "../ui/Button";
import Modal from "../ui/Modal";
import { pesos } from "../../utils/format";
import type { Proveedor } from "../../types";

const fila = "flex flex-wrap items-center justify-between gap-3 border-t border-linea py-2.5 text-sm first:border-t-0";

type Props = { proveedor: Proveedor; onEditar: () => void; onEliminar: () => void; onCerrar: () => void };

// Todo lo del proveedor, con los botones para editarlo o eliminarlo.
export default function SupplierDetailModal({ proveedor: p, onEditar, onEliminar, onCerrar }: Props) {
  return (
    <Modal titulo={p.nombre} onCerrar={onCerrar}>
      <div className={fila}><span>Teléfono</span><b>{p.telefono || "—"}</b></div>
      <div className={fila}><span>Ciudad</span><b>{p.ciudad || "—"}</b></div>
      <div className={fila}><span>Compras</span><b>{p.compras}</b></div>
      <div className={fila}><span>Última compra</span><b>{p.ultimaCompra ?? "—"}</b></div>
      <div className={fila}><span>Total comprado</span><b>{pesos(p.totalComprado)}</b></div>
      <div className="pie-ventana mt-5 flex flex-wrap justify-end gap-2.5">
        <Button variante="secundario" className="sm:mr-auto" onClick={onEliminar}>Eliminar</Button>
        <Button variante="secundario" onClick={onEditar}>Editar</Button>
        <Button onClick={onCerrar}>Cerrar</Button>
      </div>
    </Modal>
  );
}
