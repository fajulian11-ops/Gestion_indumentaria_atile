import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Button from "../../components/ui/Button";
import KpiCard from "../../components/ui/KpiCard";
import CalendarioEnvios from "../../components/envios/CalendarioEnvios";
import CancelarEnvioModal from "../../components/envios/CancelarEnvioModal";
import EntregarEnvioModal from "../../components/envios/EntregarEnvioModal";
import EnvioCard from "../../components/envios/EnvioCard";
import EnvioFormModal from "../../components/envios/EnvioFormModal";
import { colorEstado, diaLargo, ESTADOS_ENVIO, MESES, mesDe, plural } from "../../components/envios/estados";
import { useDatos } from "../../store/DatosContext";
import { useFiltro } from "../../hooks/useFiltro";
import { hoyISO } from "../../utils/format";
import type { Envio } from "../../types";

const FILTROS = ["Todos", ...ESTADOS_ENVIO];
const ORDEN = { Pendiente: 0, Entregado: 1, Cancelado: 2 };

// Envíos a domicilio: calendario del mes y, al costado, las tarjetas del día elegido (con scroll si son muchas).
export default function Envios() {
  const { envios } = useDatos();
  const hoy = hoyISO();
  const [dia, setDia] = useFiltro("envios.dia", hoy);
  const [mes, setMes] = useFiltro("envios.mes", mesDe(hoy));
  const [estado, setEstado] = useFiltro("envios.estado", "Todos", FILTROS);
  const [registrando, setRegistrando] = useState(false);
  const [editando, setEditando] = useState<Envio | null>(null);
  const [entregando, setEntregando] = useState<Envio | null>(null);
  const [cancelando, setCancelando] = useState<Envio | null>(null);

  const pasa = (e: Envio) => estado === "Todos" || e.estado === estado;
  const [anio, m] = mes.split("-").map(Number);
  const delMes = envios.filter((e) => mesDe(e.fechaISO) === mes);
  const realizados = delMes.filter((e) => e.estado === "Entregado").length;
  const pendientesMes = delMes.filter((e) => e.estado === "Pendiente").length;
  const deHoy = envios.filter((e) => e.fechaISO === hoy);
  const detalleHoy = ESTADOS_ENVIO.map((s) => [s, deHoy.filter((e) => e.estado === s).length] as const)
    .filter(([, n]) => n > 0)
    .map(([s, n]) => plural(n, s.toLowerCase(), `${s.toLowerCase()}s`))
    .join(" · ");

  const resumen = [
    { etiqueta: "Envíos realizados este mes", valor: String(realizados), detalle: `entregados en ${MESES[m - 1]} ${anio}`, color: "", tono: undefined, destacado: false },
    { etiqueta: "Envíos pendientes", valor: String(pendientesMes), detalle: `por realizar en ${MESES[m - 1]} ${anio}`, color: "text-[#6f5300]", tono: "pendiente" as const, destacado: false },
    { etiqueta: "Envíos de hoy", valor: String(deHoy.length), detalle: detalleHoy || "no hay envíos para hoy", color: "text-bordo", tono: undefined, destacado: true },
  ];

  const delDia = envios.filter((e) => e.fechaISO === dia);
  const tarjetas = delDia.filter(pasa).sort((a, b) => ORDEN[a.estado] - ORDEN[b.estado] || a.id - b.id);
  const pendientesDia = delDia.filter((e) => e.estado === "Pendiente").length;

  const elegirDia = (d: string) => {
    setDia(d);
    if (mesDe(d) !== mes) setMes(mesDe(d));
  };

  // Desde Ventas se llega con ?dia=aaaa-mm-dd: se muestra ese día y se limpia la dirección.
  const [parametros, setParametros] = useSearchParams();
  const diaPedido = parametros.get("dia");
  useEffect(() => {
    if (!diaPedido) return;
    if (/^\d{4}-\d{2}-\d{2}$/.test(diaPedido)) elegirDia(diaPedido);
    setParametros({ vista: "envios" }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diaPedido]);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight">Envíos</h1>
          <p className="mt-1 text-xs text-apagado">Envíos para realizar estos días</p>
        </div>
        <Button className="max-sm:min-h-12 max-sm:w-full" onClick={() => setRegistrando(true)}>Registrar envío</Button>
      </header>

      {/* En el celular, los tres números van en una sola tarjeta, un renglón cada uno. */}
      <ul aria-label="Resumen" className="rounded-2xl border border-borde bg-white px-4 py-1 sm:hidden">
        {resumen.map((r) => (
          <li key={r.etiqueta} className="flex items-center justify-between gap-3 border-b border-linea py-3 last:border-b-0">
            <div>
              <div className="text-[13px] font-medium">{r.etiqueta}</div>
              <div className="text-xs text-apagado">{r.detalle}</div>
            </div>
            <span className={`text-2xl font-bold ${r.color}`}>{r.valor}</span>
          </li>
        ))}
      </ul>
      <div className="hidden grid-cols-3 gap-3.5 sm:grid">
        {resumen.map((r) => <KpiCard key={r.etiqueta} etiqueta={r.etiqueta} valor={r.valor} detalle={r.detalle} tono={r.tono} destacado={r.destacado} />)}
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-semibold text-apagado">Estado</span>
        <div role="radiogroup" aria-label="Estado" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-0.5 sm:mx-0 sm:flex-wrap sm:px-0">
          {FILTROS.map((f) => (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={estado === f}
              onClick={() => setEstado(f)}
              className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-[10px] border px-4 text-sm font-semibold ${
                estado === f ? "border-bordo bg-[#f7e9ee] text-bordo" : "border-[#d9d0c7] bg-white text-tinta hover:bg-[#f2ece6]"
              }`}
            >
              <span aria-hidden="true" className="size-[9px] rounded-full" style={{ background: f === "Todos" ? "#8e2f50" : colorEstado[f as Envio["estado"]].punto }} />
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(340px,2fr)]">
        <CalendarioEnvios mes={mes} dia={dia} hoy={hoy} envios={envios.filter(pasa)} onMes={setMes} onDia={elegirDia} />

        {/* En pantallas anchas el panel mide lo mismo que el calendario y sus tarjetas se desplazan por dentro. */}
        <section aria-label={`Envíos del ${diaLargo(dia)}`} className="relative sm:min-h-[420px] sm:rounded-2xl sm:border sm:border-borde sm:bg-[#faf7f3]">
          <div className="flex flex-col gap-3 sm:max-h-[680px] sm:py-4.5 sm:pl-4.5 sm:pr-2 lg:absolute lg:inset-0 lg:max-h-none">
            <div className="pr-2.5">
              <h2 className="text-xl font-bold">{diaLargo(dia)}</h2>
              <p className="mt-0.5 text-xs text-apagado">
                {delDia.length ? `${plural(delDia.length, "envío", "envíos")} · ${plural(pendientesDia, "pendiente", "pendientes")}` : "Sin envíos"}
              </p>
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-2.5 sm:overflow-y-auto sm:pb-2.5 sm:pr-2.5">
              {tarjetas.length === 0 ? (
                <p className="rounded-[14px] border border-dashed border-[#d9d0c7] p-6 text-center text-[13px] leading-relaxed text-apagado">
                  {delDia.length
                    ? "Ningún envío de este día tiene ese estado."
                    : "No hay envíos para este día. Podés registrar uno con esta fecha, aunque ya haya pasado o sea más adelante."}
                </p>
              ) : (
                tarjetas.map((e) => <EnvioCard key={e.id} envio={e} onEntregar={setEntregando} onEditar={setEditando} onCancelar={setCancelando} />)
              )}
            </div>
          </div>
        </section>
      </div>

      {registrando && <EnvioFormModal fechaInicial={dia} onGuardado={elegirDia} onCerrar={() => setRegistrando(false)} />}
      {editando && <EnvioFormModal envio={editando} fechaInicial={editando.fechaISO} onGuardado={elegirDia} onCerrar={() => setEditando(null)} />}
      {entregando && <EntregarEnvioModal envio={entregando} onCerrar={() => setEntregando(null)} />}
      {cancelando && <CancelarEnvioModal envio={cancelando} onCerrar={() => setCancelando(null)} />}
    </div>
  );
}
