/**
 * Borra lo que el sistema guarda en este navegador: la venta en curso, el borrador de compra (localStorage)
 * y los filtros de cada pantalla (sessionStorage). Se usa al cerrar sesión o cuando la sesión vence,
 * para que la próxima persona que use el equipo no vea nada de la anterior.
 */
export function limpiarDatosLocales() {
  for (const almacen of [globalThis.localStorage, globalThis.sessionStorage]) {
    try {
      almacen?.clear();
    } catch {
      /* el navegador puede no permitirlo (modo privado estricto): no hay nada que limpiar */
    }
  }
}
