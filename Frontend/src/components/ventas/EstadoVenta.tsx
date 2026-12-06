import Chip from "../ui/Chip";
import { pesos } from "../../utils/format";
import type { Venta } from "../../types";

// Cómo está una venta: cobrada o con saldo, y si la bolsa espera en el local.
export default function EstadoVenta({ venta }: { venta: Venta }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {venta.saldo > 0 ? <Chip tipo="aviso">Saldo {pesos(venta.saldo)}</Chip> : <Chip tipo="venta">Cobrada</Chip>}
      {venta.retiroPendiente && <Chip tipo="compra">Para retirar</Chip>}
    </span>
  );
}
