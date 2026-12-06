import { useState } from "react";
import { Link } from "react-router-dom";
import Card from "../ui/Card";
import Chip from "../ui/Chip";
import FilaResumen from "../ui/FilaResumen";
import Vacio from "../ui/Vacio";
import MovimientoDetalleModal from "../historial/MovimientoDetalleModal";
import { chipPorTipo } from "../../data/catalogos";
import { pesos } from "../../utils/format";
import type { RegistroHistorial } from "../../types";

// Últimos movimientos: fecha, tipo, quién lo hizo y monto total. «Ver detalle» muestra qué pasó.
export default function RecentMovements({ registros }: { registros: RegistroHistorial[] }) {
  const [viendo, setViendo] = useState<RegistroHistorial | null>(null);
  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold">Últimos movimientos</h2>
        <Link to="/historial" className="text-sm font-medium text-bordo hover:underline">Ver historial</Link>
      </div>
      {registros.length === 0 ? (
        <Vacio>Todavía no hay movimientos.</Vacio>
      ) : (
        <ul aria-label="Últimos movimientos">
          {registros.map((m) => (
            <FilaResumen
              key={m.id}
              titulo={
                <span className="inline-flex flex-wrap items-center gap-2">
                  <span>{m.fecha}</span>
                  <Chip tipo={chipPorTipo[m.tipo] ?? "ajuste"}>{m.tipo}</Chip>
                </span>
              }
              detalle={`Por ${m.responsable}`}
              monto={m.importe === null ? "—" : pesos(m.importe)}
              textoBoton="Ver detalle"
              textoBotonCorto="Ver"
              etiquetaBoton={`Ver detalle del movimiento del ${m.fecha}`}
              onClick={() => setViendo(m)}
            />
          ))}
        </ul>
      )}
      {viendo && <MovimientoDetalleModal registro={viendo} onCerrar={() => setViendo(null)} />}
    </Card>
  );
}
