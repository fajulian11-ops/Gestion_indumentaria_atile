import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import LinesEditor from '../components/LinesEditor';
import type { CartLine } from '../components/LinesEditor';
import SalePicker from '../components/SalePicker';
import { Button, Card, Empty, Field, PageHeader, inputCls } from '../components/ui';
import { variantInfo } from '../data/joins';
import { addSale } from '../data/ops';
import { dispatch, useAppState, useDerived } from '../data/store';
import { businessDaysBetween, isExchangeLate } from '../domain/dates';
import { dayOf, nowHHMM, showShort, timeOf, todayISO } from '../lib/format';
import { money } from '../lib/money';

let lineSeq = 0;
const MAX_DAYS = 2;

export default function CambioPage() {
  const s = useAppState();
  const d = useDerived();
  const navigate = useNavigate();
  const originals = s.sales.filter((x) => x.type === 'SALE' && x.items.some((i) => (d.effectiveQty.get(i.id) ?? 0) > 0))
    .sort((a, b) => b.date.localeCompare(a.date));

  const [saleId, setSaleId] = useState<number | null>(null);
  const [itemId, setItemId] = useState<number | null>(null);
  const [returned, setReturned] = useState(1);
  const [lines, setLines] = useState<CartLine[]>([]);
  const [date, setDate] = useState(todayISO());
  const [error, setError] = useState('');

  const sale = originals.find((x) => x.id === saleId) ?? originals[0] ?? null;
  const returnable = (id: number) => d.effectiveQty.get(id) ?? 0;
  const items = sale?.items.filter((i) => returnable(i.id) > 0) ?? [];
  const item = items.find((i) => i.id === itemId) ?? items[0] ?? null;
  const maxReturn = item ? returnable(item.id) : 0;
  const qtyBack = Math.min(Math.max(1, returned), Math.max(1, maxReturn));

  const cart = useMemo(() => {
    const m = new Map<number, number>();
    for (const l of lines) m.set(l.variantId, (m.get(l.variantId) ?? 0) + l.quantity);
    return m;
  }, [lines]);

  const takenTotal = lines.reduce((a, l) => a + l.quantity * l.unitPrice, 0);
  const backTotal = item ? qtyBack * item.unitPrice : 0;
  const diff = takenTotal - backTotal;
  const late = sale ? isExchangeLate(new Date(sale.date), new Date(`${date}T00:00`), MAX_DAYS) : false;
  const days = sale ? businessDaysBetween(new Date(sale.date), new Date(`${date}T00:00`)) : 0;

  const register = () => {
    if (!sale || !item) return;
    if (lines.length === 0) return setError('Agregá la prenda que se lleva.');
    if ([...cart].some(([variantId, q]) => q > (d.variants.get(variantId)?.quedan ?? 0))) return setError('Hay prendas que superan el stock disponible.');
    if (lines.some((l) => !(l.unitPrice > 0))) return setError('Falta el precio cobrado de alguna prenda.');
    dispatch((st) => addSale(st, {
      date: `${date}T${nowHHMM()}`, type: 'EXCHANGE', status: 'PAID', pendingAmount: null,
      originalItemId: item.id, returnedQuantity: qtyBack,
      lines: lines.map(({ lotId, variantId, quantity, unitPrice }) => ({ lotId, variantId, quantity, unitPrice })),
    }));
    navigate('/ventas');
  };

  return (
    <>
      <PageHeader title="Registrar cambio" subtitle="La prenda devuelta vuelve al stock y su venta se anula. Lo que se lleva se vende al precio que decidas."
        action={<Link to="/ventas" className="inline-flex min-h-11 items-center rounded-lg border border-accent px-4 text-sm font-medium text-accent">Volver a ventas</Link>} />

      {!sale || !item ? (
        <Empty>Todavía no hay ventas para cambiar.</Empty>
      ) : (
        <div className="flex flex-wrap items-start gap-4">
          <div className="flex min-w-0 flex-[2_1_560px] flex-col gap-4">
            <Card>
              <h2 className="mb-3 text-base font-semibold">1. Venta original</h2>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3">
                <Field label="Venta" htmlFor="c-s">
                  <select id="c-s" className={inputCls} value={sale.id} onChange={(e) => { setSaleId(Number(e.target.value)); setItemId(null); setReturned(1); }}>
                    {originals.map((x) => (
                      <option key={x.id} value={x.id}>{`${showShort(dayOf(x.date))} ${timeOf(x.date)} · ${variantInfo(s, x.items[0].variantId).label}${x.items.length > 1 ? ` y ${x.items.length - 1} más` : ''}`}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Prenda que devuelve" htmlFor="c-i">
                  <select id="c-i" className={inputCls} value={item.id} onChange={(e) => { setItemId(Number(e.target.value)); setReturned(1); }}>
                    {items.map((i) => <option key={i.id} value={i.id}>{`${variantInfo(s, i.variantId).label} (${returnable(i.id)} a ${money(i.unitPrice)})`}</option>)}
                  </select>
                </Field>
                <Field label="Cantidad que devuelve" htmlFor="c-q">
                  <input id="c-q" type="number" min={1} max={maxReturn} className={inputCls} value={qtyBack} onChange={(e) => setReturned(Number(e.target.value))} />
                </Field>
              </div>
            </Card>
            <SalePicker title="2. Lo que se lleva" cart={cart}
              onAdd={(ls) => setLines((cur) => [...cur, ...ls.map((l) => ({ key: `c${++lineSeq}`, ...l }))])} />
          </div>

          <Card className="flex-[1_1_300px]">
            <h2 className="mb-3 text-base font-semibold">Resumen del cambio</h2>
            <p className="text-xs text-muted">Devuelve</p>
            <p className="mb-3 border-b border-line pb-3 text-sm">{variantInfo(s, item.variantId).label} × {qtyBack} <span className="text-muted">({money(backTotal)})</span></p>
            <p className="mb-1 text-xs text-muted">Se lleva (el precio cobrado se puede ajustar)</p>
            <LinesEditor lines={lines} onChange={setLines} emptyText="Agregá la prenda que se lleva." />
            <div className="mt-3 flex justify-between border-t border-line pt-3 text-sm">
              <span>Diferencia con lo devuelto</span>
              <strong>{lines.length === 0 ? '—' : money(diff)}</strong>
            </div>
            <p className="mt-1 text-xs text-muted">Es solo informativa: el precio de lo que se lleva lo decidís vos, un poco más o un poco menos para evitar vueltos.</p>
            {late && (
              <p role="alert" className="mt-3 rounded-lg bg-amber-100 p-3 text-sm text-amber-900">
                Pasaron {days} días hábiles desde la venta (el plazo habitual es de {MAX_DAYS}). Podés registrarlo igual.
              </p>
            )}
            <div className="mt-3 flex flex-col gap-3">
              <Field label="Fecha del cambio" htmlFor="c-d"><input id="c-d" type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
              {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
              <Button onClick={register}>Registrar cambio</Button>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
