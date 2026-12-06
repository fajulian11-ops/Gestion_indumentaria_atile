import { useState } from "react";
import FormModal from "../ui/FormModal";
import { SelectField, TextField } from "../ui/Field";
import { useDatos } from "../../store/DatosContext";
import type { Producto } from "../../types";

export default function ProductFormModal({ producto, onCerrar }: { producto: Producto; onCerrar: () => void }) {
  const { editarProducto, categorias } = useDatos();
  const [nombre, setNombre] = useState(producto.nombre);
  const [codigo, setCodigo] = useState(producto.codigo);
  const [categoria, setCategoria] = useState(producto.categoria);
  const [descripcion, setDescripcion] = useState(producto.descripcion);
  const [errores, setErrores] = useState<Record<string, string>>({});

  const guardar = async () => {
    const e: Record<string, string> = {};
    if (!nombre.trim()) e.nombre = "Escribí el nombre.";
    if (!codigo.trim()) e.codigo = "Escribí un código.";
    setErrores(e);
    if (Object.keys(e).length) return false;
    await editarProducto(producto.id, { nombre: nombre.trim(), codigo: codigo.trim().toUpperCase(), categoria, descripcion: descripcion.trim() });
    return true;
  };

  return (
    <FormModal titulo="Editar producto" textoGuardar="Guardar" onGuardar={guardar} onCerrar={onCerrar}>
      <TextField etiqueta="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} error={errores.nombre} />
      <div className="grid grid-cols-2 gap-3.5">
        <TextField etiqueta="Código" value={codigo} onChange={(e) => setCodigo(e.target.value)} error={errores.codigo} />
        <SelectField etiqueta="Categoría" opciones={categorias.map((c) => c.nombre)} value={categoria} onChange={(e) => setCategoria(e.target.value)} />
      </div>
      <TextField etiqueta="Descripción (opcional)" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
      <p className="text-xs text-apagado">El precio de venta se define en Costos y precios.</p>
    </FormModal>
  );
}
