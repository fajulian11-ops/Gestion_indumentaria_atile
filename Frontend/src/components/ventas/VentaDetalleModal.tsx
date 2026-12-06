import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import Button from "../ui/Button";
import Chip from "../ui/Chip";
import Modal from "../ui/Modal";
import EstadoVenta from "./EstadoVenta";
import { pesos } from "../../utils/format";
import type { Venta } from "../../types";

/** Tipo de venta para la lista: envío a domicilio, reserva para retirar en el local, o venta común. */
export function tipoVenta(v: Venta): { texto: string; chip: "compra" | "pendiente" | "venta" } {
  if (v.envioId !== null) return { texto: "Envío", chip: "compra" };
  if (v.retiroPendiente || v.entregadaEn) return { texto: "Reserva", chip: "pendiente" };
  return { texto: "Venta", chip: "venta" };
}

const fila = "flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-linea py-2.5 text-sm first:border-t-0";

type Props = {
  venta: Venta;
  onCobrar?: () => void;
  onEditar?: () => void;
  onEliminar?: () => void;
  onCerrar: () => void;
  /** Botones propios de la pantalla (por ejemplo «Devolución», «Cambio» y «Cancelar»); reemplazan a los de siempre. */
  acciones?: ReactNode;
  /** Algo para mostrar arriba de los botones (un aviso). */
  extra?: ReactNode;
};

// Todo de una venta: prendas, cobro y pagos, clienta, turno, nota y quién la registró, con sus acciones.
export default function VentaDetalleModal({ venta: v, onCobrar, onEditar, onEliminar, onCerrar, acciones, extra }: Props) {
  const tipo = tipoVenta(v);
  const esEnvio = v.envioId !== null;
  return (
    <Modal titulo={`Venta ${v.codigo}`} ancho={600} onCerrar={onCerrar}>
      <div className="-mt-2 mb-3 flex flex-wrap items-center gap-2 text-xs text-apagado">
        <Chip tipo={tipo.chip}>{tipo.texto}</Chip>
        <span>{v.fecha}{v.turno && ` · turno ${v.turno.toLowerCase()}`}</span>
      </div>

      <ul aria-label="Prendas" className="mb-2 rounded-xl bg-fondo px-3.5 py-2 text-sm">
        {v.items.map((i) => (
          <li key={i.id} className="flex justify-between gap-3 py-1">
            <span>{i.producto} · {i.talle} · {i.color} <span className="text-apagado">×{i.cantidad}</span></span>
            <span className="shrink-0 whitespace-nowrap">{pesos(i.precio * i.cantidad)}</span>
          </li>
        ))}
      </ul>

      <div className="flex flex-col">
        {v.descuento > 0 && <div className={fila}><span className="text-apagado">Descuento</span><span>− {pesos(v.descuento)}</span></div>}
        <div className={`${fila} text-base`}><span className="font-semibold">Total</span><b>{pesos(v.total)}</b></div>
        <div className={fila}><span className="text-apagado">Cobro</span><EstadoVenta venta={v} /></div>
        {v.saldo > 0 && <div className={fila}><span className="text-apagado">Cobrado</span><span>{pesos(v.pagado)} · resta {pesos(v.saldo)}</span></div>}
        <div className={fila}><span className="text-apagado">Clienta</span><span>{v.clienta || "—"}</span></div>
        {v.entregadaEn && <div className={fila}><span className="text-apagado">Retirada</span><span>{v.entregadaEn}</span></div>}
        <div className={fila}><span className="text-apagado">Registró</span><span>{v.responsable}</span></div>
        {v.nota && <div className={fila}><span className="text-apagado">Nota</span><span className="text-right">{v.nota}</span></div>}
      </div>

      {v.pagos.length > 0 && (
        <>
          <h3 className="mb-1 mt-4 text-sm font-semibold">Pagos</h3>
          <ul className="text-sm">
            {v.pagos.map((p) => (
              <li key={p.id} className="flex justify-between gap-3 border-t border-linea py-2 first:border-t-0">
                <span>{p.concepto} · {p.medioPago} <span className="text-xs text-apagado">{p.fecha} · cobró {p.responsable}</span></span>
                <span className="shrink-0 whitespace-nowrap">{pesos(p.monto)}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {extra && <div className="mt-4">{extra}</div>}
      <div className="pie-ventana mt-5 flex flex-wrap justify-end gap-2.5">
        {acciones ? (
          acciones
        ) : esEnvio ? (
          // La venta de un envío se edita, se cobra y se cancela desde su tarjeta en Envíos (así la fecha y el envío no se separan).
          <Link
            to={`/retiros?vista=envios&dia=${v.fechaISO}`}
            className="inline-flex min-h-11 items-center justify-center rounded-[10px] border border-[#d9d0c7] bg-white px-4.5 text-sm font-semibold text-tinta hover:bg-[#f2ece6]"
          >
            Ver en Envíos
          </Link>
        ) : (
          <>
            <Button variante="secundario" className="sm:mr-auto" onClick={onEliminar}>Eliminar</Button>
            <Button variante="secundario" onClick={onEditar}>Editar</Button>
            {v.saldo > 0 && <Button onClick={onCobrar}>Cobrar saldo</Button>}
          </>
        )}
        {!acciones && <Button variante={v.saldo > 0 && !esEnvio ? "secundario" : "primario"} onClick={onCerrar}>Cerrar</Button>}
      </div>
    </Modal>
  );
}
