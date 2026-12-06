import { useEffect, useState, type Dispatch, type SetStateAction } from "react";

/**
 * Como useState, pero el valor queda guardado en el navegador (localStorage): sobrevive a cambiar de sección,
 * a recargar la página y a cerrar y volver a abrir. Sirve para trabajo a medio hacer, como una compra larga.
 *
 * `leer` valida lo guardado (puede venir roto o de una versión anterior): si devuelve null se usa `inicial`.
 * `aGuardar` permite guardar una versión distinta del valor (por ejemplo, sin datos que caducan).
 */
export function usePersistente<T>(
  clave: string,
  inicial: () => T,
  leer: (crudo: unknown) => T | null,
  aGuardar: (valor: T) => unknown = (v) => v,
): [T, Dispatch<SetStateAction<T>>] {
  const [valor, setValor] = useState<T>(() => {
    try {
      const crudo = localStorage.getItem(clave);
      if (crudo !== null) {
        const v = leer(JSON.parse(crudo));
        if (v !== null) return v;
      }
    } catch {
      /* guardado ilegible o sin almacenamiento: se arranca de cero */
    }
    return inicial();
  });

  useEffect(() => {
    try {
      localStorage.setItem(clave, JSON.stringify(aGuardar(valor)));
    } catch {
      /* sin almacenamiento: el trabajo sigue vivo mientras la página esté abierta */
    }
    // aGuardar es una función fija definida fuera del componente.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, valor]);

  return [valor, setValor];
}
