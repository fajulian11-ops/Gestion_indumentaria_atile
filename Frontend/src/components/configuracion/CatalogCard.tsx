import { useState, type FormEvent } from "react";
import Button from "../ui/Button";
import Card from "../ui/Card";
import ConfirmModal from "../ui/ConfirmModal";
import FormModal from "../ui/FormModal";
import Vacio from "../ui/Vacio";
import { TextField } from "../ui/Field";
import { mensajeError } from "../../utils/format";
import type { ItemCatalogo } from "../../types";

type Props = {
  titulo: string;
  descripcion: string;
  /** Texto de lo que se cuenta: "productos" o "variantes". */
  unidadUso: string;
  etiquetaNuevo: string;
  conTono?: boolean;
  items: ItemCatalogo[];
  onAgregar: (nombre: string, hex?: string) => Promise<void>;
  onEditar: (id: number, nombre: string, hex?: string) => Promise<void>;
  onEliminar: (id: number) => Promise<void>;
};

function Tono({ valor, onCambiar }: { valor: string; onCambiar: (hex: string) => void }) {
  return (
    <label className="flex flex-col gap-1.5 text-xs font-semibold text-apagado">
      Tono
      <input type="color" value={valor} onChange={(e) => onCambiar(e.target.value)} className="h-11 w-14 cursor-pointer rounded-[10px] border border-[#d9d0c7] bg-white p-1" />
    </label>
  );
}

function EditarModal({ item, conTono, onEditar, onCerrar }: { item: ItemCatalogo; conTono?: boolean; onEditar: Props["onEditar"]; onCerrar: () => void }) {
  const [nombre, setNombre] = useState(item.nombre);
  const [hex, setHex] = useState(item.hex ?? "#cccccc");
  const [error, setError] = useState("");
  const guardar = async () => {
    if (!nombre.trim()) {
      setError("Escribí un nombre.");
      return false;
    }
    await onEditar(item.id, nombre.trim(), conTono ? hex : undefined);
    return true;
  };
  return (
    <FormModal titulo={`Editar "${item.nombre}"`} textoGuardar="Guardar" onGuardar={guardar} onCerrar={onCerrar}>
      <div className="flex items-end gap-3.5">
        <TextField etiqueta="Nombre" className="flex-1" value={nombre} onChange={(e) => setNombre(e.target.value)} error={error} />
        {conTono && <Tono valor={hex} onCambiar={setHex} />}
      </div>
      {item.usos > 0 && <p className="text-xs text-apagado">Al cambiar el nombre, el servidor actualiza los {item.usos} {item.usos === 1 ? "registro" : "registros"} que lo usan.</p>}
    </FormModal>
  );
}

export default function CatalogCard({ titulo, descripcion, unidadUso, etiquetaNuevo, conTono, items, onAgregar, onEditar, onEliminar }: Props) {
  const [nuevo, setNuevo] = useState("");
  const [hex, setHex] = useState("#8e2f50");
  const [error, setError] = useState("");
  const [editando, setEditando] = useState<ItemCatalogo | null>(null);
  const [eliminando, setEliminando] = useState<ItemCatalogo | null>(null);

  const agregar = async (e: FormEvent) => {
    e.preventDefault();
    if (!nuevo.trim()) return setError("Escribí un nombre.");
    try {
      await onAgregar(nuevo.trim(), conTono ? hex : undefined);
      setError("");
      setNuevo("");
    } catch (err) {
      setError(mensajeError(err));
    }
  };

  return (
    <Card>
      <h2 className="text-base font-semibold">{titulo}</h2>
      <p className="mb-4 mt-1 text-xs text-apagado">{descripcion}</p>

      <form onSubmit={agregar} noValidate className="flex flex-wrap items-start gap-2.5">
        <TextField etiqueta={etiquetaNuevo} className="min-w-40 flex-1" value={nuevo} onChange={(e) => setNuevo(e.target.value)} error={error} />
        {conTono && <Tono valor={hex} onCambiar={setHex} />}
        <Button type="submit" className="mt-5">Agregar</Button>
      </form>

      {items.length === 0 ? (
        <Vacio>Todavía no cargaste ninguno.</Vacio>
      ) : (
        <ul className="mt-4">
          {items.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-linea py-2.5 text-sm">
              <span className="flex items-center gap-2 font-semibold">
                {i.hex && <span aria-hidden="true" className="inline-block size-3.5 rounded-full border border-[#cfc6bd]" style={{ backgroundColor: i.hex }} />}
                {i.nombre}
                <span className="text-xs font-normal text-apagado">{i.usos > 0 ? `${i.usos} ${unidadUso}` : "sin uso"}</span>
              </span>
              <span className="whitespace-nowrap">
                <Button variante="secundario" aria-label={`Editar ${i.nombre}`} onClick={() => setEditando(i)}>Editar</Button>{" "}
                <Button
                  variante="secundario"
                  aria-label={i.usos > 0 ? `No se puede eliminar ${i.nombre}: está en uso` : `Eliminar ${i.nombre}`}
                  disabled={i.usos > 0}
                  className="disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={() => setEliminando(i)}
                >
                  Eliminar
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {editando && <EditarModal item={editando} conTono={conTono} onEditar={onEditar} onCerrar={() => setEditando(null)} />}
      {eliminando && (
        <ConfirmModal titulo={`¿Eliminar "${eliminando.nombre}"?`} textoConfirmar="Eliminar" onConfirmar={() => onEliminar(eliminando.id)} onCerrar={() => setEliminando(null)} />
      )}
    </Card>
  );
}
