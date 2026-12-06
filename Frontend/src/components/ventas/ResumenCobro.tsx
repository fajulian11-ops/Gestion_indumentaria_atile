import { useEffect } from "react";
import Aviso from "../ui/Aviso";
import Button from "../ui/Button";
import Casilla from "../ui/Casilla";
import Segmentado from "../ui/Segmentado";
import { TextField } from "../ui/Field";
import { mediosPago } from "../../data/catalogos";
import { hoyISO, isoAFecha, mesDeFecha, pesos } from "../../utils/format";
import { calcularCobro, turnos, type DatosCobro } from "./cobro";

type Props = {
  datos: DatosCobro;
  subtotal: number;
  errores: Record<string, string>;
  onCambiar: (cambios: Partial<DatosCobro>) => void;
};

const fila = "flex items-center justify-between gap-3 text-sm";

// Resumen de cobro de una venta nueva: fecha, descuento, medio de pago, clienta, turno y si es reserva.
// La seña solo tiene sentido en una reserva: si no es reserva, la venta se cobra completa.
export default function ResumenCobro({ datos, subtotal, errores, onCambiar }: Props) {
  const c = calcularCobro(subtotal, datos);
  const saldo = Number.isNaN(c.abonado) ? 0 : c.saldo;
  const hoy = hoyISO();
  const fecha = datos.fecha || hoy;
  const otraFecha = fecha !== hoy;
  const conSena = datos.retiro && datos.modoPago === "parcial";

  // Una venta que no es reserva se cobra completa (también si quedó así de una venta a medio armar anterior).
  useEffect(() => {
    if (!datos.retiro && datos.modoPago !== "total") onCambiar({ modoPago: "total", abonado: "" });
  }, [datos.retiro, datos.modoPago, onCambiar]);

  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <div className="flex items-end gap-2">
          <TextField className="flex-1" etiqueta="Fecha de la venta" type="date" max={hoy} value={fecha} onChange={(e) => onCambiar({ fecha: e.target.value })} error={errores.fecha} />
          {otraFecha && <Button variante="secundario" onClick={() => onCambiar({ fecha: "" })}>Hoy</Button>}
        </div>
        {otraFecha && !errores.fecha && (
          <Aviso tipo="aviso">Se registra con la fecha {isoAFecha(fecha)}: suma a las ventas y a la ganancia de {mesDeFecha(fecha)}, no a las de hoy.</Aviso>
        )}
      </div>

      <div className="grid gap-2.5 rounded-xl bg-white/70 px-3.5 py-3">
        <div className={fila}><span className="text-apagado">Subtotal</span><b>{pesos(subtotal)}</b></div>
        <TextField etiqueta="Descuento (opcional)" inputMode="numeric" placeholder="$ 0" value={datos.descuento} onChange={(e) => onCambiar({ descuento: e.target.value })} error={errores.descuento} />
        <div className={`${fila} border-t border-linea pt-2.5 text-lg`}><span className="font-semibold">Total</span><b className="text-bordo">{pesos(c.total)}</b></div>
      </div>

      <Segmentado
        etiqueta={conSena ? "Medio de pago de la seña" : "Medio de pago"}
        opciones={mediosPago.map((m) => ({ valor: m, texto: m }))}
        valor={datos.medio}
        onCambiar={(medio) => onCambiar({ medio })}
      />

      <TextField
        etiqueta={`Nombre de la clienta${datos.retiro ? " (obligatorio)" : " (opcional)"}`}
        placeholder="Ej: Lucía Pérez"
        maxLength={80}
        autoComplete="off"
        value={datos.clienta}
        onChange={(e) => onCambiar({ clienta: e.target.value })}
        error={errores.clienta}
      />

      <Segmentado etiqueta="Turno" opciones={turnos.map((t) => ({ valor: t, texto: t }))} valor={datos.turno} onCambiar={(turno) => onCambiar({ turno })} error={errores.turno} />

      <Casilla
        checked={datos.retiro}
        onCambiar={(retiro) => onCambiar(retiro ? { retiro } : { retiro, modoPago: "total", abonado: "" })}
        ayuda="La prenda queda en una bolsa a nombre de la clienta y figura en Retiros hasta que se la lleve."
      >
        Es una reserva (retira en el local)
      </Casilla>

      {datos.retiro && (
        <div className="grid gap-3 rounded-xl border border-borde bg-white px-3.5 py-3">
          <Segmentado
            etiqueta="¿Deja una seña o paga el total?"
            opciones={[{ valor: "total", texto: "Paga el total" }, { valor: "parcial", texto: "Deja una seña" }]}
            valor={datos.modoPago}
            onCambiar={(v) => onCambiar({ modoPago: v as DatosCobro["modoPago"] })}
          />
          {conSena && (
            <>
              <TextField etiqueta="Monto de la seña" inputMode="numeric" placeholder="$ 0" value={datos.abonado} onChange={(e) => onCambiar({ abonado: e.target.value })} error={errores.abonado} />
              <div className={`${fila} rounded-[10px] bg-aviso-bg px-3 py-2.5 text-[#6b3a08]`}>
                <span>Saldo que paga al retirar</span>
                <b>{pesos(saldo)}</b>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
