import Card from "../ui/Card";
import HorizontalBar from "../ui/HorizontalBar";
import { porcentaje } from "../../utils/format";
import type { DatosReportes } from "../../types";

export default function PaymentMethodsCard({ medios }: { medios: DatosReportes["mediosDePago"] }) {
  const total = medios.reduce((s, m) => s + m.monto, 0);
  return (
    <Card>
      <h2 className="mb-4 text-base font-semibold">Ventas por medio de pago</h2>
      {medios.map((m) => (
        <HorizontalBar key={m.etiqueta} etiqueta={m.etiqueta} porcentaje={porcentaje(m.monto, total)} valor={`${porcentaje(m.monto, total)} %`} />
      ))}
    </Card>
  );
}
