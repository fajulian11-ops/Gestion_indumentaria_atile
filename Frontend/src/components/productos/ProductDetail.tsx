import TablaResponsive from "../ui/TablaResponsive";
import { useRef, useState } from "react";
import Button from "../ui/Button";
import Card from "../ui/Card";
import Chip from "../ui/Chip";
import ColorDot from "../ui/ColorDot";
import Foto from "../ui/Foto";
import Vacio from "../ui/Vacio";
import { mensajeError, pesos } from "../../utils/format";
import { chipStock } from "../../utils/stock";
import type { Producto, Variante } from "../../types";

type Props = {
  producto: Producto;
  onEditar: () => void;
  onAjustar: (v: Variante) => void;
  onEditarVariante: (v: Variante) => void;
  onCambiarEstado: () => void;
  /** Sube (o reemplaza) la foto de la prenda; el archivo se achica antes de enviarse. */
  onSubirFoto: (archivo: File) => Promise<void>;
  onQuitarFoto: () => void;
  /** Dentro de una ventana (celular y tablet) va sin el recuadro de tarjeta. */
  sinTarjeta?: boolean;
};

export default function ProductDetail({ producto, onEditar, onAjustar, onEditarVariante, onCambiarEstado, onSubirFoto, onQuitarFoto, sinTarjeta }: Props) {
  const selector = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [errorFoto, setErrorFoto] = useState("");

  const elegirArchivo = async (archivo: File | undefined) => {
    if (!archivo) return;
    setErrorFoto("");
    setSubiendo(true);
    try {
      await onSubirFoto(archivo);
    } catch (e) {
      setErrorFoto(mensajeError(e));
    } finally {
      setSubiendo(false);
      if (selector.current) selector.current.value = ""; // permite volver a elegir el mismo archivo
    }
  };

  return (
    <Card aria-label={`Detalle de ${producto.nombre}`} className={sinTarjeta ? "border-0! p-0!" : ""}>
      <div className="flex flex-wrap gap-4">
        <div className="flex w-37.5 shrink-0 flex-col gap-2">
          <Foto src={producto.foto} alt={`Foto de ${producto.nombre}`} className="h-42.5 w-37.5" />
          <input
            ref={selector}
            type="file"
            accept="image/*"
            aria-label={`Elegir foto de ${producto.nombre}`}
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => void elegirArchivo(e.target.files?.[0])}
          />
          <Button variante="secundario" disabled={subiendo} onClick={() => selector.current?.click()}>
            {subiendo ? "Subiendo…" : producto.foto ? "Cambiar foto" : "Subir foto"}
          </Button>
          {producto.foto && !subiendo && (
            <button type="button" onClick={onQuitarFoto} className="cursor-pointer text-xs text-apagado underline hover:text-bordo">
              Quitar foto
            </button>
          )}
          {errorFoto && <p role="alert" className="text-xs font-medium text-[#8c2323]">{errorFoto}</p>}
        </div>
        <div className="min-w-50 flex-1">
          <div className="text-xs text-apagado">
            Código {producto.codigo} · {producto.categoria}
          </div>
          <h2 className="mb-2 mt-1.5 flex flex-wrap items-center gap-2 text-xl font-semibold">
            {producto.nombre}
            {!producto.activo && <Chip tipo="ajuste">Inactivo</Chip>}
          </h2>
          <p className="text-sm leading-normal text-apagado">{producto.descripcion || "Sin descripción."}</p>
          {producto.precio > 0 ? (
            <>
              <div className="mt-3 text-[22px] font-bold text-bordo">{pesos(producto.precio)}</div>
              <div className="text-xs text-apagado">Precio de venta final (se edita en Costos y precios)</div>
            </>
          ) : (
            <div className="mt-3 text-sm text-apagado">Sin precio de venta: se define en Costos y precios.</div>
          )}
        </div>
      </div>

      <h3 className="mb-4 mt-6 text-base font-semibold">Talles, colores y stock</h3>
      {producto.variantes.length === 0 ? (
        <Vacio>Este producto no tiene talles ni colores. Se cargan al registrar una compra.</Vacio>
      ) : (
        <TablaResponsive>
          <table className="w-full min-w-130 border-collapse text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-apagado">
                <th className="pb-2.5">Talle</th>
                <th className="pb-2.5">Color</th>
                <th className="pb-2.5 text-right">Stock</th>
                <th className="pb-2.5 pl-4">Estado</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {producto.variantes.map((v) => {
                const estado = chipStock[v.estado];
                return (
                  <tr key={v.id} className="border-t border-linea">
                    <td className="py-2.5">{v.talle}</td>
                    <td><ColorDot hex={v.hex} />{v.color}</td>
                    <td className="text-right">{v.stock} u.</td>
                    <td className="pl-4"><Chip tipo={estado.tipo}>{estado.texto}</Chip></td>
                    <td className="whitespace-nowrap text-right">
                      <Button variante="secundario" aria-label={`Ajustar stock de ${v.talle} ${v.color}`} onClick={() => onAjustar(v)}>Ajustar</Button>{" "}
                      <Button variante="secundario" aria-label={`Editar ${v.talle} ${v.color}`} onClick={() => onEditarVariante(v)}>Editar</Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TablaResponsive>
      )}

      <div className="mt-5 flex flex-wrap gap-2.5">
        <Button onClick={onEditar}>Editar</Button>
        <Button variante="secundario" onClick={onCambiarEstado}>{producto.activo ? "Desactivar" : "Activar"}</Button>
      </div>
    </Card>
  );
}
