import type { ReactNode } from "react";

const estilos = {
  ok: "bg-[#e2f0e6] text-[#1b4d2c]",
  aviso: "bg-aviso-bg text-[#6b3a08]",
  error: "bg-[#f6dddd] text-[#7a1d1d]",
};

type Props = { tipo?: keyof typeof estilos; className?: string; children: ReactNode };

export default function Aviso({ tipo = "ok", className = "", children }: Props) {
  return (
    <p role={tipo === "error" ? "alert" : undefined} className={`rounded-[10px] px-3.5 py-3 text-[13px] leading-snug ${estilos[tipo]} ${className}`}>
      {children}
    </p>
  );
}
