import { useState } from "react";
import Aviso from "../ui/Aviso";
import FormModal from "../ui/FormModal";
import { SelectField, TextField } from "../ui/Field";
import { motivosAjuste } from "../../data/catalogos";
import { useDatos } from "../../store/DatosContext";
import { aEnteroConSigno } from "../../utils/format";
import type { Producto, Variante } from "../../types";

const SIN_MOTIVO = "Elegí un motivo";

type Props = { producto: Producto; variante: Variante; onCerrar: () => void };

export default function AjusteModal({ producto, variante, onCerrar }: Props) {
  const { ajustarStock } = useDatos();
  const [cambio, setCambio] = useState("");
  const [motivo, setMotivo] = useState(SIN_MOTIVO);
  const [descripcion, setDescripcion] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});

  const delta = aEnteroConSigno(cambio);
  // Cantidad resultante provisional: el servidor valida y devuelve el stock definitivo.
  const resultante = Number.isNaN(delta) ? variante.stock : variante.stock + delta;

  const guardar = async () => {
    const e: Record<string, string> = {};
    if (Number.isNaN(delta) || delta === 0) e.cambio = "Escribí cuántas unidades se suman o restan (ej.: −1 o +3).";
    else if (resultante < 0) e.cambio = "La cantidad resultante no puede ser negativa.";
    if (motivo === SIN_MOTIVO) e.motivo = "El motivo es obligatorio.";
    if (motivo === "Otro" && !descripcion.trim()) e.descripcion = "Contanos qué pasó.";
    setErrores(e);
    if (Object.keys(e).length) return false;
    await ajustarStock(producto.id, variante.id, { cambio: delta, motivo, descripcion: descripcion.trim() });
    return true;
  };

  return (
    <FormModal titulo="Ajuste de stock" textoGuardar="Confirmar ajuste" onGuardar={guardar} onCerrar={onCerrar}>
      <p className="-mt-2 text-xs text-apagado">{producto.nombre} · {variante.talle} · {variante.color}</p>
      <div className="grid grid-cols-3 gap-3">
        <TextField etiqueta="Cantidad anterior" value={variante.stock} readOnly />
        <TextField etiqueta="Cantidad modificada" placeholder="Ej: −1" value={cambio} onChange={(e) => setCambio(e.target.value)} error={errores.cambio} />
        <TextField etiqueta="Resultante (provisional)" value={resultante} readOnly />
      </div>
      <SelectField etiqueta="Motivo del ajuste (obligatorio)" opciones={[SIN_MOTIVO, ...motivosAjuste]} value={motivo} onChange={(e) => setMotivo(e.target.value)} error={errores.motivo} />
      <TextField etiqueta={motivo === "Otro" ? "Descripción (obligatoria)" : "Descripción (opcional)"} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} error={errores.descripcion} />
      <Aviso tipo="aviso">El servidor registra la fecha y hora, y deja el ajuste en el historial.</Aviso>
    </FormModal>
  );
}
