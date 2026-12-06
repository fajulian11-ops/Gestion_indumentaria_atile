import { useEffect, useRef, type ReactNode } from "react";

type Props = { titulo: string; onCerrar: () => void; children: ReactNode; ancho?: number };

// Ventana emergente nativa: se muestra al montarse y se cierra con Esc.
export default function Modal({ titulo, onCerrar, children, ancho = 520 }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onCerrar}
      aria-labelledby="modal-titulo"
      style={{ width: `min(${ancho}px, calc(100% - 2rem))` }}
      className="ventana m-auto rounded-[18px] border border-borde bg-white p-7 text-tinta backdrop:bg-tinta/60"
    >
      <h2 id="modal-titulo" className="mb-4 text-xl font-semibold">{titulo}</h2>
      {children}
    </dialog>
  );
}
