import { useState } from "react";
import Button from "../ui/Button";
import Card from "../ui/Card";
import Chip from "../ui/Chip";
import FilaResumen from "../ui/FilaResumen";
import ConfirmModal from "../ui/ConfirmModal";
import Vacio from "../ui/Vacio";
import { SelectField, TextField } from "../ui/Field";
import CobrarSaldoModal from "./CobrarSaldoModal";
import EditVentaModal from "./EditVentaModal";
import VentaDetalleModal, { tipoVenta } from "./VentaDetalleModal";
import { useDatos } from "../../store/DatosContext";
import { useFiltro } from "../../hooks/useFiltro";
import { isoAFecha, normalizar, pesos } from "../../utils/format";
import type { Venta } from "../../types";

export const detalleVenta = (v: Venta) => v.items.map((i) => `${i.producto} ${i.talle} ${i.color} x${i.cantidad}`).join(", ");

const PAGINA = 30;
const ESTADOS = ["Todas", "Con saldo pendiente", "Para retirar"];
const TURNOS = ["Todos", "Mañana", "Tarde"];

// Texto sobre el que se busca: número, fecha, clienta, prendas, nota, turno, medio de pago y responsable.
const texto = (v: Venta) => normalizar([v.codigo, v.fecha, isoAFecha(v.fechaISO), v.clienta, detalleVenta(v), v.nota, v.turno, v.medioPago, v.responsable].join(" "));

export default function PreviousSales() {
  const { ventas, eliminarVenta } = useDatos();
  const [busqueda, setBusqueda] = useFiltro("ventas.busqueda", "");
  const [turno, setTurno] = useFiltro("ventas.turno", "Todos", TURNOS);
  const [estado, setEstado] = useFiltro("ventas.estado", "Todas", ESTADOS);
  const [mostrar, setMostrar] = useState(PAGINA);
  const [eliminando, setEliminando] = useState<Venta | null>(null);
  const [editando, setEditando] = useState<Venta | null>(null);
  const [cobrando, setCobrando] = useState<Venta | null>(null);
  const [viendo, setViendo] = useState<Venta | null>(null);
  // Si la venta cambia mientras se mira (por ejemplo, al cobrar el saldo), se muestra la versión nueva.
  const enDetalle = viendo ? (ventas.find((v) => v.id === viendo.id) ?? null) : null;

  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
  const filtradas = ventas.filter(
    (v) =>
      palabras.every((p) => texto(v).includes(p)) &&
      (turno === "Todos" || v.turno === turno) &&
      (estado === "Todas" || (estado === "Con saldo pendiente" ? v.saldo > 0 : v.retiroPendiente)),
  );
  const visibles = filtradas.slice(0, mostrar);
  const filtrando = palabras.length > 0 || turno !== "Todos" || estado !== "Todas";

  return (
    <Card>
      <h2 className="mb-1 text-base font-semibold">Ventas recientes</h2>
      <p className="mb-4 text-xs text-apagado">Buscá por nombre de la clienta, número de venta, fecha, prenda o nota para encontrar la bolsa o el registro de una venta.</p>
      {ventas.length === 0 ? (
        <Vacio>Todavía no hay ventas registradas.</Vacio>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-end gap-3">
            <TextField etiqueta="Buscar" type="search" placeholder="Clienta, V-0112, fecha, prenda o nota" className="min-w-55 flex-1" value={busqueda} onChange={(e) => { setBusqueda(e.target.value); setMostrar(PAGINA); }} />
            <SelectField etiqueta="Turno" opciones={TURNOS} value={turno} onChange={(e) => { setTurno(e.target.value); setMostrar(PAGINA); }} />
            <SelectField etiqueta="Estado" opciones={ESTADOS} value={estado} onChange={(e) => { setEstado(e.target.value); setMostrar(PAGINA); }} />
          </div>
          <p role="status" className="mb-3 text-xs text-apagado">
            {filtrando ? `${filtradas.length} ${filtradas.length === 1 ? "venta encontrada" : "ventas encontradas"}.` : `${ventas.length} ventas registradas.`}
          </p>
          {filtradas.length === 0 ? (
            <Vacio>No hay ventas con esa búsqueda.</Vacio>
          ) : (
            <ul aria-label="Ventas recientes">
              {visibles.map((v) => {
                const tipo = tipoVenta(v);
                return (
                  <FilaResumen
                    key={v.id}
                    titulo={
                      <span className="inline-flex flex-wrap items-center gap-2">
                        <Chip tipo={tipo.chip}>{tipo.texto}</Chip>
                        <span>{v.fecha}</span>
                      </span>
                    }
                    detalle={`${v.codigo} · por ${v.responsable}`}
                    monto={pesos(v.total)}
                    montoDetalle={v.saldo > 0 ? `debe ${pesos(v.saldo)}` : undefined}
                    textoBoton="Ver detalle"
                    textoBotonCorto="Ver"
                    etiquetaBoton={`Ver detalle de la venta ${v.codigo}`}
                    onClick={() => setViendo(v)}
                  />
                );
              })}
            </ul>
          )}
          {filtradas.length > visibles.length && (
            <div className="mt-4 text-center">
              <Button variante="secundario" onClick={() => setMostrar((m) => m + PAGINA)}>Ver más ventas ({filtradas.length - visibles.length} restantes)</Button>
            </div>
          )}
        </>
      )}

      {enDetalle && (
        <VentaDetalleModal
          venta={enDetalle}
          onCobrar={() => { setCobrando(enDetalle); setViendo(null); }}
          onEditar={() => { setEditando(enDetalle); setViendo(null); }}
          onEliminar={() => { setEliminando(enDetalle); setViendo(null); }}
          onCerrar={() => setViendo(null)}
        />
      )}
      {editando && <EditVentaModal venta={editando} onCerrar={() => setEditando(null)} />}
      {cobrando && <CobrarSaldoModal venta={cobrando} onCerrar={() => setCobrando(null)} />}
      {eliminando && (
        <ConfirmModal
          titulo="¿Eliminar la venta?"
          filas={[{ etiqueta: "Venta", valor: eliminando.codigo }, ...(eliminando.clienta ? [{ etiqueta: "Clienta", valor: eliminando.clienta }] : []), { etiqueta: "Total", valor: pesos(eliminando.total) }]}
          aviso="El servidor devuelve las prendas al stock y revierte lo recaudado en sus lotes. Si necesitás corregir algo, usá Editar: no hace falta eliminarla."
          textoConfirmar="Eliminar"
          onConfirmar={() => eliminarVenta(eliminando.id)}
          onCerrar={() => setEliminando(null)}
        />
      )}
    </Card>
  );
}
