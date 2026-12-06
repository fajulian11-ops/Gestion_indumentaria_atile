import { useState } from "react";
import Aviso from "../../components/ui/Aviso";
import { SelectField, TextField } from "../../components/ui/Field";
import LotsTable from "../../components/compras/LotsTable";
import LotDetailModal from "../../components/compras/LotDetailModal";
import { useDatos } from "../../store/DatosContext";
import { useFiltro } from "../../hooks/useFiltro";
import { normalizar } from "../../utils/format";

export default function Lotes() {
  const { lotes, proveedores } = useDatos();
  const opcionesProveedor = ["Todos", ...proveedores.map((p) => p.nombre)];
  const [busqueda, setBusqueda] = useFiltro("lotes.busqueda", "");
  const [proveedor, setProveedor] = useFiltro("lotes.proveedor", "Todos", opcionesProveedor);
  const [estado, setEstado] = useFiltro("lotes.estado", "Todos", ["Todos", "Disponible", "Agotado"]);
  const [viendo, setViendo] = useState<string | null>(null);

  const visibles = lotes.filter(
    (l) =>
      normalizar(`${l.id} ${l.producto} ${l.talle} ${l.color}`).includes(normalizar(busqueda)) &&
      (proveedor === "Todos" || l.proveedor === proveedor) &&
      (estado === "Todos" || (estado === "Disponible") === l.quedan > 0),
  );

  return (
    <>
      <Aviso>
        Cada compra genera un lote por prenda y variante. El costo de un lote nunca cambia, aunque después se compre más caro.
        La ganancia de un lote aparece recién cuando lo recaudado supera su inversión total.
      </Aviso>
      <div className="flex flex-wrap items-end gap-3">
        <TextField etiqueta="Buscar" type="search" placeholder="Producto o número de lote" className="min-w-55 flex-1" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        <SelectField etiqueta="Proveedor" opciones={opcionesProveedor} value={proveedor} onChange={(e) => setProveedor(e.target.value)} />
        <SelectField etiqueta="Estado" opciones={["Todos", "Disponible", "Agotado"]} value={estado} onChange={(e) => setEstado(e.target.value)} />
      </div>
      <LotsTable lotes={visibles} onVer={(l) => setViendo(l.id)} />
      {viendo && <LotDetailModal codigo={viendo} onCerrar={() => setViendo(null)} />}
    </>
  );
}
