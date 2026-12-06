import { useState } from "react";
import { Link } from "react-router-dom";
import KpiCard from "../../components/ui/KpiCard";
import EditarPrecioModal from "../../components/costos/EditarPrecioModal";
import PriceTable from "../../components/costos/PriceTable";
import { useDatos } from "../../store/DatosContext";
import type { Producto } from "../../types";

// Costos y precios: cada prenda con el precio que se cobra hoy. El precio se cambia de a una prenda, en una ventana que
// muestra el costo real y el precio recomendado, y deja anotado quién hizo el cambio (la persona logueada).
// El porcentaje de recargo para el precio recomendado se configura en Configuración.
export default function Costos() {
  const { productos, config } = useDatos();
  const [editando, setEditando] = useState<Producto | null>(null);

  const activos = productos.filter((p) => p.activo);
  const conCostos = activos.filter((p) => p.costos);
  const bajoRecomendado = conCostos.filter((p) => p.costos?.bajoRecomendado).length;
  const margenes = conCostos.map((p) => p.costos?.margenPct).filter((m): m is number => m != null);
  const margenPromedio = margenes.length ? Math.round(margenes.reduce((s, m) => s + m, 0) / margenes.length) : 0;
  // Si la lista se actualiza mientras la ventana está abierta, se usa la versión nueva de la prenda.
  const enEdicion = editando ? (productos.find((p) => p.id === editando.id) ?? editando) : null;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-[26px] font-bold tracking-tight">Costos y precios</h1>
        <p className="mt-1 text-xs text-apagado">
          Costo real por lote y precio de venta. El precio recomendado suma un {config.recargo} % al costo (se cambia en{" "}
          <Link to="/configuracion" className="font-medium text-bordo hover:underline">Configuración</Link>).
        </p>
      </header>

      <section aria-label="Indicadores" className="grid grid-cols-2 gap-4 sm:grid-cols-[repeat(auto-fit,minmax(min(210px,100%),1fr))]">
        <KpiCard etiqueta="Prendas bajo el precio recomendado" valor={String(bajoRecomendado)} tono="aviso" />
        <KpiCard etiqueta="Margen promedio sobre el precio" valor={`${margenPromedio} %`} destacado />
      </section>

      <PriceTable productos={activos} onEditar={setEditando} />
      {enEdicion && <EditarPrecioModal producto={enEdicion} onCerrar={() => setEditando(null)} />}
    </div>
  );
}
