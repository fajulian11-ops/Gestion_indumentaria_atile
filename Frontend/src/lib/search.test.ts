import { describe, expect, it } from 'vitest';
import { compareSizes, matchesQuery } from './search';

describe('búsqueda', () => {
  it('ignora tildes, mayúsculas y plurales', () => {
    expect(matchesQuery('pantalones', 'Pantalón Cargo Negro M')).toBe(true);
    expect(matchesQuery('POLLERAS', 'Pollera Mini')).toBe(true);
    expect(matchesQuery('marron', 'Pantalón Cargo Marrón L')).toBe(true);
  });
  it('todas las palabras tienen que aparecer', () => {
    expect(matchesQuery('pantalon negro', 'Pantalón Cargo Negro M')).toBe(true);
    expect(matchesQuery('pantalon blanco', 'Pantalón Cargo Negro M')).toBe(false);
  });
  it('un talle corto coincide con el talle y no con letras sueltas de otras palabras', () => {
    expect(matchesQuery('m', 'Pantalón Cargo Negro M')).toBe(true);
    expect(matchesQuery('s', 'Pantalón Cargo Negro M')).toBe(false);
    expect(matchesQuery('', 'lo que sea')).toBe(true);
  });
  it('ordena los talles definidos', () => {
    expect(['Talle 3', 'Talle Único', 'XL', 'Talle 1', 'XS', 'M', 'Talle 2', 'S', 'L'].sort(compareSizes))
      .toEqual(['XS', 'S', 'M', 'L', 'XL', 'Talle Único', 'Talle 1', 'Talle 2', 'Talle 3']);
    expect(matchesQuery('talle 2', 'Pollera Alexa Negro Talle 2')).toBe(true);
    expect(matchesQuery('talle 2', 'Pollera Alexa Negro Talle 1')).toBe(false);
    expect(matchesQuery('unico', 'Pollera Alexa Negro Talle Único')).toBe(true);
  });
  it('ordena talles', () => {
    expect(['XL', 'M', 'S', 'L', '40', '38'].sort(compareSizes)).toEqual(['S', 'M', 'L', 'XL', '38', '40']);
  });
});
