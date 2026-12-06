import { useCallback, useState } from "react";

const PREFIJO = "filtro:";

/**
 * Como useState, pero el valor se recuerda al cambiar de pantalla y al recargar la página (mientras la pestaña siga abierta).
 * Sirve para filtros, búsquedas y períodos: al volver a la pantalla queda todo como se dejó.
 *
 * `opciones`: si el valor guardado ya no existe en la lista (por ejemplo, se borró esa categoría), se usa el valor inicial
 * sin perder lo guardado, así vuelve a aplicarse si la opción reaparece (como pasa mientras cargan los datos).
 */
export function useFiltro<T extends string = string>(clave: string, inicial: NoInfer<T>, opciones?: readonly string[]): [T, (nuevo: T) => void] {
  const [valor, setValor] = useState<T>(() => {
    try {
      const guardado = sessionStorage.getItem(PREFIJO + clave);
      if (guardado !== null) return guardado as T;
    } catch {
      /* sin almacenamiento (modo privado, etc.): funciona igual, pero sin recordar */
    }
    return inicial;
  });

  const guardar = useCallback(
    (nuevo: T) => {
      setValor(nuevo);
      try {
        sessionStorage.setItem(PREFIJO + clave, nuevo);
      } catch {
        /* ídem */
      }
    },
    [clave],
  );

  const efectivo = opciones && !opciones.includes(valor) ? inicial : valor;
  return [efectivo as T, guardar];
}
