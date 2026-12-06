// Talles que se pueden elegir (en este orden). No se escriben a mano: así no hay "m", "M " ni "mediano".
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'Talle Único', 'Talle 1', 'Talle 2', 'Talle 3'] as const;
export type Size = (typeof SIZES)[number];

export const isValidSize = (size: string): size is Size => (SIZES as readonly string[]).includes(size);

// "M" -> "Talle M", pero "Talle 2" y "Talle Único" ya dicen "Talle".
export const sizeLabel = (size: string): string => (/^talle\b/i.test(size) ? size : `Talle ${size}`);
