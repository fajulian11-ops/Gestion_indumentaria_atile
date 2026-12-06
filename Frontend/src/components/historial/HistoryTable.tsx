import { useState } from "react";
import Button from "../ui/Button";
import Card from "../ui/Card";
import Chip from "../ui/Chip";
import FilaResumen from "../ui/FilaResumen";
import Vacio from "../ui/Vacio";
import MovimientoDetalleModal from "./MovimientoDetalleModal";
import { chipPorTipo } from "../../data/catalogos";
import { pesos } from "../../utils/format";
import type { RegistroHistorial } from "../../types";

const PAGINA = 50;

// Historial: cada movimiento con su fecha, tipo, quién lo hizo e importe. «Ver detalle» muestra qué pasó.
export default function HistoryTable({ registros }: { registros: RegistroHistorial[] }) {
  const [mostrar, setMostrar] = useState(PAGINA);
  const [viendo, setViendo] = useState<RegistroHistorial | null>(null);
  const visibles = registros.slice(0, mostrar);

  return (
    <Card>
      {registros.length === 0 ? (
        <Vacio>No hay movimientos con esos filtros.</Vacio>
      ) : (
        <>
          <ul aria-label="Movimientos del sistema">
            {visibles.map((r) => (
              <FilaResumen
                key={r.id}
                titulo={
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <span>{r.fecha}</span>
                    <Chip tipo={chipPorTipo[r.tipo] ?? "ajuste"}>{r.tipo}</Chip>
                  </span>
                }
                detalle={`Por ${r.responsable}`}
                monto={r.importe === null ? "—" : pesos(r.importe)}
                textoBoton="Ver detalle"
                textoBotonCorto="Ver"
                etiquetaBoton={`Ver detalle del movimiento del ${r.fecha}`}
                onClick={() => setViendo(r)}
              />
            ))}
          </ul>
          {registros.length > visibles.length && (
            <div className="mt-4 text-center">
              <Button variante="secundario" onClick={() => setMostrar((m) => m + PAGINA)}>Ver más ({registros.length - visibles.length} restantes)</Button>
            </div>
          )}
        </>
      )}

      {viendo && <MovimientoDetalleModal registro={viendo} onCerrar={() => setViendo(null)} />}
    </Card>
  );
}
