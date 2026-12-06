import { useState } from "react";
import Aviso from "../ui/Aviso";
import FormModal from "../ui/FormModal";
import { SelectField, TextField } from "../ui/Field";
import { destinosPrenda, motivosDevolucion } from "../../data/catalogos";
import { useDatos } from "../../store/DatosContext";
import { aEntero, pesos } from "../../utils/format";
import type { Venta } from "../../types";

const etiqueta = (i: Venta["items"][number]) => `${i.producto} ${i.talle} · ${i.color}`;

// Devolución de una prenda de una venta ya registrada. El servidor valida que no se devuelva más de lo vendido.
export default function DevolucionModal({ venta, onCerrar }: { venta: Venta; onCerrar: () => void }) {
  const { registrarDevolucion } = useDatos();
  const devolvibles = venta.items.filter((i) => i.devolubles > 0);
  const [prenda, setPrenda] = useState(devolvibles[0] ? etiqueta(devolvibles[0]) : "");
  const [cantidad, setCantidad] = useState("1");
  const [motivo, setMotivo] = useState(motivosDevolucion[0]);
  const [destino, setDestino] = useState(destinosPrenda[0]);
  const [errores, setErrores] = useState<Record<string, string>>({});

  const item = devolvibles.find((i) => etiqueta(i) === prenda) ?? devolvibles[0];
  const n = aEntero(cantidad);
  // Si la venta tuvo descuento, cada prenda vale su parte proporcional (así lo calcula el servidor).
  const proporcion = venta.subtotal > 0 ? venta.total / venta.subtotal : 1;
  const estimado = item && n > 0 ? Math.round(n * item.precio * proporcion) : 0;

  const guardar = async () => {
    const e: Record<string, string> = {};
    if (!item) return false;
    if (!(n > 0)) e.cantidad = "Escribí una cantidad mayor a cero.";
    else if (n > item.devolubles) e.cantidad = `No podés devolver más de lo disponible (máximo ${item.devolubles}).`;
    setErrores(e);
    if (Object.keys(e).length) return false;
    await registrarDevolucion({ ventaId: venta.id, itemId: item.id, cantidad: n, motivo, destino });
    return true;
  };

  return (
    <FormModal titulo={`Devolución · ${venta.codigo}`} textoGuardar="Confirmar devolución" onGuardar={guardar} onCerrar={onCerrar}>
      {!item ? (
        <Aviso tipo="aviso">Todas las prendas de esta venta ya se devolvieron o cambiaron.</Aviso>
      ) : (
        <>
          <SelectField etiqueta="Prenda a devolver" opciones={devolvibles.map(etiqueta)} value={etiqueta(item)} onChange={(e) => setPrenda(e.target.value)} />
          <TextField etiqueta={`Cantidad a devolver (máximo ${item.devolubles})`} inputMode="numeric" value={cantidad} onChange={(e) => setCantidad(e.target.value)} error={errores.cantidad} />
          <SelectField etiqueta="Motivo" opciones={motivosDevolucion} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          <SelectField etiqueta="Destino de la prenda" opciones={destinosPrenda} value={destino} onChange={(e) => setDestino(e.target.value)} />
          <div className="flex items-center justify-between gap-3 rounded-xl bg-fondo px-4 py-3 text-sm">
            <span className="text-apagado">Importe estimado a devolver</span>
            <b className="text-base">{pesos(estimado)}</b>
          </div>
          <Aviso>El servidor revierte lo recaudado del lote de origen. Si la prenda queda fuera de stock, no se genera ninguna recaudación.</Aviso>
        </>
      )}
    </FormModal>
  );
}
