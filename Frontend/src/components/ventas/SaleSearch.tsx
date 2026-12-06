import { useState } from "react";
import Aviso from "../ui/Aviso";
import Card from "../ui/Card";
import FilaResumen from "../ui/FilaResumen";
import Vacio from "../ui/Vacio";
import { TextField } from "../ui/Field";
import { normalizar, pesos } from "../../utils/format";
import { detalleVenta } from "./PreviousSales";
import type { Venta } from "../../types";

type Props = { ventas: Venta[]; onVer: (v: Venta) => void };

const SIN_BUSQUEDA = 8; // ventas que se muestran antes de escribir
const MAXIMO = 24; // resultados que se muestran al buscar

// Texto sobre el que se busca: número, fecha, prendas, medio de pago, responsable y nota.
const texto = (v: Venta) => normalizar([v.codigo, v.fecha, v.clienta, detalleVenta(v), v.medioPago, v.responsable, v.nota].join(" "));

// Buscar la venta: cada una con sus prendas, la fecha y el total. «Ver detalle» abre todo y las opciones de devolución o cambio.
export default function SaleSearch({ ventas, onVer }: Props) {
  const [busqueda, setBusqueda] = useState("");
  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
  const coinciden = palabras.length ? ventas.filter((v) => palabras.every((p) => texto(v).includes(p))) : ventas;
  const visibles = coinciden.slice(0, palabras.length ? MAXIMO : SIN_BUSQUEDA);

  const resumen = !palabras.length
    ? `Se muestran las últimas ${visibles.length} ventas. Escribí para buscar entre todas.`
    : coinciden.length === 0
      ? "No hay ventas con esa búsqueda."
      : coinciden.length > MAXIMO
        ? `Se muestran ${MAXIMO} de ${coinciden.length} ventas. Escribí más para acotar.`
        : `${coinciden.length} ${coinciden.length === 1 ? "venta encontrada" : "ventas encontradas"}.`;

  return (
    <Card>
      <h2 className="mb-4 text-base font-semibold">Buscar la venta</h2>
      {ventas.length === 0 ? (
        <Vacio>Todavía no hay ventas registradas.</Vacio>
      ) : (
        <>
          <TextField
            etiqueta="Buscar"
            type="search"
            placeholder="Número (V-0112), fecha, prenda o medio de pago"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
          <p role="status" className="mb-3 mt-2 text-xs text-apagado">{resumen}</p>

          <ul aria-label="Ventas encontradas">
            {visibles.map((v) => (
              <FilaResumen
                key={v.id}
                titulo={detalleVenta(v)}
                detalle={`${v.fecha} · ${v.codigo} · por ${v.responsable}`}
                monto={pesos(v.total)}
                montoDetalle={v.saldo > 0 ? `debe ${pesos(v.saldo)}` : undefined}
                textoBoton="Ver detalle"
                textoBotonCorto="Ver"
                etiquetaBoton={`Ver detalle de la venta ${v.codigo}`}
                onClick={() => onVer(v)}
              />
            ))}
          </ul>
          <Aviso tipo="aviso" className="mt-4">El servidor no permite devolver ni cambiar más unidades de las que se vendieron.</Aviso>
        </>
      )}
    </Card>
  );
}
