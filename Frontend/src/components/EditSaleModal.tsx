import { useState } from 'react';
import { dayOf, showDay, showShort, timeOf } from '../lib/format';
import { money } from '../lib/money';
import { compareSizes } from '../lib/search';
import { shipmentDateOfLot, variantsOfLot } from '../data/joins';
import { returnedOfItem, updateSale, validateSaleEdit } from '../data/ops';
import type { SaleEdit } from '../data/ops';
import { dispatch, useAppState, useDerived } from '../data/store';
import type { PaymentStatus, Sale } from '../types/models';
import PaymentFields from './PaymentFields';
import { Button, Field, Modal, inputCls, numVal } from './ui';

// Editar una venta: solo la prenda (con su color y talle), la cantidad, el precio cobrado y el estado de pago.
// Los talles salen de la lista definida y solo se ofrecen los que existen para esa prenda y ese color.
export default function EditSaleModal({ sale, onClose }: { sale: Sale; onClose: () => void }) {
  const s = useAppState();
  const d = useDerived();
  const [items, setItems] = useState(() => sale.items.map((i) => ({ id: i.id, lotId: i.lotId, variantId: i.variantId, quantity: i.quantity, unitPrice: i.unitPrice })));
  const [status, setStatus] = useState<PaymentStatus>(sale.status);
  const [pending, setPending] = useState(sale.pendingAmount ?? 0);
  const [error, setError] = useState('');

  // lo que se puede elegir en cada prenda incluye lo que esta misma venta ya tiene reservado
  const own = (variantId: number) => sale.items.filter((i) => i.variantId === variantId).reduce((a, i) => a + (d.effectiveQty.get(i.id) ?? 0), 0);
  const avail = (variantId: number) => (d.variants.get(variantId)?.quedan ?? 0) + own(variantId);

  const lotName = (lotId: number) => {
    const lot = s.lots.find((l) => l.id === lotId);
    if (!lot) return '';
    const repeated = s.lots.some((l) => l.id !== lot.id && !l.archived && l.name === lot.name);
    return repeated ? `${lot.name} · envío del ${showShort(shipmentDateOfLot(s, lot))}` : lot.name;
  };
  const currentLots = new Set(items.map((i) => i.lotId));
  const lotOptions = s.lots
    .filter((l) => (!l.archived || currentLots.has(l.id)) && variantsOfLot(s, l.id).length > 0)
    .sort((a, b) => a.name.localeCompare(b.name) || shipmentDateOfLot(s, a).localeCompare(shipmentDateOfLot(s, b)));

  const setItem = (id: number, patch: Partial<(typeof items)[number]>) => setItems(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  // Al cambiar de prenda (o de color) se busca la variante que mejor calza: mismo color y talle si existe, si no la primera con stock.
  const pickVariant = (lotId: number, color?: string, size?: string) => {
    const vs = variantsOfLot(s, lotId);
    return vs.find((v) => v.color === color && v.size === size) ?? vs.find((v) => v.color === color && avail(v.id) > 0)
      ?? vs.find((v) => avail(v.id) > 0) ?? vs[0];
  };

  const total = items.reduce((a, i) => a + i.quantity * i.unitPrice, 0);
  const save = () => {
    const edit: SaleEdit = { status, pendingAmount: status === 'PENDING' ? pending : null, items };
    const problem = validateSaleEdit(s, sale.id, edit);
    if (problem) return setError(problem);
    dispatch((st) => updateSale(st, sale.id, edit));
    onClose();
  };

  return (
    <Modal title="Editar venta" onClose={onClose} wide>
      <p className="mb-3 text-sm text-muted">Venta del {showDay(dayOf(sale.date))} {timeOf(sale.date)}{sale.type === 'EXCHANGE' ? ' (cambio)' : ''}</p>
      <div className="flex flex-col gap-4">
        {items.map((it, n) => {
          const variant = s.variants.find((v) => v.id === it.variantId);
          const lotVariants = variantsOfLot(s, it.lotId);
          const colors = [...new Set(lotVariants.map((v) => v.color))];
          const sizes = lotVariants.filter((v) => v.color === variant?.color).sort((a, b) => compareSizes(a.size, b.size));
          const locked = returnedOfItem(s, it.id) > 0;
          return (
            <fieldset key={it.id} className="rounded-lg border border-line p-3">
              <legend className="px-1 text-xs text-muted">Prenda {n + 1}</legend>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
                <Field label="Prenda" htmlFor={`es-l-${it.id}`}>
                  <select id={`es-l-${it.id}`} className={inputCls} disabled={locked} value={it.lotId}
                    onChange={(e) => {
                      const lotId = Number(e.target.value);
                      const v = pickVariant(lotId, variant?.color, variant?.size);
                      setItem(it.id, { lotId, variantId: v.id, unitPrice: s.lots.find((l) => l.id === lotId)?.salePrice || it.unitPrice });
                    }}>
                    {lotOptions.map((l) => <option key={l.id} value={l.id}>{lotName(l.id)}</option>)}
                  </select>
                </Field>
                <Field label="Color" htmlFor={`es-c-${it.id}`}>
                  <select id={`es-c-${it.id}`} className={inputCls} disabled={locked} value={variant?.color ?? ''}
                    onChange={(e) => setItem(it.id, { variantId: pickVariant(it.lotId, e.target.value, variant?.size).id })}>
                    {colors.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </Field>
                <Field label="Talle" htmlFor={`es-t-${it.id}`}>
                  <select id={`es-t-${it.id}`} className={inputCls} disabled={locked} value={it.variantId}
                    onChange={(e) => setItem(it.id, { variantId: Number(e.target.value) })}>
                    {sizes.map((v) => (
                      <option key={v.id} value={v.id} disabled={v.id !== it.variantId && avail(v.id) <= 0}>
                        {`${v.size} (máx. ${avail(v.id)})`}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Cantidad" htmlFor={`es-q-${it.id}`}>
                  <input id={`es-q-${it.id}`} type="number" min={1} className={`${inputCls} text-right`} value={it.quantity}
                    onChange={(e) => setItem(it.id, { quantity: Number(e.target.value) })} />
                </Field>
                <Field label="Precio cobrado" htmlFor={`es-p-${it.id}`}>
                  <input id={`es-p-${it.id}`} type="number" min={0} className={`${inputCls} text-right`} value={numVal(it.unitPrice)}
                    onChange={(e) => setItem(it.id, { unitPrice: Number(e.target.value) })} />
                </Field>
                <div>
                  <span className="mb-1.5 block text-xs text-muted">Total</span>
                  <p className="flex min-h-11 items-center justify-end text-sm font-semibold" aria-label={`Total de la prenda ${n + 1}`}>{money(it.quantity * it.unitPrice)}</p>
                </div>
              </div>
              {items.some((o) => o.id !== it.id && o.variantId === it.variantId) && (
                <p className="mt-2 text-xs text-amber-800">Hay otra línea con la misma prenda, color y talle: al guardar se suman en una sola.</p>
              )}
              {locked && <p className="mt-2 text-xs text-muted">Esta prenda ya tuvo un cambio: solo se puede corregir la cantidad y el precio.</p>}
            </fieldset>
          );
        })}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
          <PaymentFields id="es" status={status} pending={pending} onStatus={setStatus} onPending={setPending} />
        </div>
        <div className="flex justify-between border-t border-line pt-3 text-lg"><span className="text-sm text-muted">Total</span><strong>{money(total)}</strong></div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancelar</Button>
        <Button onClick={save}>Guardar</Button>
      </div>
    </Modal>
  );
}
