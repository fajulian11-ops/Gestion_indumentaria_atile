import Aviso from "../../components/ui/Aviso";
import Button from "../../components/ui/Button";
import KpiCard from "../../components/ui/KpiCard";
import { SelectField, TextField } from "../../components/ui/Field";
import MonthlySalesChart from "../../components/reportes/MonthlySalesChart";
import TopProducts from "../../components/reportes/TopProducts";
import ExpensesCard from "../../components/reportes/ExpensesCard";
import PaymentMethodsCard from "../../components/reportes/PaymentMethodsCard";
import { periodos } from "../../data/catalogos";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";
import { useDatos } from "../../store/DatosContext";
import { useFiltro } from "../../hooks/useFiltro";
import { pesos, unidades } from "../../utils/format";

const columnas = "grid grid-cols-[repeat(auto-fit,minmax(min(340px,100%),1fr))] gap-4";

const PERSONALIZADO = "Personalizado";
const opcionesPeriodo = [...periodos, PERSONALIZADO];

const dos = (n: number) => String(n).padStart(2, "0");
const aISO = (d: Date) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
const dmy = (iso: string) => iso.split("-").reverse().join("/");

export default function Reportes() {
  const [periodo, setPeriodo] = useFiltro("reportes.periodo", periodos[0], opcionesPeriodo);
  // Rango propio: por defecto, desde el 1.º del mes hasta hoy.
  const hoy = aISO(new Date());
  const [desde, setDesde] = useFiltro("reportes.desde", aISO(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [hasta, setHasta] = useFiltro("reportes.hasta", hoy);
  const { errorCarga } = useDatos();

  const personalizado = periodo === PERSONALIZADO;
  const errorDesde = personalizado && !desde ? "Elegí la fecha." : "";
  const errorHasta = personalizado && !hasta ? "Elegí la fecha." : personalizado && desde && hasta && desde > hasta ? "Tiene que ser igual o posterior a «Desde»." : "";
  const rangoValido = !personalizado || (!errorDesde && !errorHasta);

  const { datos, error, cargando } = useApi(
    () => (rangoValido ? api.reportes(periodo, personalizado ? { desde, hasta } : undefined) : Promise.reject(new Error("Rango de fechas incompleto."))),
    [periodo, desde, hasta, rangoValido],
  );

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight">Reportes</h1>
          <p className="mt-1 text-xs text-apagado">
            Análisis del negocio por período o por fechas a elección. La ganancia la calcula el servidor por lote.
            {personalizado && rangoValido && <> Mostrando del {dmy(desde)} al {dmy(hasta)}.</>}
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-2.5">
          <SelectField etiqueta="Período" opciones={opcionesPeriodo} value={periodo} onChange={(e) => setPeriodo(e.target.value)} />
          {personalizado && (
            <>
              <TextField etiqueta="Desde" type="date" max={hoy} value={desde} onChange={(e) => setDesde(e.target.value)} error={errorDesde} />
              <TextField etiqueta="Hasta" type="date" max={hoy} min={desde || undefined} value={hasta} onChange={(e) => setHasta(e.target.value)} error={errorHasta} />
            </>
          )}
          <Button variante="secundario" className="mt-[22px]">Exportar</Button>
        </div>
      </header>

      {/* Si el servidor no responde, el aviso general ya está arriba: no se repite. */}
      {error && !errorCarga && rangoValido && <Aviso tipo="error">{error}</Aviso>}
      {cargando && !datos && rangoValido && <p role="status" className="text-sm text-apagado">Cargando reportes…</p>}

      {datos && rangoValido && (
        <>
          <section aria-label="Indicadores" className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(min(190px,100%),1fr))] gap-4">
            {datos.indicadores.map((i) => (
              <KpiCard key={i.etiqueta} etiqueta={i.etiqueta} valor={i.formato === "pesos" ? pesos(i.valor) : unidades(i.valor)} detalle={i.detalle} destacado={i.destacado} />
            ))}
          </section>
          <section className={columnas}>
            <MonthlySalesChart meses={datos.ventasPorMes} />
            <TopProducts productos={datos.masVendidos} />
          </section>
          <section className={columnas}>
            <ExpensesCard gastos={datos.gastos} />
            <PaymentMethodsCard medios={datos.mediosDePago} />
          </section>
        </>
      )}
    </div>
  );
}
