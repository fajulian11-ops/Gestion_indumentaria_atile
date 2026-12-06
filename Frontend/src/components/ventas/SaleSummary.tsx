import { useState } from "react";
import { Eraser } from "lucide-react";
import Button from "../ui/Button";
import Card from "../ui/Card";
import ConfirmModal from "../ui/ConfirmModal";
import CobroFields, { AvisoServidor } from "./CobroFields";
import SaleLines from "./SaleLines";
import { subtotalDe, type DatosCobro, type LineaVista } from "./cobro";

type Props = {
  lineas: LineaVista[];
  datos: DatosCobro;
  errores: Record<string, string>;
  onCambiarDatos: (cambios: Partial<DatosCobro>) => void;
  onCantidad: (varianteId: number, cantidad: number) => void;
  onQuitar: (varianteId: number) => void;
  onLimpiar: () => void;
  onConfirmar: () => void;
};

// Paso 3: resumen de cobro. Prendas con sus controles, "Limpiar venta", totales, seña, medio de pago, notas y "Confirmar venta".
export default function SaleSummary({ lineas, datos, errores, onCambiarDatos, onCantidad, onQuitar, onLimpiar, onConfirmar }: Props) {
  const [limpiando, setLimpiando] = useState(false);
  const hayAlgo = lineas.length > 0 || datos.nota !== "" || datos.clienta !== "" || datos.descuento !== "" || datos.retiro || datos.modoPago !== "total" || datos.fecha !== "";
  return (
    <Card className="border-[#e8cbd5] bg-[#fbf6f8]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">3. Resumen de cobro</h2>
        <Button variante="secundario" className="min-h-9 px-3" disabled={!hayAlgo} onClick={() => setLimpiando(true)}>
          <Eraser size={15} aria-hidden="true" className="mr-1.5 inline align-[-2px]" />
          Limpiar venta
        </Button>
      </div>

      <SaleLines lineas={lineas} onCantidad={onCantidad} onQuitar={onQuitar} vacio={errores.items ?? "Todavía no agregaste prendas a la venta."} />
      {errores.items && lineas.length > 0 && <p role="alert" className="mb-2 text-xs font-medium text-[#8c2323]">{errores.items}</p>}

      <div className="mt-3 border-t border-borde pt-3">
        <CobroFields datos={datos} subtotal={subtotalDe(lineas)} errores={errores} onCambiar={onCambiarDatos} />
      </div>
      <AvisoServidor />
      <Button className="mt-4.5 w-full" onClick={onConfirmar}>Confirmar venta</Button>

      {limpiando && (
        <ConfirmModal
          titulo="¿Limpiar la venta?"
          filas={[{ etiqueta: "Prendas que se quitan", valor: `${lineas.reduce((s, l) => s + l.cantidad, 0)} u.` }]}
          aviso="Se vacía el carrito y se borran los datos cargados (descuento, seña, clienta y notas). El stock no se toca."
          textoConfirmar="Limpiar venta"
          onConfirmar={onLimpiar}
          onCerrar={() => setLimpiando(false)}
        />
      )}
    </Card>
  );
}
