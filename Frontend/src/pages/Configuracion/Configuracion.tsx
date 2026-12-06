import { useState, type ChangeEvent } from "react";
import Aviso from "../../components/ui/Aviso";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import { TextField } from "../../components/ui/Field";
import CatalogCard from "../../components/configuracion/CatalogCard";
import { useDatos } from "../../store/DatosContext";
import { useSesion, useUsuario } from "../../store/Sesion";
import { aEntero, mensajeError } from "../../utils/format";

type Seccion = "nombre" | "minimo" | "recargo";

// Configuración: el nombre de la persona logueada, el aviso de stock bajo, el recargo para el precio recomendado
// y las listas (categorías, colores y talles). Se abre desde la foto de la persona, en el menú.
export default function Configuracion() {
  const d = useDatos();
  const yo = useUsuario();
  const { cambiarNombre } = useSesion();
  const [nombre, setNombre] = useState(yo.nombre);
  const [minimo, setMinimo] = useState(String(d.config.stockMinimo));
  const [recargo, setRecargo] = useState(String(d.config.recargo));
  const [errores, setErrores] = useState<Partial<Record<Seccion, string>>>({});
  const [resultado, setResultado] = useState<{ ok: boolean; texto: string } | null>(null);
  const [guardando, setGuardando] = useState<Seccion | null>(null);

  const guardar = async (seccion: Seccion) => {
    const e: Partial<Record<Seccion, string>> = {};
    const nuevoNombre = nombre.trim().replace(/\s+/g, " ");
    const n = aEntero(seccion === "minimo" ? minimo : recargo);
    if (seccion === "nombre" && !nuevoNombre) e.nombre = "Escribí tu nombre.";
    if (seccion === "minimo" && Number.isNaN(n)) e.minimo = "Escribí un número (puede ser 0).";
    if (seccion === "recargo" && Number.isNaN(n)) e.recargo = "Escribí un porcentaje.";
    setErrores(e);
    if (Object.keys(e).length) return setResultado(null);
    setGuardando(seccion);
    try {
      if (seccion === "nombre") {
        await cambiarNombre(nuevoNombre);
        setNombre(nuevoNombre);
        await d.recargar(); // el historial y las ventas ya muestran el nombre nuevo
        setResultado({ ok: true, texto: `Listo: ahora figurás como ${nuevoNombre}.` });
      } else {
        await d.guardarConfiguracion(seccion === "minimo" ? { stockMinimo: n } : { recargo: n });
        setResultado({ ok: true, texto: "Guardado" });
      }
    } catch (err) {
      setResultado({ ok: false, texto: mensajeError(err) });
    } finally {
      setGuardando(null);
    }
  };

  const cambio = (f: (v: string) => void) => (e: ChangeEvent<HTMLInputElement>) => {
    f(e.target.value);
    setResultado(null);
  };

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-[26px] font-bold tracking-tight">Configuración</h1>
        <p className="mt-1 text-xs text-apagado">Tu nombre, valores generales y listas que usa el sistema</p>
      </header>

      {resultado && <Aviso tipo={resultado.ok ? "ok" : "error"}>{resultado.texto}</Aviso>}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] items-start gap-5">
        <Card>
          <h2 className="mb-1 text-base font-semibold">Tu nombre</h2>
          <p className="mb-4 text-xs text-apagado">Es el nombre con que figura todo lo que registrás (también lo que ya registraste).</p>
          <TextField etiqueta="Nombre" maxLength={80} autoComplete="name" value={nombre} onChange={cambio(setNombre)} error={errores.nombre} />
          <Button className="mt-4" disabled={guardando === "nombre" || nombre.trim() === yo.nombre} onClick={() => void guardar("nombre")}>
            {guardando === "nombre" ? "Guardando…" : "Cambiar nombre"}
          </Button>
        </Card>
        <Card>
          <h2 className="mb-4 text-base font-semibold">Alertas de stock</h2>
          <TextField etiqueta="Stock mínimo para avisar (unidades por talle y color)" inputMode="numeric" value={minimo} onChange={cambio(setMinimo)} error={errores.minimo} />
          <Button className="mt-4" disabled={guardando === "minimo"} onClick={() => void guardar("minimo")}>Guardar</Button>
        </Card>
        <Card>
          <h2 className="mb-1 text-base font-semibold">Precio recomendado</h2>
          <p className="mb-4 text-xs text-apagado">Con este recargo sobre el costo real se calcula el precio recomendado de cada prenda en Costos y precios.</p>
          <TextField etiqueta="Porcentaje estimado a cobrar sobre el costo (%)" inputMode="numeric" value={recargo} onChange={cambio(setRecargo)} error={errores.recargo} />
          <Button className="mt-4" disabled={guardando === "recargo"} onClick={() => void guardar("recargo")}>Guardar</Button>
        </Card>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(340px,100%),1fr))] items-start gap-5">
        <CatalogCard
          titulo="Categorías" descripcion="Se eligen al comprar una prenda nueva." unidadUso="productos" etiquetaNuevo="Nueva categoría"
          items={d.categorias}
          onAgregar={(n) => d.crearItem("categorias", { nombre: n })}
          onEditar={(id, n) => d.editarItem("categorias", id, { nombre: n })}
          onEliminar={(id) => d.eliminarItem("categorias", id)}
        />
        <CatalogCard
          titulo="Colores" descripcion="Cada color tiene su tono, que se ve en Productos." unidadUso="variantes" etiquetaNuevo="Nuevo color" conTono
          items={d.colores}
          onAgregar={(n, hex) => d.crearItem("colores", { nombre: n, hex })}
          onEditar={(id, n, hex) => d.editarItem("colores", id, { nombre: n, hex })}
          onEliminar={(id) => d.eliminarItem("colores", id)}
        />
        <CatalogCard
          titulo="Talles" descripcion="Aparecen en el orden en que están cargados." unidadUso="variantes" etiquetaNuevo="Nuevo talle"
          items={d.talles}
          onAgregar={(n) => d.crearItem("talles", { nombre: n })}
          onEditar={(id, n) => d.editarItem("talles", id, { nombre: n })}
          onEliminar={(id) => d.eliminarItem("talles", id)}
        />
      </div>
    </div>
  );
}
