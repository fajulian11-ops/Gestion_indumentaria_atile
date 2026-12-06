type Opcion = { valor: string; texto: string };
type Props = { etiqueta: string; opciones: Opcion[]; valor: string; onCambiar: (valor: string) => void; error?: string; className?: string };

// Elegir una opción entre pocas, con botones grandes (turno, forma de pago).
export default function Segmentado({ etiqueta, opciones, valor, onCambiar, error, className = "" }: Props) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-xs font-semibold text-apagado">{etiqueta}</span>
      {/* Con cuatro o más opciones, en el celular van de a dos por renglón (2 × 2) en lugar de quedar una sola abajo. */}
      <div role="radiogroup" aria-label={etiqueta} className={`gap-2 ${opciones.length > 3 ? "grid grid-cols-2 sm:flex sm:flex-wrap" : "flex flex-wrap"}`}>
        {opciones.map((o) => (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={o.valor === valor}
            onClick={() => onCambiar(o.valor)}
            className={`min-h-11 flex-1 cursor-pointer rounded-[10px] border px-3.5 text-sm font-semibold ${
              o.valor === valor ? "border-bordo bg-[#f7e9ee] text-bordo" : "border-[#d9d0c7] bg-white text-tinta hover:bg-[#f2ece6]"
            }`}
          >
            {o.texto}
          </button>
        ))}
      </div>
      {error && <span className="text-xs font-medium text-[#8c2323]">{error}</span>}
    </div>
  );
}
