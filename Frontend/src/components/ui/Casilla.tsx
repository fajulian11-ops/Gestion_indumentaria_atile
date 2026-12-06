import type { InputHTMLAttributes, ReactNode } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onChange"> & { onCambiar: (marcada: boolean) => void; children: ReactNode; ayuda?: string };

export default function Casilla({ onCambiar, children, ayuda, className = "", ...props }: Props) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 rounded-[10px] border border-[#d9d0c7] bg-white p-3 text-sm ${className}`}>
      <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[#8e2f50]" onChange={(e) => onCambiar(e.target.checked)} {...props} />
      <span>
        <span className="font-semibold">{children}</span>
        {ayuda && <span className="mt-0.5 block text-xs text-apagado">{ayuda}</span>}
      </span>
    </label>
  );
}
