import Aviso from "../ui/Aviso";
import Button from "../ui/Button";
import Casilla from "../ui/Casilla";
import Segmentado from "../ui/Segmentado";
import { AreaField, SelectField, TextField } from "../ui/Field";
import { mediosPago } from "../../data/catalogos";
import { hoyISO, isoAFecha, mesDeFecha, pesos } from "../../utils/format";
import { calcularCobro, turnos, type DatosCobro } from "./cobro";

type Props = {
  datos: DatosCobro;
  subtotal: number;
  errores: Record<string, string>;
  onCambiar: (cambios: Partial<DatosCobro>) => void;
  /** Edición de una venta ya hecha: se escribe directamente lo cobrado hasta ahora, en lugar de elegir "paga el total" o "seña". */
  edicion?: boolean;
  /** El descuento no se puede tocar (la venta tiene devoluciones o cambios). */
  descuentoBloqueado?: boolean;
};

const fila = "flex items-center justify-between gap-3 border-t border-linea py-2.5 text-sm first:border-t-0";

// Descuento, total, cuánto abona (seña), medio de pago, clienta, turno, retiro y notas. Lo usan la venta nueva y la edición.
export default function CobroFields({ datos, subtotal, errores, onCambiar, edicion = false, descuentoBloqueado = false }: Props) {
  const c = calcularCobro(subtotal, datos);
  const saldo = Number.isNaN(c.abonado) ? 0 : c.saldo;
  const conSaldo = saldo > 0;
  const hoy = hoyISO();
  const fecha = datos.fecha || hoy;
  const otraFecha = fecha !== hoy;

  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <div className="flex items-end gap-2">
          <TextField
            className="flex-1"
            etiqueta="Fecha de la venta"
            type="date"
            max={hoy}
            value={fecha}
            // Al editar, vacío no existe: borrar el campo equivale a volver a hoy (vacío significaría "no cambiar la fecha").
            onChange={(e) => onCambiar({ fecha: e.target.value || (edicion ? hoy : "") })}
            error={errores.fecha}
          />
          {otraFecha && <Button variante="secundario" onClick={() => onCambiar({ fecha: edicion ? hoy : "" })}>Hoy</Button>}
        </div>
        {otraFecha && !errores.fecha && (
          <Aviso tipo="aviso">
            {edicion ? "La venta cuenta con la fecha" : "Se registra con la fecha"} {isoAFecha(fecha)}: suma a las ventas y a la ganancia de {mesDeFecha(fecha)}, no a las de hoy.
          </Aviso>
        )}
      </div>

      <div>
        <div className={fila}><span>Subtotal provisional</span><b>{pesos(subtotal)}</b></div>
        <div className="py-2.5">
          <TextField
            etiqueta="Descuento (opcional)"
            inputMode="numeric"
            placeholder="$ 0"
            value={datos.descuento}
            readOnly={descuentoBloqueado}
            onChange={(e) => onCambiar({ descuento: e.target.value })}
            error={errores.descuento}
          />
        </div>
        <div className={`${fila} text-xl`}><span>Total provisional</span><b className="text-bordo">{pesos(c.total)}</b></div>
      </div>

      {edicion ? (
        <div className="grid gap-2">
          <div className="flex items-end gap-2">
            <TextField
              className="flex-1"
              etiqueta="Monto cobrado hasta ahora"
              inputMode="numeric"
              placeholder="$ 0"
              value={datos.abonado}
              onChange={(e) => onCambiar({ abonado: e.target.value })}
              error={errores.abonado}
            />
            <Button variante="secundario" onClick={() => onCambiar({ abonado: String(Math.max(0, c.total)) })}>Cobrado todo</Button>
          </div>
        </div>
      ) : (
        <>
          <Segmentado
            etiqueta="Pago"
            opciones={[{ valor: "total", texto: "Paga el total" }, { valor: "parcial", texto: "Deja una seña" }]}
            valor={datos.modoPago}
            onCambiar={(v) => onCambiar({ modoPago: v as DatosCobro["modoPago"] })}
          />
          {datos.modoPago === "parcial" && (
            <TextField
              etiqueta="Monto que abona ahora"
              inputMode="numeric"
              placeholder="$ 0"
              value={datos.abonado}
              onChange={(e) => onCambiar({ abonado: e.target.value })}
              error={errores.abonado}
            />
          )}
        </>
      )}

      <div className={`rounded-[10px] px-3.5 py-3 text-sm ${conSaldo ? "bg-aviso-bg text-[#6b3a08]" : "bg-[#e2f0e6] text-[#1b4d2c]"}`}>
        <div className="flex items-center justify-between gap-3">
          <span>{conSaldo ? "Saldo pendiente" : "Venta cobrada por completo"}</span>
          <b className="text-base">{conSaldo ? pesos(saldo) : pesos(c.total)}</b>
        </div>
        {conSaldo && !Number.isNaN(c.abonado) && <div className="mt-0.5 text-xs">Abona {pesos(c.abonado)} de {pesos(c.total)}.</div>}
      </div>

      <SelectField etiqueta={edicion ? "Medio de pago" : conSaldo ? "Medio de pago de la seña" : "Medio de pago"} opciones={mediosPago} value={datos.medio} onChange={(e) => onCambiar({ medio: e.target.value })} />

      <TextField
        etiqueta={`Nombre de la clienta${conSaldo || datos.retiro ? " (obligatorio)" : ""}`}
        placeholder="Ej: Lucía Pérez"
        maxLength={80}
        autoComplete="off"
        value={datos.clienta}
        onChange={(e) => onCambiar({ clienta: e.target.value })}
        error={errores.clienta}
      />

      <Segmentado etiqueta="Turno" opciones={turnos.map((t) => ({ valor: t, texto: t }))} valor={datos.turno} onCambiar={(turno) => onCambiar({ turno })} error={errores.turno} />

      <Casilla checked={datos.retiro} onCambiar={(retiro) => onCambiar({ retiro })} ayuda="La prenda queda en una bolsa a nombre de la clienta. Figura en Retiros hasta que se la lleve (haya pagado todo o dejado una seña).">
        Reservada para retiro en el local
      </Casilla>

      <AreaField etiqueta="Notas (opcional)" placeholder="Ej: bolsa 14, retira el sábado, avisar por WhatsApp" maxLength={500} value={datos.nota} onChange={(e) => onCambiar({ nota: e.target.value })} />
    </div>
  );
}

export function AvisoServidor() {
  return <Aviso className="mt-3.5">Al confirmar, el servidor descuenta el stock, elige de qué lote sale cada prenda y suma lo cobrado a ese lote.</Aviso>;
}
