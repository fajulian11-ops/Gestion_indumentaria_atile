import TablaResponsive from "../ui/TablaResponsive";
import Aviso from "../ui/Aviso";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import Vacio from "../ui/Vacio";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";
import { pesos } from "../../utils/format";

const fila = "flex flex-wrap items-center justify-between gap-3 border-t border-linea py-2.5 text-sm first:border-t-0";

// Todo lo que se muestra acá lo calcula y devuelve el servidor.
export default function LotDetailModal({ codigo, onCerrar }: { codigo: string; onCerrar: () => void }) {
  const { datos: l, error, cargando } = useApi(() => api.loteDetalle(codigo), [codigo]);

  return (
    <Modal titulo={`Lote ${codigo}`} onCerrar={onCerrar} ancho={640}>
      {cargando && !l && <p role="status" className="text-sm text-apagado">Cargando detalle…</p>}
      {error && <Aviso tipo="error">{error}</Aviso>}
      {l && (
        <>
          <p className="-mt-2 mb-3 text-sm font-semibold">{l.producto} · {l.talle} · {l.color}</p>
          <div className={fila}><span>Proveedor</span><b>{l.proveedor}</b></div>
          <div className={fila}><span>Fecha de compra</span><b>{l.fecha}</b></div>
          <div className={fila}><span>Registró la compra</span><b>{l.responsable}</b></div>
          <div className={fila}><span>Cantidad comprada</span><b>{l.cantidad} u.</b></div>
          <div className={fila}><span>Precio mayorista (por u.)</span><b>{pesos(l.mayorista)}</b></div>
          <div className={fila}><span>Gastos (por u.)</span><b>{pesos(l.gastosPorUnidad)}</b></div>
          <div className={fila}><span>Costo real (por u.)</span><b>{pesos(l.costoReal)}</b></div>
          <div className={fila}><span>Inversión total</span><b>{pesos(l.inversion)}</b></div>
          <div className={fila}><span>Recaudado</span><b>{pesos(l.recaudado)}</b></div>
          <div className={fila}><span>Ganancia</span><b className={l.ganancia ? "text-bordo" : ""}>{pesos(l.ganancia)}</b></div>
          <div className={fila}><span>Recuperó la inversión el</span><b>{l.recuperadoEn ?? "Todavía no"}</b></div>
          <div className={fila}><span>Unidades que quedan</span><b>{l.quedan} de {l.cantidad}</b></div>

          <h3 className="mb-2 mt-5 text-sm font-semibold">De dónde salió lo recaudado</h3>
          {l.ventas.length === 0 ? (
            <Vacio>Todavía no se vendió ninguna unidad de este lote.</Vacio>
          ) : (
            <TablaResponsive>
              <table className="w-full min-w-112 border-collapse text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold text-apagado">
                    <th className="pb-2">Fecha</th>
                    <th className="pb-2">Venta</th>
                    <th className="pb-2">Vendió</th>
                    <th className="pb-2 text-right">Cant.</th>
                    <th className="pb-2 text-right">Importe</th>
                  </tr>
                </thead>
                <tbody>
                  {l.ventas.map((v, n) => (
                    <tr key={`${v.codigoVenta}-${n}`} className="border-t border-linea">
                      <td className="py-2.5">{v.fecha}</td>
                      <td>{v.codigoVenta}</td>
                      <td>{v.responsable}</td>
                      <td className="text-right">{v.cantidad}</td>
                      <td className="text-right">{pesos(v.importe)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TablaResponsive>
          )}

          {l.devoluciones.length > 0 && (
            <>
              <h3 className="mb-2 mt-5 text-sm font-semibold">Devoluciones (se restan de lo recaudado)</h3>
              {l.devoluciones.map((d, n) => (
                <div key={n} className={fila}>
                  <span>{d.fecha} · {d.cantidad} {d.cantidad === 1 ? "unidad" : "unidades"} · por {d.responsable}</span>
                  <b>− {pesos(d.importe)}</b>
                </div>
              ))}
            </>
          )}
        </>
      )}
      <div className="pie-ventana mt-5 flex justify-end"><Button onClick={onCerrar}>Cerrar</Button></div>
    </Modal>
  );
}
