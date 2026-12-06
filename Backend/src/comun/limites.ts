// Topes de los datos de entrada: evitan pedidos gigantes o números que la base no puede guardar.
export const LARGO = { nombre: 80, corto: 40, codigo: 30, fecha: 20, direccion: 200, motivo: 300, nota: 500, descripcion: 1000 } as const;
/** Importes en pesos (Decimal(12,2) admite hasta 9.999.999.999,99). */
export const MAX_MONTO = 1_000_000_000;
export const MAX_CANTIDAD = 100_000;
/** Ids enteros de PostgreSQL. */
export const MAX_ID = 2_147_483_647;
export const MAX_ITEMS = 200;
export const MAX_PRECIOS = 2_000;
