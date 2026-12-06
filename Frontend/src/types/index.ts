// Tipos de lo que DEVUELVE la API (valores definitivos calculados por el back)
// y de lo que el front ENVÍA (solo datos de entrada, sin resultados comerciales).

export type EstadoStock = "normal" | "bajo" | "sin";

export type Variante = { id: number; talle: string; color: string; hex: string; stock: number; estado: EstadoStock };

export type CostosProducto = {
  costoReal: number;
  recomendado: number;
  recargoPct: number | null;
  margenPct: number | null;
  bajoRecomendado: boolean;
};

export type Producto = {
  id: number;
  codigo: string;
  nombre: string;
  categoria: string;
  descripcion: string;
  precio: number;
  /** Quién cambió el precio por última vez y cuándo ("dd/mm · hh:mm"), o null si nunca se cambió. */
  precioCambiadoPor: string | null;
  precioCambiadoEn: string | null;
  activo: boolean;
  variantes: Variante[];
  costos: CostosProducto | null;
  /** Ruta de la foto (relativa a la API) o null si todavía no tiene. */
  foto: string | null;
  /** Fecha (ISO) de su última venta, o null si nunca se vendió. Sirve para ordenar el catálogo. */
  ultimaVenta: string | null;
  /** Unidades vendidas en los últimos 30 días. */
  vendidas30: number;
};

export type Proveedor = { id: number; nombre: string; telefono: string; ciudad: string; compras: number; ultimaCompra: string | null; totalComprado: number };

export type LineaCompra = { producto: string; talle: string; color: string; cantidad: number; precio: number; categoria?: string };

export type Compra = {
  id: number;
  fecha: string;
  proveedorId: number | null;
  proveedor: string;
  envio: number;
  otrosGastos: number;
  items: LineaCompra[];
  subtotal: number;
  total: number;
  cantidadPrendas: number;
  /** Quién registró la compra. */
  responsable: string;
};

export type Lote = {
  id: string;
  fecha: string;
  producto: string;
  talle: string;
  color: string;
  proveedor: string;
  cantidad: number;
  mayorista: number;
  gastosPorUnidad: number;
  costoReal: number;
  quedan: number;
  inversion: number;
  recaudado: number;
  ganancia: number;
  /** Fecha en que lo recaudado alcanzó la inversión, o null si todavía no la recuperó. */
  recuperadoEn: string | null;
  /** Quién registró la compra de este lote. */
  responsable: string;
};

export type DetalleLote = Lote & {
  /** De qué ventas salió lo recaudado (incluye las unidades entregadas en cambios). */
  ventas: { fecha: string; codigoVenta: string; cantidad: number; importe: number; responsable: string }[];
  /** Lo que se revirtió por devoluciones. */
  devoluciones: { fecha: string; cantidad: number; importe: number; responsable: string }[];
};

export type ItemVenta = {
  id: number;
  varianteId: number | null;
  producto: string;
  talle: string;
  color: string;
  cantidad: number;
  precio: number;
  /** Unidades que todavía se pueden devolver o cambiar (lo calcula el back). */
  devolubles: number;
};

export type PagoVenta = {
  id: number;
  fecha: string;
  /** Con signo: un ajuste al editar la venta puede restar. */
  monto: number;
  medioPago: string;
  concepto: string;
  responsable: string;
};

export type Venta = {
  id: number;
  codigo: string;
  /** Para mostrar: "17/11 · 11:42" (con el año si no es el actual). */
  fecha: string;
  /** Día de la venta como "aaaa-mm-dd": lo que lee el selector de fecha al editarla. */
  fechaISO: string;
  items: ItemVenta[];
  subtotal: number;
  descuento: number;
  total: number;
  medioPago: string;
  nota: string;
  /** Nombre de la clienta (sirve para encontrar su bolsa y su saldo). */
  clienta: string;
  /** "Mañana", "Tarde", o "" en las ventas anteriores a este dato. */
  turno: string;
  responsable: string;
  /** Lo cobrado hasta ahora (suma de los pagos) y lo que falta cobrar. Lo calcula el back. */
  pagado: number;
  saldo: number;
  pagos: PagoVenta[];
  /** La prenda está reservada en una bolsa a nombre de la clienta en el local. */
  retiroPendiente: boolean;
  /** Cuándo se entregó la bolsa, o null si todavía no se retiró (o nunca estuvo reservada). */
  entregadaEn: string | null;
  /** Si la venta es un envío a domicilio, el id del envío (se gestiona desde Retiros y envíos). */
  envioId: number | null;
};

export type EstadoEnvio = "Pendiente" | "Entregado" | "Cancelado";

export type ItemEnvio = { id: number; varianteId: number; producto: string; talle: string; color: string; cantidad: number; precio: number };

/** Un envío a domicilio: su venta (con la fecha del envío) más la dirección y el costo del envío. Todo lo calcula el back. */
export type Envio = {
  id: number;
  ventaId: number;
  codigo: string;
  clienta: string;
  direccion: string;
  /** "dd/mm/aaaa" para mostrar. */
  fecha: string;
  /** Día del envío como "aaaa-mm-dd" (la venta cuenta ese día). */
  fechaISO: string;
  estado: EstadoEnvio;
  items: ItemEnvio[];
  subtotal: number;
  descuento: number;
  /** Prendas menos descuento: lo que suma la venta. */
  totalVenta: number;
  /** Lo que se le cobra a la clienta por llevarlo. Solo informativo: no es venta, ni ganancia, ni gasto. */
  costoEnvio: number;
  /** Venta + envío: lo que paga la clienta en total. */
  totalAPagar: number;
  pagado: number;
  saldo: number;
  /** Lo que hay que cobrarle al entregar (saldo + envío). 0 si ya no está pendiente. */
  aCobrar: number;
  medioPago: string;
  /** Medios con los que pagó, por ejemplo "Transferencia + Efectivo". */
  medios: string;
  pagos: PagoVenta[];
  responsable: string;
  registradoEn: string;
  entregadoEn: string | null;
  entregadoPor: string | null;
  canceladoEn: string | null;
  canceladoPor: string | null;
  motivoCancelacion: string;
};

export type Devolucion = {
  id: number;
  fecha: string;
  tipo: "Devolución" | "Cambio";
  ventaId: number;
  ventaCodigo: string;
  detalle: string;
  importe: number;
  responsable: string;
};

export type RegistroHistorial = { id: number; fecha: string; tipo: string; detalle: string; responsable: string; importe: number | null };

export type ItemCatalogo = { id: number; nombre: string; hex?: string; usos: number };

/** `responsables`: los nombres actuales de las dos personas (solo se leen; cada una cambia el suyo desde Configuración). */
export type Configuracion = { stockMinimo: number; recargo: number; responsables: string[] };
/** Lo que se guarda en Configuración. */
export type CambiosConfiguracion = { stockMinimo: number; recargo: number };

export type Indicador = { etiqueta: string; valor: number; formato: "pesos" | "unidades"; detalle?: string; destacado?: boolean };

export type DatosDashboard = {
  indicadores: Indicador[];
  ventasSemana: { dia: string; monto: number; hoy: boolean }[];
  alertasStock: { prenda: string; unidades: number }[];
  ultimosMovimientos: RegistroHistorial[];
};

export type DatosReportes = {
  indicadores: Indicador[];
  ventasPorMes: { mes: string; monto: number; actual: boolean }[];
  masVendidos: { etiqueta: string; unidades: number }[];
  gastos: { etiqueta: string; monto: number }[];
  mediosDePago: { etiqueta: string; monto: number }[];
};

// ---- Lo que envía el front (el responsable no va: el servidor usa la persona logueada)
export type NuevaCompra = { proveedorId: number; fecha: string; envio: number; otrosGastos: number; items: LineaCompra[] };
/** Sirve para registrar una venta y también para editarla (reemplaza sus datos editables). */
export type NuevaVenta = {
  items: { varianteId: number; cantidad: number }[];
  descuento: number;
  medioPago: string;
  nota: string;
  clienta: string;
  turno: string;
  /** Lo que abona ahora. Menos que el total es una seña. */
  pagado: number;
  retiroPendiente: boolean;
  /** Día de la venta ("aaaa-mm-dd"). Si se omite, o es hoy, el servidor usa el momento actual. */
  fecha?: string;
};
export type NuevoPago = { monto: number; medioPago: string };
/** Datos de un envío al editarlo. `fecha` es "aaaa-mm-dd" y puede ser pasada o futura. */
export type DatosEnvio = {
  clienta: string;
  direccion: string;
  fecha: string;
  items: { varianteId: number; cantidad: number }[];
  descuento: number;
  costoEnvio: number;
};
/** Al registrarlo, además: lo que paga antes del envío (0, una seña o todo) y con qué medio. */
export type NuevoEnvio = DatosEnvio & { pagado: number; medioPago: string };
export type NuevaDevolucion = { ventaId: number; itemId: number; cantidad: number; motivo: string; destino: string };
export type NuevoCambio = { ventaId: number; itemId: number; nuevaVarianteId: number; medioPago: string };
export type AjusteStock = { cambio: number; motivo: string; descripcion: string };
/** La persona logueada: su usuario para entrar y el nombre con que figura en el historial. */
export type UsuarioSesion = { usuario: string; nombre: string };
