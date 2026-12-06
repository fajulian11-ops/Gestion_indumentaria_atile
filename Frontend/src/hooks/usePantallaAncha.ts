import { useEffect, useState } from "react";

/** Escritorio: desde 1024 px (el corte `lg` de Tailwind). Por debajo, celular y tablet. */
const CONSULTA = "(min-width: 1024px)";

/** true en pantallas anchas. Se actualiza si la ventana cambia de tamaño o se gira la tablet. */
export function usePantallaAncha() {
  const [ancha, setAncha] = useState(() => typeof window !== "undefined" && window.matchMedia(CONSULTA).matches);
  useEffect(() => {
    const m = window.matchMedia(CONSULTA);
    const cambiar = () => setAncha(m.matches);
    cambiar();
    m.addEventListener("change", cambiar);
    return () => m.removeEventListener("change", cambiar);
  }, []);
  return ancha;
}
