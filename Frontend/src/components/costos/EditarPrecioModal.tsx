import { useState } from "react";
import FormModal from "../ui/FormModal";
import { TextField } from "../ui/Field";
import { useDatos } from "../../store/DatosContext";
import { aEntero, pesos } from "../../utils/format";
import type { Producto } from "../../types";

const fila = "flex items-center justify-between gap-3 border-t border-linea py-2.5 text-sm first:border-t-0";

// Editar el precio final de una prenda. Muestra lo que calcula el servidor (costo real, precio recomendado, recargo y margen)
// y una vista previa de cómo quedarían con el precio nuevo. Al guardar queda anotado quién hizo el cambio.
export default function EditarPrecioModal({ producto: p, onCerrar }: { producto: Producto; onCerrar: () => void }) {
  const { guardarPrecios } = useDatos();
  const [texto, setTexto] = useState(p.precio > 0 ? String(p.precio) : "");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const c = p.costos;
  const nuevo = aEntero(texto);

  // Vista previa provisional; el definitivo lo devuelve el servidor al guardar.
  const previa = c && c.costoReal > 0 && nuevo > 0
    ? { recargo: Math.round(((nuevo - c.costoReal) / c.costoReal) * 100), margen: Math.round(((nuevo - c.costoReal) / nuevo) * 100) }
    : null;
  const cambia = nuevo > 0 && nuevo !== p.precio;

  const guardar = async () => {
    const e: Record<string, string> = {};
    if (!(nuevo > 0)) e.precio = "Escribí el precio final.";
    setErrores(e);
    if (Object.keys(e).length) return false;
    if (cambia) await guardarPrecios([{ productoId: p.id, precio: nuevo }]);
    return true;
  };

  return (
    <FormModal titulo={`Precio de ${p.nombre}`} textoGuardar="Guardar precio" onGuardar={guardar} onCerrar={onCerrar}>
      <div className="flex flex-col">
        <div className={fila}><span className="text-apagado">Costo real (último lote)</span><b>{c ? pesos(c.costoReal) : "—"}</b></div>
        <div className={fila}><span className="text-apagado">Precio recomendado</span><b>{c ? pesos(c.recomendado) : "—"}</b></div>
        <div className={fila}><span className="text-apagado">Precio actual</span><b>{p.precio > 0 ? pesos(p.precio) : "Sin precio"}</b></div>
        <div className={fila}><span className="text-apagado">Último cambio de precio</span><span className="text-right">{p.precioCambiadoPor ? `${p.precioCambiadoPor} · ${p.precioCambiadoEn ?? ""}` : "—"}</span></div>
        <div className={fila}><span className="text-apagado">Recargo sobre el costo</span><span>{c?.recargoPct == null ? "—" : `${c.recargoPct} %`}</span></div>
        <div className={fila}><span className="text-apagado">Margen sobre el precio</span><span className="font-semibold text-bordo">{c?.margenPct == null ? "—" : `${c.margenPct} %`}</span></div>
      </div>

      <TextField etiqueta="Precio final" inputMode="numeric" placeholder="$ 0" value={texto} onChange={(e) => setTexto(e.target.value)} error={errores.precio} />
      {cambia && previa && (
        <p className="-mt-1.5 text-xs text-apagado">
          Con {pesos(nuevo)}: recargo {previa.recargo} % · margen {previa.margen} %{c && nuevo < c.recomendado ? " · queda bajo lo recomendado" : ""} (vista previa).
        </p>
      )}
    </FormModal>
  );
}
