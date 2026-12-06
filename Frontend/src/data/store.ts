import { useMemo, useSyncExternalStore } from 'react';
import type { AppState } from '../types/models';
import { derive } from './derive';
import { seed } from './seed';

// Almacén local de la maqueta: guarda en el navegador para poder probar los ABM.
// Cuando exista el backend, se reemplaza por llamadas a la API.
const KEY = 'mi-tienda-maqueta-v2';

// Datos guardados antes de que existiera el estado de pago: las ventas viejas quedan como pagadas
// y se saca el nombre de la clienta y la nota, que ya no se usan.
function migrate(raw: AppState): AppState {
  return {
    ...raw,
    sales: raw.sales.map((x) => {
      const { customerName: _c, note: _n, ...rest } = x as AppState['sales'][number] & { customerName?: string; note?: string };
      return { ...rest, status: rest.status ?? 'PAID', pendingAmount: rest.status === 'PENDING' ? (rest.pendingAmount ?? null) : null };
    }),
  };
}

function load(): AppState {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (raw) return migrate(JSON.parse(raw));
  } catch {
    /* si el dato guardado está roto, se usa el de ejemplo */
  }
  return structuredClone(seed);
}

let state: AppState = load();
const listeners = new Set<() => void>();

export const getState = () => state;
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function dispatch(update: (s: AppState) => AppState) {
  state = update(state);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* sin almacenamiento disponible: la maqueta sigue funcionando en memoria */
  }
  listeners.forEach((l) => l());
}

export const resetDemoData = () => dispatch(() => structuredClone(seed));
export const useAppState = () => useSyncExternalStore(subscribe, getState, getState);
// Costos, stock y ganancia calculados con los datos actuales.
export const useDerived = () => {
  const s = useAppState();
  return useMemo(() => derive(s), [s]);
};
