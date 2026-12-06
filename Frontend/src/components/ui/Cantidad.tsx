import { useState } from "react";
import { Minus, Plus } from "lucide-react";

type Props = {
  valor: number;
  max: number;
  onCambiar: (n: number) => void;
  /** Nombre de lo que se cuenta; se usa para los lectores de pantalla ("Cantidad de Remera lisa M Negro"). */
  etiqueta: string;
  min?: number;
  /** Versión chica para las filas de una lista (sin escribir el número a mano). */
  compacto?: boolean;
};

const boton = "grid shrink-0 cursor-pointer place-items-center rounded-[10px] border border-[#d9d0c7] bg-white text-tinta hover:bg-[#f2ece6] disabled:cursor-not-allowed disabled:opacity-40";

// Control de cantidad con − y +. Nunca pasa del máximo (el stock disponible) ni baja del mínimo.
export default function Cantidad({ valor, max, onCambiar, etiqueta, min = 1, compacto = false }: Props) {
  const [texto, setTexto] = useState<string | null>(null);
  const tam = compacto ? "size-9" : "size-11";
  const paso = (d: number) => onCambiar(Math.min(max, Math.max(min, valor + d)));

  return (
    <div role="group" aria-label={`Cantidad de ${etiqueta}`} className="inline-flex items-center gap-1.5">
      <button type="button" className={`${boton} ${tam}`} aria-label={`Restar una unidad de ${etiqueta}`} disabled={valor <= min} onClick={() => paso(-1)}>
        <Minus size={16} aria-hidden="true" />
      </button>
      {compacto ? (
        <span aria-live="polite" className="min-w-7 text-center text-sm font-semibold tabular-nums">{valor}</span>
      ) : (
        <input
          inputMode="numeric"
          aria-label={`Cantidad de ${etiqueta}`}
          className="h-11 w-14 rounded-[10px] border border-[#d9d0c7] bg-white text-center text-sm font-semibold tabular-nums"
          value={texto ?? String(valor)}
          onChange={(e) => {
            const t = e.target.value.replace(/\D/g, "");
            setTexto(t);
            const n = parseInt(t, 10);
            if (n >= min) onCambiar(Math.min(max, n));
          }}
          onBlur={() => setTexto(null)}
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
        />
      )}
      <button type="button" className={`${boton} ${tam}`} aria-label={`Sumar una unidad de ${etiqueta}`} disabled={valor >= max} onClick={() => paso(1)}>
        <Plus size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
