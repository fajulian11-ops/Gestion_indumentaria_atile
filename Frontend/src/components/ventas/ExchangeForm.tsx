import { useState } from "react";
import Aviso from "../ui/Aviso";
import FormModal from "../ui/FormModal";
import Segmentado from "../ui/Segmentado";
import { SelectField } from "../ui/Field";
import { mediosPago } from "../../data/catalogos";
import { useDatos } from "../../store/DatosContext";
import { pesos } from "../../utils/format";
import type { Venta } from "../../types";

const etiqueta = (i: Venta["items"][number]) => `${i.producto} ${i.talle} · ${i.color}`;

// Cambio: la clienta entrega una prenda de la venta y se lleva otra (solo las que tienen stock y precio).
export default function CambioModal({ venta, onCerrar }: { venta: Venta; onCerrar: () => void }) {
  const { productos, registrarCambio } = useDatos();
  const cambiables = venta.items.filter((i) => i.devolubles > 0);
  const nuevas = productos
    .filter((p) => p.activo && p.precio > 0)
    .flatMap((p) => p.variantes.filter((v) => v.stock > 0).map((v) => ({ id: v.id, etiqueta: `${p.nombre} · ${v.talle} · ${v.color}`, precio: p.precio })));
  const [entregada, setEntregada] = useState(cambiables[0] ? etiqueta(cambiables[0]) : "");
  const [nueva, setNueva] = useState(nuevas[0]?.etiqueta ?? "");
  const [medio, setMedio] = useState(mediosPago[0]);

  const item = cambiables.find((i) => etiqueta(i) === entregada) ?? cambiables[0];
  const elegida = nuevas.find((n) => n.etiqueta === nueva) ?? nuevas[0];
  // Diferencia provisional: el servidor calcula y registra la definitiva. Si la venta tuvo descuento,
  // la prenda entregada vale su parte proporcional.
  const proporcion = venta.subtotal > 0 ? venta.total / venta.subtotal : 1;
  const valorEntregada = item ? Math.round(item.precio * proporcion) : 0;
  const diferencia = item && elegida ? elegida.precio - valorEntregada : 0;

  const guardar = async () => {
    if (!item || !elegida) return false;
    await registrarCambio({ ventaId: venta.id, itemId: item.id, nuevaVarianteId: elegida.id, medioPago: medio });
    return true;
  };

  return (
    <FormModal titulo={`Cambio · ${venta.codigo}`} textoGuardar="Confirmar cambio" onGuardar={guardar} onCerrar={onCerrar}>
      {!item ? (
        <Aviso tipo="aviso">Todas las prendas de esta venta ya se devolvieron o cambiaron.</Aviso>
      ) : !elegida ? (
        <Aviso tipo="aviso">No hay prendas con stock y precio para entregar a cambio.</Aviso>
      ) : (
        <>
          <SelectField etiqueta="Prenda que entrega la clienta" opciones={cambiables.map(etiqueta)} value={etiqueta(item)} onChange={(e) => setEntregada(e.target.value)} />
          <SelectField etiqueta="Prenda nueva que se lleva" opciones={nuevas.map((n) => n.etiqueta)} value={elegida.etiqueta} onChange={(e) => setNueva(e.target.value)} />
          <div className="flex flex-col gap-1 rounded-xl bg-fondo px-4 py-3 text-sm">
            <span className="text-apagado">Precio nuevo {pesos(elegida.precio)} − prenda entregada {pesos(valorEntregada)}{proporcion < 1 ? " (con el descuento de la venta)" : ""}</span>
            <b className="text-base text-bordo">{diferencia >= 0 ? "A cobrar" : "A devolver"} {pesos(Math.abs(diferencia))} (provisional)</b>
          </div>
          {diferencia !== 0 && (
            <Segmentado etiqueta="Medio de pago de la diferencia" opciones={mediosPago.slice(0, 3).map((m) => ({ valor: m, texto: m }))} valor={medio} onCambiar={setMedio} />
          )}
          <Aviso>El servidor evita duplicar la venta: solo suma la diferencia cobrada a la recaudación del lote.</Aviso>
        </>
      )}
    </FormModal>
  );
}
