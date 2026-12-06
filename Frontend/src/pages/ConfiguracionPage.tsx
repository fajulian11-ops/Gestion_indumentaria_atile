import { useState } from 'react';
import { Button, Card, ConfirmDialog, Field, PageHeader, inputCls } from '../components/ui';
import { setMarkup } from '../data/ops';
import { dispatch, resetDemoData, useAppState } from '../data/store';

export default function ConfiguracionPage() {
  const s = useAppState();
  const [pct, setPct] = useState(String(s.settings.suggestedMarkupPct));
  const [saved, setSaved] = useState(false);
  const [resetting, setResetting] = useState(false);

  return (
    <>
      <PageHeader title="Configuración" subtitle="Ajustes generales del sistema." />

      <Card className="max-w-lg">
        <h2 className="mb-1 text-base font-semibold">Precio recomendado</h2>
        <p className="mb-3 text-xs text-muted">Porcentaje que se suma al costo de cada prenda. Es solo una guía: el precio real lo cargás vos.</p>
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-32">
            <Field label="Porcentaje (%)" htmlFor="cfg-pct">
              <input id="cfg-pct" type="number" min={0} className={inputCls} value={pct} onChange={(e) => { setPct(e.target.value); setSaved(false); }} />
            </Field>
          </div>
          <Button onClick={() => { dispatch((st) => setMarkup(st, Math.max(0, Number(pct) || 0))); setSaved(true); }}>Guardar</Button>
          {saved && <span role="status" className="text-sm text-ok">Guardado</span>}
        </div>
      </Card>

      <Card className="max-w-lg">
        <h2 className="mb-1 text-base font-semibold">Datos de ejemplo</h2>
        <p className="mb-3 text-xs text-muted">La maqueta guarda lo que cargás en este navegador. Podés volver a los datos de ejemplo originales.</p>
        <Button variant="danger" onClick={() => setResetting(true)}>Restablecer datos de ejemplo</Button>
      </Card>

      {resetting && (
        <ConfirmDialog title="Restablecer datos" confirmLabel="Restablecer" message="Se pierde todo lo que cargaste y vuelven los datos de ejemplo."
          onCancel={() => setResetting(false)} onConfirm={() => { resetDemoData(); setPct('50'); setResetting(false); }} />
      )}
    </>
  );
}
