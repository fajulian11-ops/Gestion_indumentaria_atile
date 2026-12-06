import Button from "../../components/ui/Button";
import { SelectField, TextField } from "../../components/ui/Field";
import HistoryTable from "../../components/historial/HistoryTable";
import { tiposHistorial } from "../../data/catalogos";
import { useDatos } from "../../store/DatosContext";
import { useFiltro } from "../../hooks/useFiltro";
import { normalizar } from "../../utils/format";

export default function Historial() {
  const { historial, config } = useDatos();
  const opcionesResponsable = ["Todas", ...config.responsables];
  const [busqueda, setBusqueda] = useFiltro("historial.busqueda", "");
  const [tipo, setTipo] = useFiltro("historial.tipo", "Todos", tiposHistorial);
  const [responsable, setResponsable] = useFiltro("historial.responsable", "Todas", opcionesResponsable);

  const registros = historial.filter(
    (r) =>
      normalizar(r.detalle).includes(normalizar(busqueda)) &&
      (tipo === "Todos" || r.tipo === tipo) &&
      (responsable === "Todas" || r.responsable === responsable),
  );

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight">Historial de movimientos</h1>
          <p className="mt-1 text-xs text-apagado">Qué pasó, cuándo y quién lo hizo</p>
        </div>
        <Button variante="secundario">Exportar</Button>
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <TextField etiqueta="Buscar" type="search" placeholder="Producto o detalle" className="min-w-55 flex-1" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        <SelectField etiqueta="Tipo" opciones={tiposHistorial} value={tipo} onChange={(e) => setTipo(e.target.value)} />
        <SelectField etiqueta="Responsable" opciones={opcionesResponsable} value={responsable} onChange={(e) => setResponsable(e.target.value)} />
      </div>

      <HistoryTable key={`${busqueda}|${tipo}|${responsable}`} registros={registros} />
    </div>
  );
}
