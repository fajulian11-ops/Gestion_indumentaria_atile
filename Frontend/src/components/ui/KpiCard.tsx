import Card from "./Card";

type Props = {
  etiqueta: string;
  valor: string;
  detalle?: string;
  destacado?: boolean;
  tono?: "aviso" | "error" | "pendiente";
};

const tonos = { aviso: "text-aviso-fg", error: "text-[#8c2323]", pendiente: "text-[#6f5300]" };

export default function KpiCard({ etiqueta, valor, detalle, destacado, tono }: Props) {
  const color = tono ? tonos[tono] : destacado ? "text-bordo" : "";
  return (
    <Card className="max-sm:p-4">
      <div className="text-xs font-medium text-apagado sm:text-[13px]">{etiqueta}</div>
      <div className={`mt-1.5 text-[22px] font-bold tracking-tight sm:mt-2 sm:text-3xl ${color}`}>{valor}</div>
      {detalle && <div className="mt-1 text-[11px] text-apagado sm:mt-1.5 sm:text-xs">{detalle}</div>}
    </Card>
  );
}
