import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, ConfirmDialog, Empty, Field, Modal, PageHeader, StatusPill, inputCls, numVal } from '../components/ui';
import { lotHasSales, recommendedPrice, removeLot, setLotArchived, updateLot } from '../data/ops';
import { stockCards } from '../data/stockView';
import { sizeLabel } from '../domain/sizes';
import type { StockCard, StockFilters } from '../data/stockView';
import { dispatch, useAppState, useDerived } from '../data/store';
import { showShort } from '../lib/format';
import { money } from '../lib/money';
import type { Lot } from '../types/models';

function LotForm({ lot, onClose }: { lot: Lot; onClose: () => void }) {
  const [name, setName] = useState(lot.name);
  const [price, setPrice] = useState(lot.salePrice);
  const st = useAppState();
  const d = useDerived();
  const cost = d.variants.get(st.variants.find((v) => v.lotId === lot.id)?.id ?? -1)?.costPerGarment;
  const save = () => {
    if (!name.trim()) return;
    dispatch((st) => updateLot(st, lot.id, { name: name.trim(), salePrice: price }));
    onClose();
  };
  return (
    <Modal title="Editar prenda" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <Field label="Nombre de la prenda" htmlFor="lot-name"><input id="lot-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Precio de venta" htmlFor="lot-price">
          <input id="lot-price" type="number" min={0} className={inputCls} value={numVal(price)} onChange={(e) => setPrice(Number(e.target.value))} />
        </Field>
        {cost != null && <p className="text-xs text-muted">Costo por prenda {money(cost)}. Con +{st.settings.suggestedMarkupPct} % serían {money(recommendedPrice(cost, st.settings.suggestedMarkupPct))}.</p>}
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancelar</Button>
        <Button onClick={save}>Guardar</Button>
      </div>
    </Modal>
  );
}

const range = (xs: number[]) => {
  const lo = Math.min(...xs), hi = Math.max(...xs);
  return lo === hi ? money(lo) : `${money(lo)} – ${money(hi)}`;
};

export default function StockPage() {
  const s = useAppState();
  const d = useDerived();
  const [filters, setFilters] = useState<StockFilters>({ query: '', wholesalerId: 'all', onlyInStock: true, showArchived: false });
  const [editing, setEditing] = useState<Lot | null>(null);
  const [deleting, setDeleting] = useState<Lot | null>(null);

  const cards = useMemo(() => stockCards(s, d, filters), [s, d, filters]);
  const units = cards.reduce((a, c) => a + c.unitsShown, 0);

  return (
    <>
      <PageHeader title="Stock" subtitle="Lo que tenés disponible de cada prenda, por talle y color."
        action={<Link to="/encomienda" className="inline-flex min-h-11 items-center rounded-lg bg-accent px-4 text-sm font-medium text-white">Nueva encomienda</Link>} />

      <Card className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] items-end gap-3">
        <Field label="Buscar prenda, color o talle" htmlFor="f-search">
          <input id="f-search" className={inputCls} placeholder="Ej: pantalón negro M" value={filters.query} onChange={(e) => setFilters({ ...filters, query: e.target.value })} />
        </Field>
        <Field label="Mayorista" htmlFor="f-w">
          <select id="f-w" className={inputCls} value={filters.wholesalerId} onChange={(e) => setFilters({ ...filters, wholesalerId: e.target.value === 'all' ? 'all' : Number(e.target.value) })}>
            <option value="all">Todos</option>
            {s.wholesalers.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
        </Field>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={filters.onlyInStock} onChange={(e) => setFilters({ ...filters, onlyInStock: e.target.checked })} />
          Solo lo que tiene stock
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={filters.showArchived} onChange={(e) => setFilters({ ...filters, showArchived: e.target.checked })} />
          Mostrar archivadas
        </label>
      </Card>

      {cards.length === 0 ? (
        <Empty>No hay prendas con esos filtros.</Empty>
      ) : (
        <>
          <p className="text-sm text-muted" role="status">{cards.length} {cards.length === 1 ? 'prenda' : 'prendas'} · {units} {units === 1 ? 'unidad' : 'unidades'} en stock</p>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(340px,1fr))] gap-4">
            {cards.map((c) => <PrendaCard key={c.lot.id} card={c} onEdit={() => setEditing(c.lot)} onDelete={() => setDeleting(c.lot)} />)}
          </div>
        </>
      )}

      {editing && <LotForm lot={editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog title="Eliminar prenda" confirmLabel="Eliminar"
          message={`Se elimina ${deleting.name} con todos sus colores y talles. No tiene ventas.`}
          onCancel={() => setDeleting(null)}
          onConfirm={() => { dispatch((st) => removeLot(st, deleting.id)); setDeleting(null); }} />
      )}
    </>
  );
}

function PrendaCard({ card, onEdit, onDelete }: { card: StockCard; onEdit: () => void; onDelete: () => void }) {
  const s = useAppState();
  const d = useDerived();
  const { lot } = card;
  const info = d.lots.get(lot.id);
  const vs = s.variants.filter((v) => v.lotId === lot.id).map((v) => d.variants.get(v.id)).filter((x) => x != null);
  const sold = lotHasSales(s, lot.id);

  return (
    <Card className={`flex flex-col gap-3 ${lot.archived ? 'opacity-70' : ''}`}>
      <section aria-label={lot.name} className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">{lot.name}</h2>
            <p className="mt-0.5 text-xs text-muted">{card.wholesaler?.name} · envío del {showShort(card.date)}{lot.archived ? ' · Archivada' : ''}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted">Quedan</p>
            <strong>{info ? `${info.quedan} de ${info.ingresaron}` : '—'}</strong>
          </div>
        </div>

        <div className="flex flex-col">
          {card.sizes.map((sz) => (
            <div key={sz.size} className="flex items-baseline gap-3 border-t border-line py-2 text-sm">
              <span className="w-24 shrink-0 text-muted">{sizeLabel(sz.size)}</span>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {sz.items.map(({ variant, quedan }) => (
                  <span key={variant.id} className={quedan === 0 ? 'text-muted' : ''}>
                    {variant.color} <strong>{quedan}</strong>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 border-t border-line pt-3 text-xs">
          <dt className="text-muted">Precio de venta</dt><dd className="text-right font-semibold">{money(lot.salePrice || null)}</dd>
          <dt className="text-muted">Costo por prenda</dt><dd className="text-right">{vs.length ? range(vs.map((v) => v.costPerGarment)) : '—'}</dd>
        </dl>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusPill status={info?.status ?? null} pct={info?.recoveredPct} />
          <div className="flex flex-wrap gap-1">
            <Button variant="ghost" onClick={onEdit}>Editar</Button>
            <Button variant="ghost" onClick={() => dispatch((st) => setLotArchived(st, lot.id, !lot.archived))}>
              {lot.archived ? 'Desarchivar' : 'Archivar'}
            </Button>
            {!sold && <Button variant="ghost" onClick={onDelete}>Eliminar</Button>}
          </div>
        </div>
      </section>
    </Card>
  );
}
