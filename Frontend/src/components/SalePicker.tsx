import { useMemo, useState } from 'react';
import { allocate, pickRows } from '../data/picker';
import type { PickedLine } from '../data/picker';
import { useAppState, useDerived } from '../data/store';
import { money } from '../lib/money';
import { Button, Card, Field, Th, inputCls } from './ui';

// Se busca la prenda por nombre, color o talle y se agrega. No hay que elegir mayorista:
// si la misma prenda llegó en varios envíos, el sistema descuenta primero del más viejo.
export default function SalePicker({
  onAdd, cart, title = '1. Prendas',
}: { onAdd: (lines: PickedLine[]) => void; cart: Map<number, number>; title?: string }) {
  const s = useAppState();
  const d = useDerived();
  const [query, setQuery] = useState('');
  const [qty, setQty] = useState<Record<string, number>>({});
  const rows = useMemo(() => pickRows(s, d, cart, query), [s, d, cart, query]);

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-base font-semibold">{title}</h2>
      <Field label="Buscar prenda, color o talle" htmlFor="sp-q">
        <input id="sp-q" className={inputCls} placeholder="Ej: pantalón negro M" value={query} onChange={(e) => setQuery(e.target.value)} />
      </Field>
      <div className="max-h-96 overflow-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr><Th>Prenda</Th><Th>Color</Th><Th>Talle</Th><Th right>En stock</Th><Th right>Precio</Th><Th right>Cantidad</Th><Th /></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-line">
                <td className="p-2.5 font-medium">{r.name}</td>
                <td className="p-2.5">{r.color}</td>
                <td className="p-2.5">{r.size}</td>
                <td className="p-2.5 text-right">{r.stock}</td>
                <td className="p-2.5 text-right">{money(r.price || null)}</td>
                <td className="p-2.5 text-right">
                  <input type="number" min={1} max={r.stock} aria-label={`Cantidad ${r.name} ${r.color} ${r.size}`}
                    className={`${inputCls} !w-20 text-right`} value={qty[r.key] ?? 1}
                    onChange={(e) => setQty({ ...qty, [r.key]: Number(e.target.value) })} />
                </td>
                <td className="p-2.5">
                  <Button variant="secondary" onClick={() => { onAdd(allocate(r, Math.max(1, qty[r.key] ?? 1))); setQty({ ...qty, [r.key]: 1 }); }}>
                    Agregar
                  </Button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={7} className="p-4 text-center text-muted">No hay prendas con stock para esa búsqueda.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
