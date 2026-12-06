import { shipmentDateOfLot, variantInfo } from '../data/joins';
import { useAppState, useDerived } from '../data/store';
import { showShort } from '../lib/format';
import { money } from '../lib/money';
import { Button, inputCls, numVal } from './ui';

export interface CartLine { key: string; lotId: number; variantId: number; quantity: number; unitPrice: number }

// Prendas de la venta o del cambio: cantidad y precio cobrado se pueden corregir.
export default function LinesEditor({
  lines, onChange, emptyText,
}: { lines: CartLine[]; onChange: (l: CartLine[]) => void; emptyText: string }) {
  const s = useAppState();
  const d = useDerived();
  if (lines.length === 0) return <p className="text-sm text-muted">{emptyText}</p>;
  const set = (key: string, patch: Partial<CartLine>) => onChange(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  return (
    <ul className="flex flex-col">
      {lines.map((l) => {
        const info = variantInfo(s, l.variantId);
        const others = lines.filter((x) => x.variantId === l.variantId && x.key !== l.key).reduce((a, x) => a + x.quantity, 0);
        const max = Math.max(1, (d.variants.get(l.variantId)?.quedan ?? 1) - others);
        return (
          <li key={l.key} className="flex flex-wrap items-center gap-2 border-b border-line py-2.5 text-sm">
            <span className="min-w-0 flex-1">
              {info.label}
              <span className="block text-xs text-muted">{info.lot ? `Envío del ${showShort(shipmentDateOfLot(s, info.lot))}` : ''}</span>
            </span>
            <input type="number" min={1} max={max} aria-label={`Cantidad de ${info.label}`} className={`${inputCls} !w-16 text-right`}
              value={l.quantity} onChange={(e) => set(l.key, { quantity: Math.min(max, Math.max(1, Number(e.target.value))) })} />
            <input type="number" min={0} aria-label={`Precio cobrado de ${info.label}`} placeholder="Precio"
              className={`${inputCls} !w-28 text-right`} value={numVal(l.unitPrice)}
              onChange={(e) => set(l.key, { unitPrice: Number(e.target.value) })} />
            <span className="w-24 text-right font-medium" aria-label={`Total de ${info.label}`}>{money(l.quantity * l.unitPrice)}</span>
            <Button variant="ghost" onClick={() => onChange(lines.filter((x) => x.key !== l.key))}>Quitar</Button>
          </li>
        );
      })}
    </ul>
  );
}
