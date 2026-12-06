import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFiltro } from './useFiltro';

// Almacenamiento de la pestaña simulado: lo que se guarda al salir de una pantalla es lo que se lee al volver.
const guardado = new Map<string, string>();
beforeEach(() => {
  guardado.clear();
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => guardado.get(k) ?? null,
    setItem: (k: string, v: string) => void guardado.set(k, v),
  });
});
afterEach(() => vi.unstubAllGlobals());

function Prueba({ opciones }: { opciones?: string[] }) {
  const [valor] = useFiltro('reportes.periodo', 'Este mes', opciones);
  return <span>{valor}</span>;
}
const texto = (opciones?: string[]) => renderToString(<Prueba opciones={opciones} />).replace(/<[^>]+>/g, '');

describe('useFiltro', () => {
  it('sin nada guardado arranca con el valor inicial', () => {
    expect(texto()).toBe('Este mes');
  });
  it('al volver a la pantalla recupera lo que se había elegido', () => {
    guardado.set('filtro:reportes.periodo', 'Este año');
    expect(texto(['Este mes', 'Este año'])).toBe('Este año');
  });
  it('si la opción guardada ya no existe, usa el valor inicial', () => {
    guardado.set('filtro:reportes.periodo', 'Proveedor borrado');
    expect(texto(['Este mes', 'Este año'])).toBe('Este mes');
    expect(guardado.get('filtro:reportes.periodo')).toBe('Proveedor borrado'); // lo guardado no se pierde
  });
  it('funciona aunque el navegador no permita guardar', () => {
    vi.stubGlobal('sessionStorage', { getItem: () => { throw new Error('bloqueado'); }, setItem: () => { throw new Error('bloqueado'); } });
    expect(texto()).toBe('Este mes');
  });
});
