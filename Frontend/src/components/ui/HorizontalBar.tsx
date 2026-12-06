type Props = { etiqueta: string; porcentaje: number; valor: string };

export default function HorizontalBar({ etiqueta, porcentaje, valor }: Props) {
  return (
    <div className="grid grid-cols-[minmax(90px,150px)_1fr_auto] items-center gap-3 py-2 text-sm">
      <span>{etiqueta}</span>
      <div className="h-3 rounded-md bg-[#f0eae3]" role="img" aria-label={`${etiqueta}: ${valor}`}>
        <div className="h-full rounded-md bg-bordo" style={{ width: `${porcentaje}%` }} />
      </div>
      <b className="min-w-14 text-right">{valor}</b>
    </div>
  );
}
