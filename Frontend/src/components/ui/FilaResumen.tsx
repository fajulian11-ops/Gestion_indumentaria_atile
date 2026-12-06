import type { ReactNode } from "react";
import Button from "./Button";

type Props = {
  titulo: ReactNode;
  /** Renglón chico debajo del título. */
  detalle?: ReactNode;
  monto: string;
  /** Aclaración chica debajo del monto. */
  montoDetalle?: string;
  textoBoton: string;
  /** Texto más corto para el celular (por ejemplo «Ver»), así el título tiene más lugar. */
  textoBotonCorto?: string;
  /** Texto del botón para lectores de pantalla (incluye a qué renglón se refiere). */
  etiquetaBoton: string;
  onClick: () => void;
};

// Renglón liviano para listas: lo básico a la vista y un botón que abre el resto en una ventana.
// Se ve igual en celular, tablet y escritorio.
export default function FilaResumen({ titulo, detalle, monto, montoDetalle, textoBoton, textoBotonCorto, etiquetaBoton, onClick }: Props) {
  return (
    <li className="flex items-center gap-3 border-t border-linea py-3 first:border-t-0 sm:gap-4">
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold sm:text-[15px]">{titulo}</div>
        {detalle && <div className="mt-0.5 text-xs text-apagado">{detalle}</div>}
      </div>
      <div className="shrink-0 text-right">
        <div className="whitespace-nowrap text-sm font-bold sm:text-[15px]">{monto}</div>
        {montoDetalle && <div className="text-[11px] text-apagado">{montoDetalle}</div>}
      </div>
      <Button variante="secundario" className="min-h-10 shrink-0 px-3" aria-label={etiquetaBoton} onClick={onClick}>
        {textoBotonCorto ? (
          <>
            <span className="sm:hidden">{textoBotonCorto}</span>
            <span className="hidden sm:inline">{textoBoton}</span>
          </>
        ) : (
          textoBoton
        )}
      </Button>
    </li>
  );
}
