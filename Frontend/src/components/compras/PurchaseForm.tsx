import TablaResponsive from "../ui/TablaResponsive";
import { useState } from "react";
import Button from "../ui/Button";
import Card from "../ui/Card";
import Chip from "../ui/Chip";
import Vacio from "../ui/Vacio";
import { SelectField, TextField } from "../ui/Field";
import { useDatos } from "../../store/DatosContext";
import { aEntero, limpiarNombre, mismoNombre, nombresParecidos, pesos } from "../../utils/format";
import type { LineaCompra } from "../../types";

export type Borrador = { proveedorId: number | null; fecha: string; envio: string; otros: string; items: LineaCompra[] };
/** La prenda que se está escribiendo en «Agregar prenda» (todavía no está en la lista de la compra). */
export type Linea = { producto: string; categoriaElegida: string; talleElegido: string; colorElegido: string; cantidad: string; precio: string };
export const lineaVacia = (): Linea => ({ producto: "", categoriaElegida: "", talleElegido: "", colorElegido: "", cantidad: "", precio: "" });

type Props = {
  borrador: Borrador;
  errores: Record<string, string>;
  onCambiar: (b: Borrador) => void;
  linea: Linea;
  onLinea: (l: Linea) => void;
  /** Dentro de una ventana: sin recuadro de tarjeta ni título (lo pone la ventana). */
  sinTarjeta?: boolean;
};

export default function PurchaseForm({ borrador, errores, onCambiar, linea, onLinea, sinTarjeta }: Props) {
  const { proveedores, productos, categorias, talles, colores } = useDatos();
  const nombresCategoria = categorias.map((c) => c.nombre);
  const nombresTalle = talles.map((t) => t.nombre);
  const nombresColor = colores.map((c) => c.nombre);

  const { producto, categoriaElegida, talleElegido, colorElegido, cantidad, precio } = linea;
  const cambiarLinea = (cambios: Partial<Linea>) => onLinea({ ...linea, ...cambios });
  const [errorLinea, setErrorLinea] = useState<Record<string, string>>({});

  // Si lo elegido se renombró o eliminó en Configuración, se vuelve a la primera opción de la lista.
  const categoria = nombresCategoria.includes(categoriaElegida) ? categoriaElegida : (nombresCategoria[0] ?? "");
  const talle = nombresTalle.includes(talleElegido) ? talleElegido : (nombresTalle[Math.min(2, nombresTalle.length - 1)] ?? "");
  const color = nombresColor.includes(colorElegido) ? colorElegido : (nombresColor[0] ?? "");

  // Solo orienta a la usuaria (marca "Nuevo"); quien decide si el producto existe es el servidor.
  // Mayúsculas, tildes y espacios no cuentan: «remeraBasiCa» y «Remera básica» son la misma prenda.
  const existe = (nombre: string) => productos.find((p) => mismoNombre(p.nombre, nombre));
  const existente = existe(producto);
  const esNuevo = producto.trim() !== "" && !existente;
  // Si el nombre es nuevo pero se parece a una prenda que ya existe, se sugiere para no duplicarla.
  const parecidos = esNuevo ? nombresParecidos(producto, productos.map((p) => p.nombre)) : [];

  const agregar = () => {
    const e: Record<string, string> = {};
    const c = aEntero(cantidad);
    const p = aEntero(precio);
    if (!producto.trim()) e.producto = "Escribí el nombre de la prenda.";
    if (!(c > 0)) e.cantidad = "Escribí una cantidad.";
    if (!(p > 0)) e.precio = "Escribí el precio.";
    if (!talle || !color) e.producto = "Cargá talles y colores en Configuración.";
    if (!existente && !categoria) e.producto = "Cargá una categoría en Configuración.";
    setErrorLinea(e);
    if (Object.keys(e).length) return;
    const linea: LineaCompra = { producto: existente?.nombre ?? limpiarNombre(producto), talle, color, cantidad: c, precio: p };
    if (!existente) linea.categoria = categoria;
    onCambiar({ ...borrador, items: [...borrador.items, linea] });
    cambiarLinea({ cantidad: "" });
  };

  return (
    <Card className={sinTarjeta ? "border-0! p-0!" : ""}>
      {!sinTarjeta && <h2 className="mb-4 text-base font-semibold">Nueva compra</h2>}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(170px,100%),1fr))] gap-3.5">
        <SelectField
          etiqueta="Proveedor"
          opciones={proveedores.map((p) => p.nombre)}
          value={proveedores.find((p) => p.id === borrador.proveedorId)?.nombre ?? ""}
          onChange={(e) => onCambiar({ ...borrador, proveedorId: proveedores.find((p) => p.nombre === e.target.value)?.id ?? null })}
          error={errores.proveedor}
        />
        <TextField etiqueta="Fecha" value={borrador.fecha} onChange={(e) => onCambiar({ ...borrador, fecha: e.target.value })} error={errores.fecha} />
        <TextField etiqueta="Costo de envío" inputMode="numeric" placeholder="$ 0" value={borrador.envio} onChange={(e) => onCambiar({ ...borrador, envio: e.target.value })} />
        <TextField etiqueta="Otros gastos" inputMode="numeric" placeholder="$ 0" value={borrador.otros} onChange={(e) => onCambiar({ ...borrador, otros: e.target.value })} />
      </div>

      <h3 className="mb-1 mt-6 text-sm font-semibold">Agregar prenda</h3>
      <p className="mb-3 text-xs text-apagado">Escribí el nombre (no importan mayúsculas, tildes ni espacios). Si no existe, se crea en Productos al confirmar la compra.</p>
      <div className="flex flex-wrap items-end gap-2.5">
        <TextField etiqueta="Prenda" list="productos-existentes" placeholder="Ej: Remera lisa" className="min-w-44 flex-1" value={producto} onChange={(e) => cambiarLinea({ producto: e.target.value })} error={errorLinea.producto} />
        <datalist id="productos-existentes">
          {productos.map((p) => <option key={p.id} value={p.nombre} />)}
        </datalist>
        {esNuevo && <SelectField etiqueta="Categoría" opciones={nombresCategoria} value={categoria} onChange={(e) => cambiarLinea({ categoriaElegida: e.target.value })} />}
        <SelectField etiqueta="Talle" opciones={nombresTalle} value={talle} onChange={(e) => cambiarLinea({ talleElegido: e.target.value })} />
        <SelectField etiqueta="Color" opciones={nombresColor} value={color} onChange={(e) => cambiarLinea({ colorElegido: e.target.value })} />
        <TextField etiqueta="Cant." inputMode="numeric" className="w-20" value={cantidad} onChange={(e) => cambiarLinea({ cantidad: e.target.value })} error={errorLinea.cantidad} />
        <TextField etiqueta="Precio mayorista" inputMode="numeric" className="w-36" value={precio} onChange={(e) => cambiarLinea({ precio: e.target.value })} error={errorLinea.precio} />
        <Button variante="secundario" onClick={agregar}>Agregar</Button>
      </div>
      {parecidos.length > 0 && (
        <div role="status" className="mt-3 rounded-[10px] bg-aviso-bg px-3.5 py-3 text-[13px] leading-snug text-[#6b3a08]">
          <p className="mb-2">
            <b>«{limpiarNombre(producto)}»</b> no existe todavía. ¿Es alguna de estas prendas que ya tenés?
          </p>
          <div className="flex flex-wrap gap-2">
            {parecidos.map((n) => (
              <Button key={n} variante="secundario" onClick={() => cambiarLinea({ producto: n })}>
                Usar «{n}»
              </Button>
            ))}
          </div>
          <p className="mt-2 text-xs">Si es otra prenda, seguí cargándola: se crea como nueva.</p>
        </div>
      )}

      {borrador.items.length === 0 ? (
        <Vacio>{errores.items ?? "Todavía no agregaste prendas."}</Vacio>
      ) : (
        <TablaResponsive className="mt-5">
          <table className="w-full min-w-120 border-collapse text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-apagado">
                <th className="pb-2.5">Prenda</th>
                <th className="pb-2.5">Talle · Color</th>
                <th className="pb-2.5 text-right">Cant.</th>
                <th className="pb-2.5 text-right">Precio mayorista</th>
                <th className="pb-2.5 text-right">Subtotal</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {borrador.items.map((i, n) => (
                <tr key={`${i.producto}-${i.talle}-${i.color}-${n}`} className="border-t border-linea">
                  <td className="py-2.5 font-semibold">
                    {i.producto} {!existe(i.producto) && <Chip tipo="aviso">Nuevo</Chip>}
                  </td>
                  <td>{i.talle} · {i.color}</td>
                  <td className="text-right">{i.cantidad}</td>
                  <td className="text-right">{pesos(i.precio)}</td>
                  <td className="text-right">{pesos(i.cantidad * i.precio)}</td>
                  <td className="text-right">
                    <Button variante="secundario" aria-label={`Quitar ${i.producto} ${i.talle} ${i.color}`} onClick={() => onCambiar({ ...borrador, items: borrador.items.filter((_, k) => k !== n) })}>
                      Quitar
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TablaResponsive>
      )}
    </Card>
  );
}
