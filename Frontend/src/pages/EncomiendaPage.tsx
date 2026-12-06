import { useState } from 'react';
import SizeSelect from '../components/SizeSelect';
import { Button, Card, ConfirmDialog, Field, PageHeader, Th, inputCls, numVal } from '../components/ui';
import { garmentCost, summarizeShipment } from '../domain/costs';
import { newId, recommendedPrice, removeShipment, saveShipment, setShipmentArchived, shipmentHasSales, upsertWholesaler, variantHasSales } from '../data/ops';
import type { ShipmentRow } from '../data/ops';
import { dispatch, getState, useAppState, useDerived } from '../data/store';
import { showDay, todayISO } from '../lib/format';
import { money } from '../lib/money';
import type { AppState, Shipment } from '../types/models';

const NEW = 'new';
let rowSeq = 0;
const blankRow = (): ShipmentRow => ({
  key: `r${++rowSeq}`, variantId: null, lotId: null, name: '', color: '', size: '', initialQty: 0, unitCost: 0, salePrice: null,
});

function rowsOf(s: AppState, shipment: Shipment): ShipmentRow[] {
  return s.lots
    .filter((l) => l.shipmentId === shipment.id)
    .flatMap((l) =>
      s.variants.filter((v) => v.lotId === l.id).map((v): ShipmentRow => ({
        key: `r${++rowSeq}`, variantId: v.id, lotId: l.id, name: l.name,
        color: v.color, size: v.size, initialQty: v.initialQty, unitCost: v.unitCost, salePrice: l.salePrice,
      })),
    );
}

export default function EncomiendaPage() {
  const s = useAppState();
  const d = useDerived();

  const [editingId, setEditingId] = useState<number | null>(null);
  const [wholesalerId, setWholesalerId] = useState<string>(String(s.wholesalers[0]?.id ?? ''));
  const [date, setDate] = useState(todayISO());
  const [freight, setFreight] = useState(0);
  const [packaging, setPackaging] = useState(0);
  const [handling, setHandling] = useState(0);
  const [rows, setRows] = useState<ShipmentRow[]>(() => [blankRow()]);
  const [newWholesaler, setNewWholesaler] = useState('');
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState<Shipment | null>(null);

  const reset = () => {
    setEditingId(null); setDate(todayISO()); setFreight(0); setPackaging(0); setHandling(0);
    setRows([blankRow()]); setError('');
  };

  const edit = (sh: Shipment) => {
    setEditingId(sh.id); setWholesalerId(String(sh.wholesalerId)); setDate(sh.date);
    setFreight(sh.freight); setPackaging(sh.packaging); setHandling(sh.handling);
    setRows(rowsOf(s, sh)); setError('');
    window.scrollTo({ top: 0 });
  };

  const setRow = (key: string, patch: Partial<ShipmentRow>) => setRows(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  // Un solo precio de venta por prenda: arranca en el recomendado y ella lo cambia escribiendo otro.
  // Las filas con el mismo nombre (colores y talles) comparten precio.
  const sameName = (a: ShipmentRow, b: ShipmentRow) => a.name.trim().toLowerCase() === b.name.trim().toLowerCase();
  function priceOf(r: ShipmentRow): number {
    if (!r.name.trim()) return 0;
    const group = rows.filter((x) => sameName(x, r));
    const typed = group.find((x) => x.salePrice != null)?.salePrice;
    if (typed != null) return typed;
    const first = group[0];
    return first.initialQty > 0 ? recommendedPrice(garmentCost(first.unitCost, previewPerGarment()), s.settings.suggestedMarkupPct) : 0;
  }
  function previewPerGarment(): number {
    const ok = rows.filter((r) => r.name.trim() && r.initialQty > 0);
    const n = ok.reduce((a, r) => a + r.initialQty, 0);
    return n > 0 ? (freight + packaging + handling) / n : 0;
  }
  const setPrice = (r: ShipmentRow, text: string) =>
    setRows(rows.map((x) => (sameName(x, r) ? { ...x, salePrice: text === '' ? null : Number(text) } : x)));

  const createWholesaler = () => {
    const name = newWholesaler.trim();
    if (!name) return;
    const id = newId(getState().wholesalers);
    dispatch((st) => upsertWholesaler(st, { id, name, contact: '', carrier: '' }));
    setWholesalerId(String(id));
    setNewWholesaler('');
  };

  const save = () => {
    const valid = rows.filter((r) => r.name.trim() && r.initialQty > 0);
    if (wholesalerId === '' || wholesalerId === NEW) return setError('Elegí un mayorista.');
    if (valid.length === 0) return setError('Cargá al menos una prenda con nombre y cantidad.');
    if (valid.some((r) => !r.size)) return setError('Elegí el talle de cada prenda.');
    const withPrice = valid.map((r) => ({ ...r, salePrice: priceOf(r) > 0 ? priceOf(r) : null }));
    dispatch((st) => saveShipment(st, { id: editingId, wholesalerId: Number(wholesalerId), date, freight, packaging, handling, rows: withPrice }));
    reset();
  };

  const markup = s.settings.suggestedMarkupPct;
  const num = (set: (n: number) => void) => (e: React.ChangeEvent<HTMLInputElement>) => set(Number(e.target.value));
  const cell = `${inputCls}`;

  // vista previa en vivo: el costo de la encomienda se reparte parejo entre todas las prendas
  const usable = rows.filter((r) => r.name.trim() && r.initialQty > 0);
  const names = [...new Set(usable.map((r) => r.name.trim().toLowerCase()))];
  const preview = summarizeShipment(
    { freight, packaging, handling },
    names.map((_, n) => ({ id: -(n + 1) })),
    usable.map((r) => ({ lotId: -(names.indexOf(r.name.trim().toLowerCase()) + 1), unitCost: r.unitCost, initialQty: r.initialQty })),
  );

  return (
    <>
      <PageHeader title={editingId ? 'Editar encomienda' : 'Nueva encomienda'}
        subtitle="Una encomienda por mayorista. Su costo se reparte parejo entre todas las prendas que llegan." />

      <div className="flex flex-wrap items-start gap-4">
        <div className="flex min-w-0 flex-[2_1_560px] flex-col gap-4">
          <Card>
            <h2 className="mb-3 text-base font-semibold">Datos de la encomienda</h2>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-3">
              <Field label="Mayorista" htmlFor="e-w">
                <select id="e-w" className={inputCls} value={wholesalerId} onChange={(e) => setWholesalerId(e.target.value)}>
                  {s.wholesalers.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                  <option value={NEW}>+ Crear mayorista nuevo</option>
                </select>
              </Field>
              <Field label="Fecha" htmlFor="e-d"><input id="e-d" type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
              <Field label="Flete (Andreani u otro)" htmlFor="e-f"><input id="e-f" type="number" min={0} placeholder="0" className={inputCls} value={numVal(freight)} onChange={num(setFreight)} /></Field>
              <Field label="Embalaje" htmlFor="e-p"><input id="e-p" type="number" min={0} placeholder="0" className={inputCls} value={numVal(packaging)} onChange={num(setPackaging)} /></Field>
              <Field label="Traslado al transporte" htmlFor="e-h"><input id="e-h" type="number" min={0} placeholder="0" className={inputCls} value={numVal(handling)} onChange={num(setHandling)} /></Field>
            </div>
            <p className="mt-2 text-xs text-muted">Si no te cobraron flete, embalaje o traslado, dejalo en 0: el costo se calcula igual.</p>
            {wholesalerId === NEW && (
              <div className="mt-3 flex flex-wrap items-end gap-2">
                <div className="min-w-48 flex-1">
                  <Field label="Nombre del mayorista nuevo" htmlFor="e-nw">
                    <input id="e-nw" className={inputCls} value={newWholesaler} onChange={(e) => setNewWholesaler(e.target.value)} />
                  </Field>
                </div>
                <Button variant="secondary" onClick={createWholesaler}>Crear mayorista</Button>
              </div>
            )}
          </Card>
        </div>

        <Card className="flex-[1_1_300px]">
          <h2 className="mb-3 text-base font-semibold">Resumen</h2>
          {[
            ['Costo del envío', money(preview.shipmentCost)],
            ['Prendas en la encomienda', String(preview.garments)],
            ['Envío por prenda', money(preview.perGarment)],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between border-b border-line py-2.5 text-sm"><span>{k}</span><strong>{v}</strong></div>
          ))}
          <p className="mb-1 mt-3 text-xs text-muted">Costo a recuperar de cada prenda</p>
          {names.length === 0 ? (
            <p className="text-sm text-muted">Cargá una prenda con nombre y cantidad.</p>
          ) : (
            names.map((n, i) => (
              <div key={n} className="flex justify-between gap-3 border-b border-line py-2 text-sm">
                <span>{usable.find((r) => r.name.trim().toLowerCase() === n)?.name.trim()} · {preview.lots[i].garments} u.</span>
                <strong>{money(preview.lots[i].totalCost)}</strong>
              </div>
            ))
          )}
          <div className="flex justify-between py-2.5 text-sm"><span>Costo total del pedido</span><strong>{money(preview.total)}</strong></div>
          {error && <p role="alert" className="mb-3 text-sm text-red-700">{error}</p>}
          <div className="flex flex-col gap-2">
            <Button onClick={save}>{editingId ? 'Guardar cambios' : 'Guardar encomienda'}</Button>
            {editingId && <Button variant="secondary" onClick={reset}>Cancelar</Button>}
          </div>
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 text-base font-semibold">Prendas de la encomienda</h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead><tr><Th>Prenda</Th><Th>Color</Th><Th>Talle</Th><Th right>Cant.</Th><Th right>Costo mayorista</Th><Th right>Costo por prenda</Th><Th right>Precio de venta</Th><Th /></tr></thead>
            <tbody>
              {rows.map((r, i) => {
                const ok = r.name.trim() && r.initialQty > 0;
                const cost = garmentCost(r.unitCost, preview.perGarment);
                const locked = r.variantId != null && variantHasSales(s, r.variantId);
                return (
                  <tr key={r.key} className="border-t border-line align-top">
                    <td className="p-1.5"><input aria-label={`Nombre de la prenda ${i + 1}`} placeholder="Ej: Pollera Mini" className={`${cell} min-w-40`} value={r.name} onChange={(e) => setRow(r.key, { name: e.target.value })} /></td>
                    <td className="p-1.5"><input aria-label={`Color de la prenda ${i + 1}`} className={`${cell} min-w-24`} value={r.color} onChange={(e) => setRow(r.key, { color: e.target.value })} /></td>
                    <td className="p-1.5"><SizeSelect label={`Talle de la prenda ${i + 1}`} className="!w-36" value={r.size} onChange={(size) => setRow(r.key, { size })} /></td>
                    <td className="p-1.5"><input type="number" min={0} aria-label={`Cantidad de la prenda ${i + 1}`} className={`${cell} !w-20 text-right`} value={numVal(r.initialQty)} onChange={(e) => setRow(r.key, { initialQty: Number(e.target.value) })} /></td>
                    <td className="p-1.5"><input type="number" min={0} aria-label={`Costo mayorista de la prenda ${i + 1}`} className={`${cell} !w-32 text-right`} value={numVal(r.unitCost)} onChange={(e) => setRow(r.key, { unitCost: Number(e.target.value) })} /></td>
                    <td className="p-2.5 text-right">{ok ? money(cost) : '—'}</td>
                    <td className="p-1.5"><input type="number" min={0} aria-label={`Precio de venta de la prenda ${i + 1}`} className={`${cell} !w-28 text-right`} value={numVal(priceOf(r))} onChange={(e) => setPrice(r, e.target.value)} /></td>
                    <td className="p-1.5">
                      <Button variant="ghost" disabled={locked} title={locked ? 'Ya tiene ventas: no se puede quitar' : undefined}
                        onClick={() => setRows(rows.filter((x) => x.key !== r.key))}>Quitar</Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted">El precio de venta arranca en el costo + {markup} %: escribí otro número para cambiarlo. Las filas con el mismo nombre son colores y talles de la misma prenda y comparten precio.</p>
        <div className="mt-3"><Button variant="secondary" onClick={() => setRows([...rows, blankRow()])}>Agregar prenda</Button></div>
      </Card>

      <Card>
        <h2 className="mb-3 text-base font-semibold">Encomiendas cargadas</h2>
        {s.shipments.length === 0 ? (
          <p className="text-sm text-muted">Todavía no hay encomiendas.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead><tr><Th>Fecha</Th><Th>Mayorista</Th><Th>Prendas</Th><Th right>Costo del envío</Th><Th /></tr></thead>
              <tbody>
                {[...s.shipments].sort((a, b) => b.date.localeCompare(a.date)).map((sh) => {
                  const lots = s.lots.filter((l) => l.shipmentId === sh.id);
                  const archived = lots.length > 0 && lots.every((l) => l.archived);
                  const sold = shipmentHasSales(s, sh.id);
                  return (
                    <tr key={sh.id} className="border-t border-line">
                      <td className="p-2.5">{showDay(sh.date)}</td>
                      <td className="p-2.5">{s.wholesalers.find((w) => w.id === sh.wholesalerId)?.name}</td>
                      <td className="p-2.5">{lots.map((l) => l.name).join(', ') || '—'}{archived ? ' (archivado)' : ''}</td>
                      <td className="p-2.5 text-right">{money(d.shipments.get(sh.id)?.cost)}</td>
                      <td className="p-2.5 text-right">
                        <Button variant="ghost" onClick={() => edit(sh)}>Editar</Button>
                        <Button variant="ghost" onClick={() => dispatch((st) => setShipmentArchived(st, sh.id, !archived))}>{archived ? 'Desarchivar' : 'Archivar'}</Button>
                        {!sold && <Button variant="ghost" onClick={() => setDeleting(sh)}>Eliminar</Button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-xs text-muted">Una encomienda con ventas no se elimina: se archiva y sus ventas siguen contando en la ganancia.</p>
      </Card>

      {deleting && (
        <ConfirmDialog title="Eliminar encomienda" confirmLabel="Eliminar"
          message={`Se elimina la encomienda del ${showDay(deleting.date)} con sus prendas. No tiene ventas.`}
          onCancel={() => setDeleting(null)}
          onConfirm={() => { dispatch((st) => removeShipment(st, deleting.id)); if (editingId === deleting.id) reset(); setDeleting(null); }} />
      )}
    </>
  );
}
