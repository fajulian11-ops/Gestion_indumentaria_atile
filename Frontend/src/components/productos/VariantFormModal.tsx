import { useState } from "react";
import FormModal from "../ui/FormModal";
import { SelectField } from "../ui/Field";
import { useDatos } from "../../store/DatosContext";
import type { Producto, Variante } from "../../types";

type Props = { producto: Producto; variante: Variante; onCerrar: () => void };

// Solo corrige el talle o el color de una variante que ya existe: las variantes nuevas nacen de una compra.
export default function VariantFormModal({ producto, variante, onCerrar }: Props) {
  const { editarVariante, talles, colores } = useDatos();
  const [talle, setTalle] = useState(variante.talle);
  const [color, setColor] = useState(variante.color);
  const [error, setError] = useState("");

  const guardar = async () => {
    if (producto.variantes.some((v) => v.id !== variante.id && v.talle === talle && v.color === color)) {
      setError("Ya existe esa combinación de talle y color.");
      return false;
    }
    await editarVariante(producto.id, variante.id, { talle, color });
    return true;
  };

  return (
    <FormModal titulo="Corregir talle o color" textoGuardar="Guardar" onGuardar={guardar} onCerrar={onCerrar}>
      <p className="-mt-2 text-xs text-apagado">{producto.nombre} · el stock no se modifica acá</p>
      <div className="grid grid-cols-2 gap-3.5">
        <SelectField etiqueta="Talle" opciones={talles.map((t) => t.nombre)} value={talle} onChange={(e) => setTalle(e.target.value)} />
        <SelectField etiqueta="Color" opciones={colores.map((c) => c.nombre)} value={color} onChange={(e) => setColor(e.target.value)} error={error} />
      </div>
    </FormModal>
  );
}
