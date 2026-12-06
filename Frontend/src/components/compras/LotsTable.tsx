import Card from "../ui/Card";
import FilaResumen from "../ui/FilaResumen";
import Vacio from "../ui/Vacio";
import { pesos } from "../../utils/format";
import type { Lote } from "../../types";

// Lista liviana de lotes: prenda, proveedor, fecha, quién registró la compra y precio. El resto (costo real, inversión, ganancia…) está en «Ver detalle».
export default function LotsTable({ lotes, onVer }: { lotes: Lote[]; onVer: (l: Lote) => void }) {
  return (
    <Card>
      <h2 className="mb-2 text-base font-semibold">Lotes de compra</h2>
      {lotes.length === 0 ? (
        <Vacio>No hay lotes con esos filtros.</Vacio>
      ) : (
        <ul aria-label="Lotes">
          {lotes.map((l) => (
            <FilaResumen
              key={l.id}
              titulo={l.producto}
              detalle={`${l.talle} · ${l.color} · ${l.proveedor} · ${l.fecha} · ${l.id} · por ${l.responsable}`}
              monto={pesos(l.mayorista)}
              montoDetalle="precio por u."
              textoBoton="Ver detalle"
              textoBotonCorto="Ver"
              etiquetaBoton={`Ver detalle del lote ${l.id}`}
              onClick={() => onVer(l)}
            />
          ))}
        </ul>
      )}
    </Card>
  );
}
