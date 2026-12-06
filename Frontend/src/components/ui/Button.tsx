import type { ButtonHTMLAttributes } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variante?: "primario" | "secundario" };

const estilos = {
  primario: "bg-bordo text-white hover:bg-bordo-oscuro",
  secundario: "border border-[#d9d0c7] bg-white text-tinta hover:bg-[#f2ece6]",
};

export default function Button({ variante = "primario", className = "", ...props }: Props) {
  return (
    <button
      type="button"
      className={`min-h-11 cursor-pointer rounded-[10px] px-4.5 text-sm font-semibold ${estilos[variante]} ${className}`}
      {...props}
    />
  );
}
