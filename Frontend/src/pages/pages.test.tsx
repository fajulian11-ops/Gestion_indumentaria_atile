import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import EditSaleModal from '../components/EditSaleModal';
import { seed } from '../data/seed';
import CambioPage from './CambioPage';
import ConfiguracionPage from './ConfiguracionPage';
import EncomiendaPage from './EncomiendaPage';
import GananciaPage from './GananciaPage';
import MayoristasPage from './MayoristasPage';
import StockPage from './StockPage';
import VentasPage from './VentasPage';
import type { ReactElement } from 'react';

// React separa los textos con marcas invisibles al dibujar en el servidor: se sacan para comparar.
const html = (el: ReactElement) => renderToString(<MemoryRouter>{el}</MemoryRouter>).replace(/<!-- -->/g, '');

afterEach(() => vi.useRealTimers());

describe('pantallas', () => {
  it('Stock: prendas por talle y color, sin hablar de lotes', () => {
    const h = html(<StockPage />);
    expect(h).toContain('Buscar prenda, color o talle');
    expect(h).toContain('Pantalón Cargo');
    expect(h).toContain('Talle M');
    expect(h).toContain('Marrón');
    expect(h).toContain('$21.000');
    expect(h).toContain('Recuperando · 50%');
    expect(h).toContain('Archivar');
    expect(h).not.toContain('Precio recomendado'); // un solo precio de venta, sin columna aparte
    expect(h).not.toContain('Buscar lote');
    expect(h).not.toContain('Tipo de prenda');
  });
  it('Encomienda: el costo puede ser 0, el talle se elige de la lista y muestra el cálculo', () => {
    const h = html(<EncomiendaPage />);
    expect(h).toContain('Nueva encomienda');
    expect(h).not.toContain('Nuevo envío');
    expect(h).toContain('Talle Único');
    expect(h).toContain('Talle 3');
    expect(h).toContain('dejalo en 0');
    expect(h).toContain('Envío por prenda');
    expect(h).toContain('Costo por prenda');
    expect(h).toContain('Precio de venta');
    expect(h).not.toContain('Recomendado');
    expect(h).toContain('+ Crear mayorista nuevo');
    expect(h).toContain('Pantalón Wide Leg, Pantalón Astronova');
    expect(h).not.toContain('Tipo de la prenda');
    expect(h).not.toContain('(lote)');
  });
  it('Ventas: se busca la prenda, sin elegir mayorista', () => {
    const h = html(<VentasPage />);
    expect(h).toContain('Registrar venta');
    expect(h).toContain('Buscar prenda, color o talle');
    expect(h).toContain('Pantalón Cargo');
    expect(h).toContain('Ventas del día');
    expect(h).not.toContain('id="ip-w"');
    expect(h).not.toContain('Clienta');
    expect(h).not.toContain('Nota');
    expect(h).toContain('Estado');
    expect(h).toContain('Pagado');
  });
  it('Ventas del día: precio unitario y total de cada línea (cantidad × precio)', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-15T12:00:00'));
    const h = html(<VentasPage />);
    expect(h).toContain('Precio unitario');
    expect(h).toContain('>Total<');
    expect(h).toContain('$16.500'); // Top Vanina: 2 u. a $16.500...
    expect(h).toContain('$33.000'); // ...suman $33.000
    expect(h).toContain('Total del día');
  });
  it('Editar venta: prenda, color, talle, cantidad, precio y estado; sin clienta ni nota', () => {
    const h = html(<EditSaleModal sale={seed.sales[7]} onClose={() => {}} />);
    for (const t of ['Prenda', 'Color', 'Talle', 'Cantidad', 'Precio cobrado', 'Estado', 'Cuánto falta cobrar', 'Pantalón Cargo']) expect(h).toContain(t);
    expect(h).toContain('M (máx. 4)'); // Negro M: ingresaron 4, quedan 3 y esta venta ya se lleva 1
    expect(h).not.toContain('Clienta');
    expect(h).not.toContain('Nota');
    expect(h).not.toContain('Fecha');
    expect(h).toContain('$21.000'); // total de la prenda: 1 u. × $21.000
  });
  it('Cambio: venta original, lo que se lleva y diferencia', () => {
    const h = html(<CambioPage />);
    expect(h).toContain('1. Venta original');
    expect(h).toContain('2. Lo que se lleva');
    expect(h).toContain('Diferencia con lo devuelto');
  });
  it('Ganancia mensual: mes, prendas y detalle por color y talle', () => {
    const h = html(<GananciaPage />);
    expect(h).toContain('Noviembre 2026');
    expect(h).toContain('Prendas vendidas en el mes');
    expect(h).toContain('Vendidas en el mes');
    expect(h).toContain('Vendidas en total');
    expect(h).toContain('Colores y talles');
    expect(h).toContain('Ventas del mes');
    expect(h).toContain('$5.000');
  });
  it('Mayoristas: lista, formulario, prendas y lo vendido', () => {
    const h = html(<MayoristasPage />);
    expect(h).toContain('Mayorista B');
    expect(h).toContain('Prendas que llegaron de Mayorista A');
    expect(h).toContain('Qué se vendió de Mayorista A');
    expect(h).toContain('Un mayorista con envíos cargados no se puede eliminar');
  });
  it('Configuración: porcentaje, sin tipos de prenda', () => {
    const h = html(<ConfiguracionPage />);
    expect(h).toContain('Precio recomendado');
    expect(h).toContain('value="50"');
    expect(h).toContain('Restablecer datos de ejemplo');
    expect(h).not.toContain('Tipos de prenda');
  });
});
