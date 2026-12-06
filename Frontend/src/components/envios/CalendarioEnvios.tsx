import { ChevronLeft, ChevronRight } from "lucide-react";
import Button from "../ui/Button";
import Card from "../ui/Card";
import { aISO, colorEstado, deISO, ESTADOS_ENVIO, MESES, moverMes, nombreCorto, plural, tituloMes } from "./estados";
import type { Envio } from "../../types";

type Props = {
  /** "aaaa-mm" del mes que se muestra. */
  mes: string;
  /** Día elegido, "aaaa-mm-dd". */
  dia: string;
  hoy: string;
  /** Envíos que pasan el filtro de estado. */
  envios: Envio[];
  onMes: (mes: string) => void;
  onDia: (dia: string) => void;
};

const SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const SEMANA_CORTA = ["L", "M", "M", "J", "V", "S", "D"];
const VISIBLES = 3; // nombres por día; el resto se resume en "+N más"

// Calendario del mes: cada día muestra sus envíos con el color de su estado. Tocar un día muestra sus tarjetas al costado.
export default function CalendarioEnvios({ mes, dia, hoy, envios, onMes, onDia }: Props) {
  const [anio, m] = mes.split("-").map(Number);
  const primero = new Date(anio, m - 1, 1, 12);
  const corrimiento = (primero.getDay() + 6) % 7; // la semana empieza el lunes
  const diasMes = new Date(anio, m, 0).getDate();
  const semanas = Math.ceil((corrimiento + diasMes) / 7);
  const porDia = new Map<string, Envio[]>();
  for (const e of envios) porDia.set(e.fechaISO, [...(porDia.get(e.fechaISO) ?? []), e]);

  const celdas = Array.from({ length: semanas * 7 }, (_, i) => aISO(new Date(anio, m - 1, 1 - corrimiento + i, 12)));

  return (
    <Card className="min-w-0 p-3 sm:p-5">
      {/* En el celular: ‹ mes › Hoy, con el mes al medio. Desde tablet: ‹ › mes Hoy. */}
      <div className="mb-3 flex items-center gap-1.5 sm:mb-4 sm:gap-2.5">
        <Button variante="secundario" className="grid size-11 shrink-0 place-items-center px-0" aria-label="Mes anterior" onClick={() => onMes(moverMes(mes, -1))}>
          <ChevronLeft size={18} aria-hidden="true" />
        </Button>
        <h2 className="min-w-0 flex-1 truncate text-center font-serif text-base font-semibold min-[380px]:text-lg sm:order-2 sm:ml-1.5 sm:text-left sm:text-2xl" aria-live="polite">{tituloMes(mes)}</h2>
        <Button variante="secundario" className="grid size-11 shrink-0 place-items-center px-0" aria-label="Mes siguiente" onClick={() => onMes(moverMes(mes, 1))}>
          <ChevronRight size={18} aria-hidden="true" />
        </Button>
        <Button variante="secundario" className="shrink-0 px-2.5 sm:order-3 sm:px-4.5" onClick={() => { onMes(hoy.slice(0, 7)); onDia(hoy); }}>Hoy</Button>
      </div>

      <div className="grid grid-cols-7 pb-2 text-center text-xs font-semibold text-apagado sm:text-left sm:font-medium" aria-hidden="true">
        {SEMANA.map((d, i) => <span key={d}><span className="sm:hidden">{SEMANA_CORTA[i]}</span><span className="hidden sm:inline">{d}</span></span>)}
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-[10px] border border-borde bg-borde">
        {celdas.map((iso) => {
          const lista = porDia.get(iso) ?? [];
          const f = deISO(iso);
          const fuera = f.getMonth() !== m - 1;
          const elegido = iso === dia;
          const esHoy = iso === hoy;
          return (
            <button
              key={iso}
              type="button"
              aria-pressed={elegido}
              aria-label={`${f.getDate()} de ${MESES[f.getMonth()]}${esHoy ? " (hoy)" : ""}, ${plural(lista.length, "envío", "envíos")}`}
              onClick={() => onDia(iso)}
              className={`flex min-h-[52px] min-w-0 cursor-pointer flex-col items-center gap-1 px-0.5 py-1.5 text-left sm:min-h-24 sm:items-stretch sm:gap-[3px] sm:p-1.5 ${
                elegido ? "bg-[#f7e9ee] shadow-[inset_0_0_0_2px_#8e2f50]" : fuera ? "bg-[#faf7f3] hover:bg-[#f4efea]" : "bg-white hover:bg-[#fbf9f6]"
              }`}
            >
              {esHoy ? (
                <span className="grid size-6 place-items-center rounded-full bg-bordo text-[13px] font-bold text-white">{f.getDate()}</span>
              ) : (
                <span className={`px-0.5 py-[3px] text-[13px] font-medium ${fuera ? "text-[#a59c96]" : "text-tinta"}`}>{f.getDate()}</span>
              )}
              {/* En el celular no entran los nombres: un puntito de color por envío. */}
              {lista.length > 0 && (
                <span className="flex h-2 items-center gap-[3px] sm:hidden" aria-hidden="true">
                  {lista.slice(0, VISIBLES).map((e) => <span key={e.id} className="size-1.5 rounded-full" style={{ background: colorEstado[e.estado].punto }} />)}
                  {lista.length > VISIBLES && <span className="text-[9px] font-bold leading-none text-apagado">+{lista.length - VISIBLES}</span>}
                </span>
              )}
              {lista.slice(0, VISIBLES).map((e) => (
                <span
                  key={e.id}
                  className={`hidden truncate rounded-md px-1.5 py-0.5 text-xs font-semibold sm:block ${e.estado === "Cancelado" ? "line-through" : ""}`}
                  style={{ background: colorEstado[e.estado].fondo, color: colorEstado[e.estado].texto }}
                >
                  {nombreCorto(e.clienta)}
                </span>
              ))}
              {lista.length > VISIBLES && <span className="hidden px-1 text-[11px] font-semibold text-apagado sm:inline">+{lista.length - VISIBLES} más</span>}
            </button>
          );
        })}
      </div>

      <div className="mt-3.5 flex flex-wrap gap-4.5 text-xs text-apagado" aria-hidden="true">
        {ESTADOS_ENVIO.map((e) => (
          <span key={e} className="inline-flex items-center gap-1.5">
            <span className="size-[9px] rounded-full" style={{ background: colorEstado[e].punto }} />
            {e}
          </span>
        ))}
      </div>
    </Card>
  );
}
