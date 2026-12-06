// Un método por endpoint. El contrato completo está en docs/api-contract.md.
import { pedir } from "./http";
import type {
  AjusteStock, CambiosConfiguracion, Compra, Configuracion, DatosDashboard, DatosEnvio, DatosReportes, DetalleLote, Devolucion, Envio, ItemCatalogo, Lote,
  NuevaCompra, NuevaDevolucion, NuevaVenta, NuevoCambio, NuevoEnvio, NuevoPago, Producto, Proveedor, RegistroHistorial, UsuarioSesion, Venta,
} from "../types";

export type Catalogo = "categorias" | "talles" | "colores";

export const api = {
  // Sesión
  login: (usuario: string, contrasena: string) => pedir<UsuarioSesion>("POST", "/auth/login", { usuario, contrasena }),
  logout: () => pedir<void>("POST", "/auth/logout"),
  yo: () => pedir<UsuarioSesion>("GET", "/auth/yo"),
  /** Cambia el nombre con que la persona logueada figura en el sistema. */
  cambiarMiNombre: (nombre: string) => pedir<UsuarioSesion>("PUT", "/auth/yo", { nombre }),

  // Productos y stock
  productos: () => pedir<Producto[]>("GET", "/productos"),
  editarProducto: (id: number, d: { nombre: string; codigo: string; categoria: string; descripcion: string }) => pedir<Producto>("PUT", `/productos/${id}`, d),
  subirFotoProducto: (id: number, imagen: Blob) => {
    const f = new FormData();
    f.append("foto", imagen, "foto.jpg");
    return pedir<Producto>("PUT", `/productos/${id}/foto`, f);
  },
  quitarFotoProducto: (id: number) => pedir<Producto>("DELETE", `/productos/${id}/foto`),
  cambiarEstadoProducto: (id: number, activo: boolean) => pedir<Producto>("PUT", `/productos/${id}/estado`, { activo }),
  editarVariante: (productoId: number, id: number, d: { talle: string; color: string }) => pedir<Producto>("PUT", `/productos/${productoId}/variantes/${id}`, d),
  ajustarStock: (productoId: number, id: number, d: AjusteStock) => pedir<Producto>("POST", `/productos/${productoId}/variantes/${id}/ajustes`, d),
  guardarPrecios: (d: { cambios: { productoId: number; precio: number }[] }) => pedir<Producto[]>("PUT", "/precios", d),

  // Compras, lotes y proveedores
  proveedores: () => pedir<Proveedor[]>("GET", "/proveedores"),
  crearProveedor: (d: { nombre: string; telefono: string; ciudad: string }) => pedir<Proveedor>("POST", "/proveedores", d),
  editarProveedor: (id: number, d: { nombre: string; telefono: string; ciudad: string }) => pedir<Proveedor>("PUT", `/proveedores/${id}`, d),
  eliminarProveedor: (id: number) => pedir<void>("DELETE", `/proveedores/${id}`),
  compras: () => pedir<Compra[]>("GET", "/compras"),
  registrarCompra: (d: NuevaCompra) => pedir<Compra>("POST", "/compras", d),
  eliminarCompra: (id: number) => pedir<void>("DELETE", `/compras/${id}`),
  lotes: () => pedir<Lote[]>("GET", "/lotes"),
  loteDetalle: (codigo: string) => pedir<DetalleLote>("GET", `/lotes/${codigo}`),

  // Ventas, devoluciones y cambios
  ventas: () => pedir<Venta[]>("GET", "/ventas"),
  registrarVenta: (d: NuevaVenta) => pedir<Venta>("POST", "/ventas", d),
  editarVenta: (id: number, d: NuevaVenta) => pedir<Venta>("PUT", `/ventas/${id}`, d),
  cobrarVenta: (id: number, d: NuevoPago) => pedir<Venta>("POST", `/ventas/${id}/pagos`, d),
  marcarRetiro: (id: number, d: { pendiente: boolean }) => pedir<Venta>("PUT", `/ventas/${id}/retiro`, d),
  eliminarVenta: (id: number) => pedir<void>("DELETE", `/ventas/${id}`),
  devoluciones: () => pedir<Devolucion[]>("GET", "/devoluciones"),
  registrarDevolucion: (d: NuevaDevolucion) => pedir<Devolucion>("POST", "/devoluciones", d),
  registrarCambio: (d: NuevoCambio) => pedir<Devolucion>("POST", "/cambios", d),
  eliminarDevolucion: (id: number) => pedir<void>("DELETE", `/devoluciones/${id}`),

  // Envíos a domicilio
  envios: () => pedir<Envio[]>("GET", "/envios"),
  registrarEnvio: (d: NuevoEnvio) => pedir<Envio>("POST", "/envios", d),
  editarEnvio: (id: number, d: DatosEnvio) => pedir<Envio>("PUT", `/envios/${id}`, d),
  entregarEnvio: (id: number, d: { medioPago?: string }) => pedir<Envio>("POST", `/envios/${id}/entrega`, d),
  cancelarEnvio: (id: number, d: { motivo: string }) => pedir<Envio>("POST", `/envios/${id}/cancelacion`, d),

  // Historial, listas y configuración
  historial: () => pedir<RegistroHistorial[]>("GET", "/historial"),
  catalogo: (tipo: Catalogo) => pedir<ItemCatalogo[]>("GET", `/${tipo}`),
  crearItem: (tipo: Catalogo, d: { nombre: string; hex?: string }) => pedir<ItemCatalogo>("POST", `/${tipo}`, d),
  editarItem: (tipo: Catalogo, id: number, d: { nombre: string; hex?: string }) => pedir<ItemCatalogo>("PUT", `/${tipo}/${id}`, d),
  eliminarItem: (tipo: Catalogo, id: number) => pedir<void>("DELETE", `/${tipo}/${id}`),
  configuracion: () => pedir<Configuracion>("GET", "/configuracion"),
  guardarConfiguracion: (d: CambiosConfiguracion) => pedir<Configuracion>("PUT", "/configuracion", d),

  // Pantallas de resumen
  dashboard: () => pedir<DatosDashboard>("GET", "/dashboard"),
  /** Con `rango` ({desde, hasta} como "aaaa-mm-dd") el reporte cubre esas fechas en vez del período. */
  reportes: (periodo: string, rango?: { desde: string; hasta: string }) =>
    pedir<DatosReportes>("GET", `/reportes?periodo=${encodeURIComponent(periodo)}${rango ? `&desde=${rango.desde}&hasta=${rango.hasta}` : ""}`),
};
