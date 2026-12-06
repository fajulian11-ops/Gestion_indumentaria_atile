import { useState } from "react";
import FormModal from "../ui/FormModal";
import { TextField } from "../ui/Field";
import { useDatos } from "../../store/DatosContext";
import type { Proveedor } from "../../types";

export default function SupplierFormModal({ proveedor, onCerrar }: { proveedor?: Proveedor; onCerrar: () => void }) {
  const { crearProveedor, editarProveedor } = useDatos();
  const [nombre, setNombre] = useState(proveedor?.nombre ?? "");
  const [telefono, setTelefono] = useState(proveedor?.telefono ?? "");
  const [ciudad, setCiudad] = useState(proveedor?.ciudad ?? "");
  const [error, setError] = useState("");

  const guardar = async () => {
    if (!nombre.trim()) {
      setError("Escribí el nombre del proveedor.");
      return false;
    }
    const datos = { nombre: nombre.trim(), telefono: telefono.trim(), ciudad: ciudad.trim() };
    if (proveedor) await editarProveedor(proveedor.id, datos);
    else await crearProveedor(datos);
    return true;
  };

  return (
    <FormModal titulo={proveedor ? "Editar proveedor" : "Nuevo proveedor"} textoGuardar="Guardar" onGuardar={guardar} onCerrar={onCerrar}>
      <TextField etiqueta="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} error={error} />
      <TextField etiqueta="Teléfono (opcional)" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
      <TextField etiqueta="Ciudad (opcional)" value={ciudad} onChange={(e) => setCiudad(e.target.value)} />
    </FormModal>
  );
}
