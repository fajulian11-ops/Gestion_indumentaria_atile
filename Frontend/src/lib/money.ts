const num = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0, useGrouping: 'always' });

// 33000 -> "$33.000"
export const formatARS = (n: number): string => `${n < 0 ? '-' : ''}$${num.format(Math.abs(Math.round(n)))}`;

// monto o "—" cuando todavía no lo calcula el backend
export const money = (n: number | null | undefined): string => (n == null ? '—' : formatARS(n));
