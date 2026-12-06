import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import SalePicker from '../components/SalePicker';
import EditSaleModal from '../components/EditSaleModal';
import LinesEditor from '../components/LinesEditor';
import type { CartLine } from '../components/LinesEditor';
import PaymentFields from '../components/PaymentFields';
import { Button, Card, ConfirmDialog, Empty, Field, PageHeader, PaymentPill, Th, inputCls } from '../components/ui';
import { variantInfo } from '../data/joins';
import { addSale, removeSale } from '../data/ops';
import { dispatch, useAppState, useDerived } from '../data/store';
import { dayOf, nowHHMM, shiftDay, showDay, timeOf, todayISO } from '../lib/format';
import { money } from '../lib/money';
import type { PaymentStatus, Sale } from '../types/models';

let lineSeq = 0;

export default function VentasPage() {
  const s = useAppState();
  const d = useDerived();
  const [lines, setLines] = useState<CartLine[]>([]);
  const [date, setDate] = useState(todayISO());
  const [status, setStatus] = useState<PaymentStatus>('PAID');
  const [pending, setPending] = useState(0);
  const [error, setError] = useState('');
  const [day, setDay] = useState(todayISO());
  const [editing, setEditing] = useState<Sale | null>(null);
  const [removing, setRemoving] = useState<Sale | null>(null);

  const cart = useMemo(() => {
    const m = new Map<number, number>();
    for (const l of lines) m.set(l.variantId, (m.get(l.variantId) ?? 0) + l.quantity);
    return m;
  }, [lines]);
  const total = lines.reduce((a, l) => a + l.quantity * l.unitPrice, 0);

  const register = () => {
    if (lines.length === 0) return;
    if ([...cart].some(([variantId, q]) => q > (d.variants.get(variantId)?.quedan ?? 0))) return setError('Hay prendas que superan el stock disponible.');
    if (lines.some((l) => !(l.unitPrice > 0))) return setError('Falta el precio cobrado de alguna prenda.');
    if (status === 'PENDING' && !(pending > 0)) return setError('Escribí cuánto falta cobrar.');
    if (status === 'PENDING' && pending > total) return setError('Lo que falta cobrar no puede ser más que el total de la venta.');
    dispatch((st) => addSale(st, {
      date: `${date}T${nowHHMM()}`, type: 'SALE', status, pendingAmount: status === 'PENDING' ? pending : null,
      originalItemId: null, returnedQuantity: null,
      lines: lines.map(({ lotId, variantId, quantity, unitPrice }) => ({ lotId, variantId, quantity, unitPrice })),
    }));
    setDay(date); setLines([]); setStatus('PAID'); setPending(0); setError('');
  };

  const daySales = s.sales.filter((x) => dayOf(x.date) === day).sort((a, b) => a.date.localeCompare(b.date));
  const dayTotal = daySales.reduce((a, x) => a + x.items.reduce((b, i) => b + i.quantity * i.unitPrice, 0), 0);

  return (
    <>
      <PageHeader title="Registrar venta" subtitle="Buscá la prenda por nombre, color o talle. El stock se descuenta solo, del envío más viejo."
        action={<Link to="/ventas/cambio" className="inline-flex min-h-11 items-center rounded-lg border border-accent px-4 text-sm font-medium text-accent">Registrar un cambio</Link>} />

      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-[2_1_560px]">
          <SalePicker cart={cart} onAdd={(ls) => setLines((cur) => [...cur, ...ls.map((l) => ({ key: `l${++lineSeq}`, ...l }))])} />
        </div>
        <Card className="flex-[1_1_300px]">
          <h2 className="mb-2 text-base font-semibold">Esta venta</h2>
          <LinesEditor lines={lines} onChange={setLines} emptyText="Agregá prendas desde la lista." />
          <div className="mt-4 flex flex-col gap-3">
            <Field label="Fecha" htmlFor="v-d"><input id="v-d" type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <PaymentFields id="v" status={status} pending={pending} onStatus={setStatus} onPending={setPending} />
            <div className="flex justify-between border-t border-line pt-3 text-lg"><span className="text-sm text-muted">Total</span><strong>{money(total)}</strong></div>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <Button onClick={register} disabled={lines.length === 0}>Registrar venta</Button>
          </div>
        </Card>
      </div>

      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Ventas del día · {showDay(day)}</h2>
          <div className="flex gap-2">
            <Button variant="secondary" aria-label="Día anterior" onClick={() => setDay(shiftDay(day, -1))}>‹</Button>
            <Button variant="secondary" onClick={() => setDay(todayISO())}>Hoy</Button>
            <Button variant="secondary" aria-label="Día siguiente" onClick={() => setDay(shiftDay(day, 1))}>›</Button>
          </div>
        </div>
        {daySales.length === 0 ? (
          <Empty>No hay ventas este día.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead><tr><Th>Hora</Th><Th>Prenda</Th><Th>Color · Talle</Th><Th right>Cant.</Th><Th right>Precio unitario</Th><Th right>Total</Th><Th>Estado</Th><Th /></tr></thead>
              <tbody>
                {daySales.flatMap((sale) => {
                  const saleTotal = sale.items.reduce((a, i) => a + i.quantity * i.unitPrice, 0);
                  const rows = sale.items.map((it, i) => {
                    const info = variantInfo(s, it.variantId);
                    return (
                      <tr key={it.id} className="border-t border-line">
                        <td className="p-2.5">{i === 0 ? timeOf(sale.date) : ''}</td>
                        <td className="p-2.5">{info.lot?.name}{sale.type === 'EXCHANGE' && i === 0 ? ' (cambio)' : ''}</td>
                        <td className="p-2.5">{info.variant ? `${info.variant.color} · ${info.variant.size}` : ''}</td>
                        <td className="p-2.5 text-right">{it.quantity}</td>
                        <td className="p-2.5 text-right">{money(it.unitPrice)}</td>
                        <td className="p-2.5 text-right font-medium">{money(it.quantity * it.unitPrice)}</td>
                        <td className="p-2.5">{i === 0 && <PaymentPill status={sale.status} pendingAmount={sale.pendingAmount} />}</td>
                        <td className="p-2.5 text-right">
                          {i === 0 && (
                            <>
                              <Button variant="ghost" onClick={() => setEditing(sale)}>Editar</Button>
                              <Button variant="ghost" onClick={() => setRemoving(sale)}>Anular</Button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  });
                  // con más de una prenda se muestra también lo que suma toda la venta
                  if (sale.items.length > 1)
                    rows.push(
                      <tr key={`t${sale.id}`}>
                        <td colSpan={5} className="px-2.5 pb-2.5 text-right text-xs text-muted">Total de la venta</td>
                        <td className="px-2.5 pb-2.5 text-right font-semibold">{money(saleTotal)}</td>
                        <td colSpan={2} />
                      </tr>,
                    );
                  return rows;
                })}
              </tbody>
            </table>
            <p className="mt-2 text-right text-sm">Total del día: <strong>{money(dayTotal)}</strong></p>
          </div>
        )}
      </Card>

      {editing && <EditSaleModal sale={editing} onClose={() => setEditing(null)} />}
      {removing && (
        <ConfirmDialog title="Anular venta" confirmLabel="Anular"
          message="La venta se saca del historial y las prendas vuelven al stock."
          onCancel={() => setRemoving(null)}
          onConfirm={() => { dispatch((st) => removeSale(st, removing.id)); setRemoving(null); }} />
      )}
    </>
  );
}
