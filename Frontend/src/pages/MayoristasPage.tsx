import { useMemo, useState } from 'react';
import { Button, Card, ConfirmDialog, Field, PageHeader, StatusPill, Th, inputCls } from '../components/ui';
import { newId, removeWholesaler, upsertWholesaler, wholesalerHasShipments } from '../data/ops';
import { dispatch, getState, useAppState, useDerived } from '../data/store';
import { monthLabel, showDateTime, showShort, ymOf } from '../lib/format';
import { money } from '../lib/money';
import type { Wholesaler } from '../types/models';

const blank = { name: '', contact: '', carrier: '' };

export default function MayoristasPage() {
  const s = useAppState();
  const d = useDerived();
  const [month, setMonth] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<number | 'new' | null>(null);
  const [form, setForm] = useState(blank);
  const [loadedFor, setLoadedFor] = useState<number | 'new' | null>(null);
  const [removing, setRemoving] = useState<Wholesaler | null>(null);

  const list = s.wholesalers.filter((w) => w.name.toLowerCase().includes(search.trim().toLowerCase()));
  const current = selectedId ?? s.wholesalers[0]?.id ?? 'new';
  const selected = typeof current === 'number' ? s.wholesalers.find((w) => w.id === current) : undefined;

  // el formulario se carga al cambiar de mayorista
  if (loadedFor !== current) {
    setLoadedFor(current);
    setForm(selected ? { name: selected.name, contact: selected.contact, carrier: selected.carrier } : blank);
  }

  const save = () => {
    if (!form.name.trim()) return;
    const id = selected?.id ?? newId(getState().wholesalers);
    dispatch((st) => upsertWholesaler(st, { id, name: form.name.trim(), contact: form.contact.trim(), carrier: form.carrier.trim() }));
    setSelectedId(id);
    setLoadedFor(id);
  };

  const lots = selected ? s.lots.filter((l) => s.shipments.find((x) => x.id === l.shipmentId)?.wholesalerId === selected.id) : [];
  const blocked = selected ? wholesalerHasShipments(s, selected.id) : false;

  // lo vendido de este mayorista, con prenda, color, talle y fecha
  const lotIds = new Set(lots.map((l) => l.id));
  const allSold = useMemo(
    () =>
      d.lines
        .filter((l) => lotIds.has(l.lotId) && l.quantity > 0)
        .map((l) => ({ date: l.saleDate, quantity: l.quantity, unitPrice: l.unitPrice, lot: s.lots.find((x) => x.id === l.lotId), variant: s.variants.find((x) => x.id === l.lotVariantId) }))
        .sort((a, b) => b.date.getTime() - a.date.getTime()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [d, s, selected?.id],
  );
  const sellMonths = [...new Set(allSold.map((x) => ymOf(x.date)))].sort().reverse();
  const monthShown = month === 'all' || sellMonths.includes(month) ? month : 'all';
  const sold = monthShown === 'all' ? allSold : allSold.filter((x) => ymOf(x.date) === monthShown);
  const soldUnits = sold.reduce((a, x) => a + x.quantity, 0);
  const soldTotal = sold.reduce((a, x) => a + x.quantity * x.unitPrice, 0);

  return (
    <>
      <PageHeader title="Mayoristas" subtitle="Cargá a quién le comprás. Las prendas y lo que se vendió de cada mayorista salen de sus envíos y ventas."
        action={<Button onClick={() => setSelectedId('new')}>Nuevo mayorista</Button>} />
      <div className="flex flex-wrap items-start gap-4">
        <Card className="flex flex-[1_1_260px] flex-col gap-2">
          <Field label="Buscar mayorista" htmlFor="m-q"><input id="m-q" className={inputCls} value={search} onChange={(e) => setSearch(e.target.value)} /></Field>
          {list.map((w) => (
            <button key={w.id} type="button" aria-pressed={w.id === selected?.id} onClick={() => setSelectedId(w.id)}
              className={`min-h-11 rounded-lg px-3.5 py-3 text-left text-sm ${w.id === selected?.id ? 'border-2 border-accent bg-accent-soft' : 'border border-stone-300 bg-white'}`}>
              <strong>{w.name}</strong>
              <span className="block text-xs text-muted">{s.shipments.filter((x) => x.wholesalerId === w.id).length} envíos</span>
            </button>
          ))}
          {list.length === 0 && <p className="text-sm text-muted">No hay mayoristas con ese nombre.</p>}
        </Card>

        <div className="flex min-w-0 flex-[3_1_520px] flex-col gap-4">
          <Card>
            <h2 className="mb-3 text-base font-semibold">{selected ? `Datos de ${selected.name}` : 'Nuevo mayorista'}</h2>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
              <Field label="Nombre" htmlFor="m-n"><input id="m-n" className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <Field label="Contacto (opcional)" htmlFor="m-c"><input id="m-c" className={inputCls} value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} /></Field>
              <Field label="Transporte" htmlFor="m-t"><input id="m-t" className={inputCls} value={form.carrier} onChange={(e) => setForm({ ...form, carrier: e.target.value })} /></Field>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={save}>{selected ? 'Guardar cambios' : 'Crear mayorista'}</Button>
              {selected && <Button variant="danger" disabled={blocked} onClick={() => setRemoving(selected)}>Eliminar</Button>}
            </div>
            {selected && blocked && <p className="mt-2 text-xs text-muted">Un mayorista con envíos cargados no se puede eliminar, así no se pierde el historial.</p>}
          </Card>

          {selected && (
            <>
              <Card>
                <h2 className="mb-3 text-base font-semibold">Prendas que llegaron de {selected.name}</h2>
                {lots.length === 0 ? (
                  <p className="text-sm text-muted">Todavía no hay envíos de este mayorista.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-sm">
                      <thead><tr><Th>Prenda</Th><Th>Envío</Th><Th right>Ingresaron</Th><Th right>Vendidas</Th><Th right>Quedan</Th><Th>Estado</Th></tr></thead>
                      <tbody>
                        {lots.map((l) => {
                          const info = d.lots.get(l.id);
                          return (
                            <tr key={l.id} className="border-t border-line">
                              <td className="p-2.5">{l.name}{l.archived ? ' (archivada)' : ''}</td>
                              <td className="p-2.5">{showShort(s.shipments.find((x) => x.id === l.shipmentId)?.date ?? '')}</td>
                              <td className="p-2.5 text-right">{info?.ingresaron ?? '—'}</td>
                              <td className="p-2.5 text-right">{info?.vendidas ?? '—'}</td>
                              <td className="p-2.5 text-right">{info?.quedan ?? '—'}</td>
                              <td className="p-2.5"><StatusPill status={info?.status ?? null} pct={info?.recoveredPct} /></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              <Card>
                <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                  <h2 className="text-base font-semibold">Qué se vendió de {selected.name}</h2>
                  <div className="w-48">
                    <Field label="Mes" htmlFor="m-mes">
                      <select id="m-mes" className={inputCls} value={monthShown} onChange={(e) => setMonth(e.target.value)}>
                        <option value="all">Todos los meses</option>
                        {sellMonths.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
                      </select>
                    </Field>
                  </div>
                </div>
                {sold.length === 0 ? (
                  <p className="text-sm text-muted">No hay ventas de este mayorista en el período.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-sm">
                      <thead><tr><Th>Cuándo</Th><Th>Prenda</Th><Th>Color</Th><Th>Talle</Th><Th right>Cant.</Th><Th right>Precio</Th></tr></thead>
                      <tbody>
                        {sold.map((x, n) => (
                          <tr key={n} className="border-t border-line">
                            <td className="p-2.5">{showDateTime(x.date)}</td><td className="p-2.5">{x.lot?.name}</td>
                            <td className="p-2.5">{x.variant?.color}</td><td className="p-2.5">{x.variant?.size}</td>
                            <td className="p-2.5 text-right">{x.quantity}</td><td className="p-2.5 text-right">{money(x.unitPrice)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="mt-2 text-right text-sm">{soldUnits} {soldUnits === 1 ? 'unidad' : 'unidades'} · <strong>{money(soldTotal)}</strong></p>
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      </div>
      {removing && (
        <ConfirmDialog title="Eliminar mayorista" confirmLabel="Eliminar" message={`Se elimina ${removing.name}.`}
          onCancel={() => setRemoving(null)}
          onConfirm={() => { dispatch((st) => removeWholesaler(st, removing.id)); setSelectedId(null); setRemoving(null); }} />
      )}
    </>
  );
}
