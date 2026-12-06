import { describe, expect, it } from 'vitest';
import { SIZES, isValidSize, sizeLabel } from './sizes';

describe('talles', () => {
  it('la lista es la definida', () => {
    expect([...SIZES]).toEqual(['XS', 'S', 'M', 'L', 'XL', 'Talle Único', 'Talle 1', 'Talle 2', 'Talle 3']);
    expect(isValidSize('M')).toBe(true);
    expect(isValidSize('m')).toBe(false);
    expect(isValidSize('XXL')).toBe(false);
  });
  it('se muestra con la palabra Talle una sola vez', () => {
    expect(sizeLabel('M')).toBe('Talle M');
    expect(sizeLabel('Talle 2')).toBe('Talle 2');
    expect(sizeLabel('Talle Único')).toBe('Talle Único');
  });
});
