import { useState } from "react";
import ConfirmModal from "../../components/ui/ConfirmModal";
import { TextField } from "../../components/ui/Field";
import SuppliersTable from "../../components/compras/SuppliersTable";
import SupplierFormModal from "../../components/compras/SupplierFormModal";
import SupplierDetailModal from "../../components/compras/SupplierDetailModal";
import { useDatos } from "../../store/DatosContext";
import { useFiltro } from "../../hooks/useFiltro";
import { normalizar } from "../../utils/format";
import type { Proveedor } from "../../types";

export default function Proveedores() {
  const { proveedores, eliminarProveedor } = useDatos();
  const [busqueda, setBusqueda] = useFiltro("proveedores.busqueda", "");
  const [viendo, setViendo] = useState<Proveedor | null>(null);
  const [editando, setEditando] = useState<Proveedor | null>(null);
  const [eliminando, setEliminando] = useState<Proveedor | null>(null);

  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <TextField etiqueta="Buscar" type="search" placeholder="Nombre del proveedor" className="min-w-55 flex-1" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
      </div>
      <SuppliersTable proveedores={proveedores.filter((p) => normalizar(p.nombre).includes(normalizar(busqueda)))} onVer={setViendo} />
      {viendo && (
        <SupplierDetailModal
          proveedor={viendo}
          onEditar={() => { setEditando(viendo); setViendo(null); }}
          onEliminar={() => { setEliminando(viendo); setViendo(null); }}
          onCerrar={() => setViendo(null)}
        />
      )}
      {editando && <SupplierFormModal proveedor={editando} onCerrar={() => setEditando(null)} />}
      {eliminando && (
        <ConfirmModal
          titulo="¿Eliminar el proveedor?"
          filas={[{ etiqueta: "Proveedor", valor: eliminando.nombre }]}
          aviso="Las compras ya registradas se conservan."
          textoConfirmar="Eliminar"
          onConfirmar={() => eliminarProveedor(eliminando.id)}
          onCerrar={() => setEliminando(null)}
        />
      )}
    </>
  );
}
