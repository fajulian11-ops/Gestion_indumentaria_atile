import { useState } from "react";
import Button from "../ui/Button";
import Card from "../ui/Card";
import Chip from "../ui/Chip";
import FilaResumen from "../ui/FilaResumen";
import Vacio from "../ui/Vacio";
import { TextField } from "../ui/Field";
import { useFiltro } from "../../hooks/useFiltro";
import { normalizar, pesos } from "../../utils/format";
import type { Producto } from "../../types";

const PAGINA = 10;

// Lista de precios: cada prenda con el precio que se cobra hoy y quién lo cambió por última vez.
// Se busca por nombre de la prenda y se muestran de a 10 («Cargar más» trae las siguientes).
// Costo real, precio recomendado y margen, al editar.
export default function PriceTable({ productos, onEditar }: { productos: Producto[]; onEditar: (p: Producto) => void }) {
  const [busqueda, setBusqueda] = useFiltro("costos.busqueda", "");
  const [mostrar, setMostrar] = useState(PAGINA);

  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
  const filtrados = productos.filter((p) => palabras.every((w) => normalizar(p.nombre).includes(w)));
  const visibles = filtrados.slice(0, mostrar);
  const restantes = filtrados.length - visibles.length;

  return (
    <Card>
      <h2 className="mb-3 text-base font-semibold">Precios por prenda</h2>
      {productos.length === 0 ? (
        <Vacio>No hay productos activos.</Vacio>
      ) : (
        <>
          <TextField
            etiqueta="Buscar prenda"
            type="search"
            placeholder="Nombre de la prenda"
            value={busqueda}
            onChange={(e) => {
              setBusqueda(e.target.value);
              setMostrar(PAGINA);
            }}
          />
          <p role="status" className="mb-1 mt-2 text-xs text-apagado">
            {palabras.length
              ? `${filtrados.length} ${filtrados.length === 1 ? "prenda encontrada" : "prendas encontradas"}.`
              : `Se muestran ${visibles.length} de ${productos.length} prendas.`}
          </p>
          {filtrados.length === 0 ? (
            <Vacio>No hay prendas con ese nombre.</Vacio>
          ) : (
            <ul aria-label="Precios por prenda">
              {visibles.map((p) => (
                <FilaResumen
                  key={p.id}
                  titulo={
                    <span className="inline-flex flex-wrap items-center gap-2">
                      {p.nombre}
                      {p.costos?.bajoRecomendado && <Chip tipo="aviso">Bajo lo recomendado</Chip>}
                    </span>
                  }
                  detalle={p.precioCambiadoPor ? `Último cambio: ${p.precioCambiadoPor}${p.precioCambiadoEn ? ` · ${p.precioCambiadoEn}` : ""}` : undefined}
                  monto={p.precio > 0 ? pesos(p.precio) : "Sin precio"}
                  montoDetalle="precio actual"
                  textoBoton="Editar"
                  etiquetaBoton={`Editar el precio de ${p.nombre}`}
                  onClick={() => onEditar(p)}
                />
              ))}
            </ul>
          )}
          {restantes > 0 && (
            <div className="mt-4 text-center">
              <Button variante="secundario" onClick={() => setMostrar((m) => m + PAGINA)}>
                Cargar más ({restantes} {restantes === 1 ? "restante" : "restantes"})
              </Button>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
