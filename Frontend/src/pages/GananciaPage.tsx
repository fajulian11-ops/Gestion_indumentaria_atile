import { useMemo, useState } from 'react';
import { Card, Empty, Field, PageHeader, StatusPill, Th, inputCls } from '../components/ui';
import { monthReport, monthsWithSales } from '../data/derive';
import { wholesalerOfLot } from '../data/joins';
import { useAppState, useDerived } from '../data/store';
import { monthLabel, showDateTime, showShort } from '../lib/format';
import { money } from '../lib/money';
import { compareSizes } from '../lib/search';

const tone = (n: number) => (n > 0 ? 'text-ok' : n < 0 ? 'text-red-700' : '');

// Todo sale de las ventas: la ganancia de cada prenda cuenta en el mes en que se supera su costo.
export default function GananciaPage() {
  const s = useAppState();
  const d = useDerived();
  const months = useMemo(() => monthsWithSales(d), [d]);
  const [chosen, setChosen] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const month = months.includes(chosen) ? chosen : months[0] ?? '';
  const report = useMemo(() => (month ? monthReport(s, d, month) : null), [s, d, month]);
  const items = report?.lots ?? [];
  const selected = items.find((i) => i.lot.id === selectedId) ?? items[0] ?? null;
  const info = selected ? d.lots.get(selected.lot.id) : undefined;

  const byWholesaler = new Map<number, { name: string; sold: number; profit: number }>();
  for (const i of items) {
    const w = wholesalerOfLot(s, i.lot);
    if (!w) continue;
    const cur = byWholesaler.get(w.id) ?? { name: w.name, sold: 0, profit: 0 };
    byWholesaler.set(w.id, { name: w.name, sold: cur.sold + i.soldInMonth, profit: cur.profit + i.profit });
  }

  return (
    <>
      <PageHeader title="Ganancia mensual" subtitle="Qué se vendió en el mes, de qué prendas, y cuánto se ganó. Elegí una prenda para ver su detalle." />
      {!report ? (
        <Empty>Todavía no hay ventas.</Empty>
      ) : (
        <>
          <Card className="max-w-xs">
            <Field label="Mes" htmlFor="g-m">
              <select id="g-m" className={inputCls} value={month} onChange={(e) => { setChosen(e.target.value); setSelectedId(null); }}>
                {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
              </select>
            </Field>
          </Card>

          <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
            <Card><p className="text-xs text-muted">Vendido en el mes</p><p className="mt-1 text-[22px] font-semibold">{money(report.soldInMonth)}</p><p className="text-xs text-muted">{report.units} unidades</p></Card>
            <Card><p className="text-xs text-muted">Ganancia del mes</p><p className={`mt-1 text-[22px] font-semibold ${tone(report.profit)}`}>{money(report.profit)}</p></Card>
            <Card>
              <p className="text-xs text-muted">Por mayorista</p>
              {[...byWholesaler.values()].map((w) => (
                <div key={w.name} className="flex justify-between gap-2 py-1 text-sm"><span>{w.name} · vendió {money(w.sold)}</span><strong className={tone(w.profit)}>{money(w.profit)}</strong></div>
              ))}
            </Card>
          </div>

          <div className="flex flex-wrap items-start gap-4">
            <div className="flex flex-[1_1_240px] flex-col gap-2">
              <h2 className="text-sm font-semibold">Prendas vendidas en el mes</h2>
              {items.map((i) => (
                <button key={i.lot.id} type="button" aria-pressed={i.lot.id === selected?.lot.id} onClick={() => setSelectedId(i.lot.id)}
                  className={`min-h-11 rounded-lg px-3.5 py-3 text-left text-sm ${i.lot.id === selected?.lot.id ? 'border-2 border-accent bg-accent-soft' : 'border border-stone-300 bg-white'}`}>
                  <strong>{i.lot.name}</strong><span className={`float-right font-semibold ${tone(i.profit)}`}>{money(i.profit)}</span>
                  <span className="block text-xs text-muted">{wholesalerOfLot(s, i.lot)?.name} · {i.unitsInMonth} {i.unitsInMonth === 1 ? 'unidad' : 'unidades'} · {money(i.soldInMonth)}</span>
                </button>
              ))}
            </div>

            {selected && info && (
              <div className="flex min-w-0 flex-[3_1_520px] flex-col gap-4">
                <Card>
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold">{selected.lot.name}</h2>
                      <p className="text-xs text-muted">{wholesalerOfLot(s, selected.lot)?.name} · envío del {showShort(s.shipments.find((x) => x.id === selected.lot.shipmentId)?.date ?? '')}</p>
                    </div>
                    <div className="text-right"><p className="text-xs text-muted">Ganancia del mes</p><strong className={`text-xl ${tone(selected.profit)}`}>{money(selected.profit)}</strong></div>
                  </div>
                  <div className="my-3 flex flex-wrap gap-8 text-sm">
                    <div><p className="text-xs text-muted">Ingresaron</p><strong>{info.ingresaron}</strong></div>
                    <div><p className="text-xs text-muted">Vendidas en el mes</p><strong>{selected.unitsInMonth}</strong></div>
                    <div><p className="text-xs text-muted">Vendidas en total</p><strong>{selected.unitsTotal}</strong></div>
                    <div><p className="text-xs text-muted">En stock hoy</p><strong>{info.quedan}</strong></div>
                    <div><p className="text-xs text-muted">Estado</p><StatusPill status={info.status} pct={info.recoveredPct} /></div>
                  </div>
                  <div className="flex flex-wrap justify-between gap-2 text-sm">
                    <span>Costo a recuperar: <strong>{money(info.cost)}</strong></span>
                    <span>Recuperado a fin de mes: <strong>{money(selected.accumulated)}</strong></span>
                  </div>
                  <p className="mt-2 text-xs text-muted">
                    {selected.accumulated < info.cost
                      ? 'Todavía no recuperó su costo, así que lo vendido sirve para recuperarlo y no suma ganancia.'
                      : 'Ya recuperó su costo: lo que supera el costo cuenta como ganancia en el mes en que se vendió.'}
                  </p>
                </Card>

                <Card>
                  <h2 className="mb-2 text-base font-semibold">Colores y talles</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-sm">
                      <thead><tr><Th>Color</Th><Th>Talle</Th><Th right>Ingresaron</Th><Th right>Vendidas en el mes</Th><Th right>Vendidas en total</Th><Th right>En stock hoy</Th></tr></thead>
                      <tbody>
                        {[...selected.variants].sort((a, b) => a.variant.color.localeCompare(b.variant.color) || compareSizes(a.variant.size, b.variant.size)).map((v) => (
                          <tr key={v.variant.id} className="border-t border-line">
                            <td className="p-2.5">{v.variant.color}</td><td className="p-2.5">{v.variant.size}</td>
                            <td className="p-2.5 text-right">{v.variant.initialQty}</td><td className="p-2.5 text-right">{v.unitsInMonth}</td>
                            <td className="p-2.5 text-right">{v.unitsTotal}</td><td className="p-2.5 text-right">{v.quedan}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>

                <Card>
                  <h2 className="mb-2 text-base font-semibold">Ventas del mes</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-sm">
                      <thead><tr><Th>Cuándo</Th><Th>Color</Th><Th>Talle</Th><Th right>Cant.</Th><Th right>Precio</Th></tr></thead>
                      <tbody>
                        {selected.sales.map((x, n) => (
                          <tr key={n} className="border-t border-line">
                            <td className="p-2.5">{showDateTime(x.date)}</td><td className="p-2.5">{x.variant.color}</td><td className="p-2.5">{x.variant.size}</td>
                            <td className="p-2.5 text-right">{x.quantity}</td><td className="p-2.5 text-right">{money(x.unitPrice)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}
