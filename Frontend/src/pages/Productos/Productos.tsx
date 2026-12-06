import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import Vacio from "../../components/ui/Vacio";
import { SelectField, TextField } from "../../components/ui/Field";
import ProductCard from "../../components/productos/ProductCard";
import ProductDetail from "../../components/productos/ProductDetail";
import ProductFormModal from "../../components/productos/ProductFormModal";
import VariantFormModal from "../../components/productos/VariantFormModal";
import AjusteModal from "../../components/productos/AjusteModal";
import ConfirmModal from "../../components/ui/ConfirmModal";
import { useDatos } from "../../store/DatosContext";
import { useFiltro } from "../../hooks/useFiltro";
import { usePantallaAncha } from "../../hooks/usePantallaAncha";
import { normalizar } from "../../utils/format";
import { CRITERIOS_ORDEN, ordenarProductos, type CriterioOrden } from "../../utils/orden";
import type { Variante } from "../../types";

type Ventana =
  | { tipo: "editar" }
  | { tipo: "variante"; variante: Variante }
  | { tipo: "ajuste"; variante: Variante }
  | { tipo: "quitarFoto" }
  | null;

export default function Productos() {
  const navigate = useNavigate();
  const { productos, categorias, cambiarEstadoProducto, subirFoto, quitarFoto } = useDatos();
  const opcionesCategoria = ["Todas", ...categorias.map((c) => c.nombre)];
  const [busqueda, setBusqueda] = useFiltro("productos.busqueda", "");
  const [categoria, setCategoria] = useFiltro("productos.categoria", "Todas", opcionesCategoria);
  const [estado, setEstado] = useFiltro("productos.estado", "Activos", ["Activos", "Inactivos"]);
  const [stock, setStock] = useFiltro("productos.stock", "Todos", ["Todos", "Stock bajo", "Sin stock"]);
  const [orden, setOrden] = useFiltro<CriterioOrden>("productos.orden", CRITERIOS_ORDEN[0], CRITERIOS_ORDEN);
  const ancha = usePantallaAncha();
  const [seleccionadoId, setSeleccionadoId] = useState<number | null>(null);
  const [ventana, setVentana] = useState<Ventana>(null);
  const cerrar = () => setVentana(null);

  // Orden: lo que se vendió más cerca de hoy (o lo más pedido) primero, o alfabético. Ya no se ordena por fecha de creación.
  const visibles = ordenarProductos(
    productos.filter(
      (p) =>
        p.activo === (estado === "Activos") &&
        (categoria === "Todas" || p.categoria === categoria) &&
        normalizar(`${p.nombre} ${p.codigo}`).includes(normalizar(busqueda)) &&
        (stock === "Todos" || p.variantes.some((v) => v.estado === (stock === "Stock bajo" ? "bajo" : "sin"))),
    ),
    orden,
  );
  // No hay prenda elegida de entrada: el detalle aparece recién al tocar una.
  const seleccionado = visibles.find((p) => p.id === seleccionadoId);
  const cerrarDetalle = () => setSeleccionadoId(null);

  const detalle = (p: NonNullable<typeof seleccionado>, enVentana: boolean) => (
    <ProductDetail
      producto={p}
      sinTarjeta={enVentana}
      onAjustar={(variante) => setVentana({ tipo: "ajuste", variante })}
      onEditar={() => setVentana({ tipo: "editar" })}
      onEditarVariante={(variante) => setVentana({ tipo: "variante", variante })}
      onSubirFoto={(archivo) => subirFoto(p.id, archivo)}
      onQuitarFoto={() => setVentana({ tipo: "quitarFoto" })}
      onCambiarEstado={() => void cambiarEstadoProducto(p.id, !p.activo).catch(() => undefined)}
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight">Productos</h1>
          <p className="mt-1 text-xs text-apagado">Catálogo de prendas. Se cargan al registrar una compra.</p>
        </div>
        <Button onClick={() => navigate("/compras?nueva=1")}>Registrar compra</Button>
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <TextField etiqueta="Buscar" type="search" placeholder="Nombre o código" className="min-w-55 flex-1" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        <SelectField etiqueta="Categoría" opciones={opcionesCategoria} value={categoria} onChange={(e) => setCategoria(e.target.value)} />
        <SelectField etiqueta="Estado" opciones={["Activos", "Inactivos"]} value={estado} onChange={(e) => setEstado(e.target.value)} />
        <SelectField etiqueta="Stock" opciones={["Todos", "Stock bajo", "Sin stock"]} value={stock} onChange={(e) => setStock(e.target.value)} />
        <SelectField etiqueta="Ordenar por" opciones={[...CRITERIOS_ORDEN]} value={orden} onChange={(e) => setOrden(e.target.value as CriterioOrden)} />
      </div>

      {visibles.length === 0 ? (
        <Vacio>{productos.length === 0 ? "Todavía no hay productos. Se crean al registrar una compra en Compras y proveedores." : "No hay productos con esos filtros."}</Vacio>
      ) : (
        // Escritorio: la lista ocupa todo el ancho y, al elegir una prenda, su detalle aparece al costado (fijo al desplazarse).
        // Celular y tablet: el detalle se abre en una ventana.
        <div className={`grid grid-cols-1 items-start gap-5 ${ancha && seleccionado ? "lg:grid-cols-[minmax(0,1fr)_minmax(440px,570px)]" : ""}`}>
          <section aria-label="Lista de productos" className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(min(180px,100%),1fr))] sm:gap-3.5">
            {visibles.map((p) => (
              <ProductCard key={p.id} producto={p} seleccionado={p.id === seleccionado?.id} onSeleccionar={() => setSeleccionadoId(p.id === seleccionadoId ? null : p.id)} />
            ))}
          </section>
          {ancha && seleccionado && (
            <div className="sticky top-6 flex max-h-[calc(100vh-3rem)] flex-col gap-2 overflow-y-auto rounded-2xl">
              <div className="flex justify-end">
                <Button variante="secundario" className="min-h-9 px-3" aria-label="Cerrar el detalle" onClick={cerrarDetalle}>Cerrar ✕</Button>
              </div>
              {detalle(seleccionado, false)}
            </div>
          )}
        </div>
      )}

      {!ancha && seleccionado && (
        <Modal titulo="Detalle de la prenda" ancho={620} onCerrar={cerrarDetalle}>
          {detalle(seleccionado, true)}
          <div className="pie-ventana mt-5 flex justify-end">
            <Button variante="secundario" onClick={cerrarDetalle}>Cerrar</Button>
          </div>
        </Modal>
      )}

      {ventana?.tipo === "editar" && seleccionado && <ProductFormModal producto={seleccionado} onCerrar={cerrar} />}
      {ventana?.tipo === "variante" && seleccionado && <VariantFormModal producto={seleccionado} variante={ventana.variante} onCerrar={cerrar} />}
      {ventana?.tipo === "ajuste" && seleccionado && <AjusteModal producto={seleccionado} variante={ventana.variante} onCerrar={cerrar} />}
      {ventana?.tipo === "quitarFoto" && seleccionado && (
        <ConfirmModal
          titulo={`Quitar la foto de ${seleccionado.nombre}`}
          aviso="La prenda vuelve a mostrar el cuadro «Foto» hasta que subas otra."
          textoConfirmar="Quitar foto"
          onConfirmar={() => quitarFoto(seleccionado.id)}
          onCerrar={cerrar}
        />
      )}
    </div>
  );
}
