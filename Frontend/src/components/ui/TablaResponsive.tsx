import { useEffect, useRef, useState, type ReactNode } from "react";

/** Por debajo de este ancho, una tabla que no entra se apila; por encima, se desplaza de costado. */
const ANCHO_APILAR = 720;

/**
 * Envoltorio de las tablas.
 * - Si la tabla entra en su espacio, se ve como tabla.
 * - Si no entra y el espacio es angosto (celular, o una tarjeta angosta en tablet), cada fila pasa a ser un bloque
 *   con "etiqueta  valor" (ver `.tabla-apilada.apilada` en index.css).
 * - Si no entra pero hay lugar (una tabla muy ancha en escritorio), se desplaza de costado como siempre.
 * Las etiquetas salen solas de los encabezados: a cada celda se le copia el título de su columna en `data-label`.
 * Las columnas sin título (las de botones) quedan sin etiqueta.
 */
export default function TablaResponsive({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [apilada, setApilada] = useState(false);

  useEffect(() => {
    const caja = ref.current;
    if (!caja) return;

    const etiquetar = () => {
      for (const tabla of caja.querySelectorAll("table")) {
        const titulos = [...tabla.querySelectorAll("thead th")].map((th) => th.textContent?.trim() ?? "");
        for (const fila of tabla.querySelectorAll("tbody tr, tfoot tr")) {
          let columna = 0;
          for (const celda of fila.children) {
            const span = (celda as HTMLTableCellElement).colSpan || 1;
            const etiqueta = span > 1 ? "" : (titulos[columna] ?? "");
            if (celda.getAttribute("data-label") !== etiqueta) celda.setAttribute("data-label", etiqueta);
            columna += span;
          }
        }
      }
    };
    etiquetar();
    // Las filas cambian al filtrar o al cargar datos: se vuelven a etiquetar (cambiar atributos no dispara el observador).
    const observador = new MutationObserver(etiquetar);
    observador.observe(caja, { childList: true, subtree: true });

    // El ancho que necesita la tabla es su ancho mínimo (las clases min-w-*), medido antes de apilarla.
    const tabla = caja.querySelector("table");
    const necesita = tabla ? parseFloat(getComputedStyle(tabla).minWidth) || 0 : 0;
    const medir = () => {
      const ancho = caja.clientWidth;
      setApilada(ancho > 0 && ancho < ANCHO_APILAR && ancho < necesita);
    };
    medir();
    const tamano = new ResizeObserver(medir);
    tamano.observe(caja);

    return () => {
      observador.disconnect();
      tamano.disconnect();
    };
  }, []);

  return (
    <div ref={ref} className={`tabla-apilada overflow-x-auto ${apilada ? "apilada" : ""} ${className}`}>
      {children}
    </div>
  );
}
