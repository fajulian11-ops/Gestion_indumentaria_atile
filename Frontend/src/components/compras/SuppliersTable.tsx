import Card from "../ui/Card";
import FilaResumen from "../ui/FilaResumen";
import Vacio from "../ui/Vacio";
import { pesos } from "../../utils/format";
import type { Proveedor } from "../../types";

// Lista liviana de proveedores: nombre, última compra y total comprado. Teléfono, ciudad, editar y eliminar, en «Ver detalle».
export default function SuppliersTable({ proveedores, onVer }: { proveedores: Proveedor[]; onVer: (p: Proveedor) => void }) {
  return (
    <Card>
      <h2 className="mb-2 text-base font-semibold">Proveedores</h2>
      {proveedores.length === 0 ? (
        <Vacio>No hay proveedores.</Vacio>
      ) : (
        <ul aria-label="Proveedores">
          {proveedores.map((p) => (
            <FilaResumen
              key={p.id}
              titulo={p.nombre}
              detalle={p.ultimaCompra ? `Última compra: ${p.ultimaCompra}` : "Todavía sin compras"}
              monto={pesos(p.totalComprado)}
              montoDetalle="total comprado"
              textoBoton="Ver detalle"
              textoBotonCorto="Ver"
              etiquetaBoton={`Ver detalle de ${p.nombre}`}
              onClick={() => onVer(p)}
            />
          ))}
        </ul>
      )}
    </Card>
  );
}
