import type { PaymentStatus } from '../types/models';
import { Field, inputCls, numVal } from './ui';

// Estado de la venta: Pagado o Pendiente. Si está pendiente, ella escribe cuánto falta cobrar
// (el sistema no lo calcula).
export default function PaymentFields({
  id, status, pending, onStatus, onPending,
}: {
  id: string; status: PaymentStatus; pending: number;
  onStatus: (s: PaymentStatus) => void; onPending: (n: number) => void;
}) {
  return (
    <>
      <Field label="Estado" htmlFor={`${id}-e`}>
        <select id={`${id}-e`} className={inputCls} value={status} onChange={(e) => onStatus(e.target.value as PaymentStatus)}>
          <option value="PAID">Pagado</option>
          <option value="PENDING">Pendiente</option>
        </select>
      </Field>
      {status === 'PENDING' && (
        <Field label="Cuánto falta cobrar" htmlFor={`${id}-p`}>
          <input id={`${id}-p`} type="number" min={0} placeholder="Monto que falta" className={inputCls}
            value={numVal(pending)} onChange={(e) => onPending(Number(e.target.value))} />
        </Field>
      )}
    </>
  );
}
