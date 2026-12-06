import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import Envios from "./Envios";
import Aviso from "../../components/ui/Aviso";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Chip from "../../components/ui/Chip";
import ConfirmModal from "../../components/ui/ConfirmModal";
import FilaResumen from "../../components/ui/FilaResumen";
import KpiCard from "../../components/ui/KpiCard";
import Vacio from "../../components/ui/Vacio";
import { TextField } from "../../components/ui/Field";
import CobrarSaldoModal from "../../components/ventas/CobrarSaldoModal";
import EditVentaModal from "../../components/ventas/EditVentaModal";
import VentaDetalleModal from "../../components/ventas/VentaDetalleModal";
import { detalleVenta } from "../../components/ventas/PreviousSales";
import { useDatos } from "../../store/DatosContext";
import { useFiltro } from "../../hooks/useFiltro";
import { isoAFecha, normalizar, pesos } from "../../utils/format";
import type { Venta } from "../../types";

const FILTROS = [
  { valor: "Todos", punto: "#8e2f50" },
  { valor: "Pagados", punto: "#2f8a4f" },
  { valor: "Señados", punto: "#d4a514" },
];

// Texto sobre el que se busca: prendas, clienta, fecha (corta y completa), número de venta y nota.
const texto = (v: Venta) => normalizar([v.clienta, v.codigo, v.fecha, isoAFecha(v.fechaISO), detalleVenta(v), v.nota].join(" "));

const VISTAS = [{ valor: "retiros", texto: "Retiros" }, { valor: "envios", texto: "Envíos" }];

// Retiros y envíos en la misma sección: un selector arriba cambia entre las bolsas que esperan en el local y los envíos a domicilio.
// La vista elegida queda en la dirección (?vista=envios), así se puede llegar directo desde otras pantallas.
export default function Retiros() {
  const [parametros, setParametros] = useSearchParams();
  const vista = parametros.get("vista") === "envios" ? "envios" : "retiros";
  return (
    <div className="flex flex-col gap-6">
      <div role="radiogroup" aria-label="Vista" className="grid grid-cols-2 gap-1 rounded-xl bg-marfil p-1 sm:inline-flex sm:self-start">
        {VISTAS.map((v) => (
          <button
            key={v.valor}
            type="button"
            role="radio"
            aria-checked={vista === v.valor}
            onClick={() => setParametros(v.valor === "envios" ? { vista: "envios" } : {}, { replace: true })}
            className={`min-h-10 cursor-pointer rounded-[9px] px-5.5 text-sm font-semibold ${vista === v.valor ? "bg-white text-bordo shadow-sm" : "text-tinta-suave hover:bg-[#f4efea]"}`}
          >
            {v.texto}
          </button>
        ))}
      </div>
      {vista === "envios" ? <Envios /> : <PedidosParaRetirar />}
    </div>
  );
}

// Pedidos para retirar: las bolsas que esperan en el local. Al entregar una, deja de figurar acá.
function PedidosParaRetirar() {
  const { ventas, marcarRetiro } = useDatos();
  const [busqueda, setBusqueda] = useFiltro("retiros.busqueda", "");
  const [estado, setEstado] = useFiltro("retiros.estado", "Todos", FILTROS.map((f) => f.valor));
  const [viendoId, setViendoId] = useState<number | null>(null);
  const [entregando, setEntregando] = useState<Venta | null>(null);
  const [cobrando, setCobrando] = useState<Venta | null>(null);
  const [editando, setEditando] = useState<Venta | null>(null);

  const pendientes = ventas.filter((v) => v.retiroPendiente);
  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
  const lista = pendientes
    .filter((v) => palabras.every((p) => texto(v).includes(p)) && (estado === "Todos" || (estado === "Señados" ? v.saldo > 0 : v.saldo === 0)))
    .sort((a, b) => a.id - b.id);
  const porCobrar = pendientes.reduce((s, v) => s + v.saldo, 0);
  const viendo = ventas.find((v) => v.id === viendoId) ?? null;

  // «Entregada»: si todavía debe, primero se cobra el saldo; recién cuando queda paga se confirma la entrega.
  const entregar = (v: Venta) => {
    setViendoId(null);
    if (v.saldo > 0) setCobrando(v);
    else setEntregando(v);
  };

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-[26px] font-bold tracking-tight">Pedidos para retirar</h1>
        <p className="mt-1 text-xs text-apagado">Las bolsas que esperan en el local, a nombre de cada clienta. Al entregarla deja de figurar acá.</p>
      </header>

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-[repeat(auto-fit,minmax(min(220px,100%),1fr))]">
        <KpiCard etiqueta="Bolsas esperando" valor={String(pendientes.length)} detalle={pendientes.length === 1 ? "pedido para retirar" : "pedidos para retirar"} />
        <KpiCard etiqueta="Saldo por cobrar" valor={pesos(porCobrar)} detalle={`${pendientes.filter((v) => v.saldo > 0).length} con seña pendiente de completar`} />
      </div>

      {/* Buscador como el de Envíos: estado del cobro en botones y un buscador por prenda, clienta o fecha. */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-apagado">Cobro</span>
          <div role="radiogroup" aria-label="Cobro" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-0.5 sm:mx-0 sm:flex-wrap sm:px-0">
            {FILTROS.map((f) => (
              <button
                key={f.valor}
                type="button"
                role="radio"
                aria-checked={estado === f.valor}
                onClick={() => setEstado(f.valor)}
                className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-[10px] border px-4 text-sm font-semibold ${
                  estado === f.valor ? "border-bordo bg-[#f7e9ee] text-bordo" : "border-[#d9d0c7] bg-white text-tinta hover:bg-[#f2ece6]"
                }`}
              >
                <span aria-hidden="true" className="size-[9px] rounded-full" style={{ background: f.punto }} />
                {f.valor}
              </button>
            ))}
          </div>
        </div>
        <TextField etiqueta="Buscar" type="search" placeholder="Prenda, clienta o fecha" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
      </div>

      <Card>
        <h2 className="mb-2 text-base font-semibold">Bolsas</h2>
        {pendientes.length === 0 ? (
          <Vacio>No hay pedidos para retirar. Cuando registres una venta marcada como reserva va a aparecer acá.</Vacio>
        ) : lista.length === 0 ? (
          <Vacio>No hay pedidos con esa búsqueda.</Vacio>
        ) : (
          <ul aria-label="Pedidos para retirar">
            {lista.map((v) => (
              <FilaResumen
                key={v.id}
                titulo={
                  <span className="inline-flex flex-wrap items-center gap-2">
                    {v.clienta}
                    {v.saldo > 0 ? <Chip tipo="aviso">Señado</Chip> : <Chip tipo="venta">Pagado</Chip>}
                  </span>
                }
                detalle={`${detalleVenta(v)} · ${v.fecha}`}
                monto={pesos(v.total)}
                montoDetalle={v.saldo > 0 ? `debe ${pesos(v.saldo)}` : "pagado"}
                textoBoton="Ver detalle"
                textoBotonCorto="Ver"
                etiquetaBoton={`Ver detalle de la bolsa de ${v.clienta}`}
                onClick={() => setViendoId(v.id)}
              />
            ))}
          </ul>
        )}
      </Card>

      {viendo && (
        <VentaDetalleModal
          venta={viendo}
          onCerrar={() => setViendoId(null)}
          extra={viendo.saldo > 0 ? <Aviso tipo="aviso">Debe {pesos(viendo.saldo)}. Al marcarla como entregada, primero se cobra el saldo.</Aviso> : null}
          acciones={
            <>
              <Button variante="secundario" className="sm:mr-auto" onClick={() => setViendoId(null)}>Cerrar</Button>
              <Button variante="secundario" onClick={() => { setEditando(viendo); setViendoId(null); }}>Editar</Button>
              <Button aria-label={`Marcar como entregada la bolsa de ${viendo.clienta}`} onClick={() => entregar(viendo)}>Entregada</Button>
            </>
          }
        />
      )}
      {cobrando && (
        <CobrarSaldoModal
          venta={cobrando}
          onCobrado={(resta) => { if (resta <= 0) setEntregando(cobrando); }}
          onCerrar={() => setCobrando(null)}
        />
      )}
      {entregando && (
        <ConfirmModal
          titulo="¿La clienta retiró su bolsa?"
          filas={[
            { etiqueta: "Clienta", valor: entregando.clienta },
            { etiqueta: "Venta", valor: `${entregando.codigo} · ${entregando.fecha}` },
            { etiqueta: "Total", valor: pesos(entregando.total) },
          ]}
          aviso="Deja de figurar en esta lista. Si fue un error, se puede volver a marcar desde Editar en Ventas."
          textoConfirmar="Marcar como entregada"
          onConfirmar={() => marcarRetiro(entregando.id, { pendiente: false })}
          onCerrar={() => setEntregando(null)}
        />
      )}
      {editando && <EditVentaModal venta={editando} onCerrar={() => setEditando(null)} />}
    </div>
  );
}
