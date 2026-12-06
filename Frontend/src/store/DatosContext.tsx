import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, type Catalogo } from "../services/api";
import { prepararFoto } from "../utils/imagen";
import { mensajeError } from "../utils/format";
import type {
  AjusteStock, CambiosConfiguracion, Compra, Configuracion, DatosEnvio, Devolucion, Envio, ItemCatalogo, Lote, NuevaCompra, NuevaDevolucion, NuevaVenta,
  NuevoCambio, NuevoEnvio, NuevoPago, Producto, Proveedor, RegistroHistorial, Venta,
} from "../types";

// Copia local de lo que informa el servidor. Acá NO hay reglas de negocio:
// cada acción envía la operación a la API y, si sale bien, vuelve a pedir los datos ya calculados.

type Estado = {
  productos: Producto[];
  proveedores: Proveedor[];
  compras: Compra[];
  lotes: Lote[];
  ventas: Venta[];
  devoluciones: Devolucion[];
  envios: Envio[];
  historial: RegistroHistorial[];
  categorias: ItemCatalogo[];
  talles: ItemCatalogo[];
  colores: ItemCatalogo[];
  config: Configuracion;
};

const vacio: Estado = {
  productos: [], proveedores: [], compras: [], lotes: [], ventas: [], devoluciones: [], envios: [], historial: [],
  categorias: [], talles: [], colores: [], config: { stockMinimo: 0, recargo: 0, responsables: [] },
};

type Datos = Estado & {
  cargandoInicial: boolean;
  errorCarga: string;
  recargar: () => Promise<void>;

  editarProducto: (id: number, d: { nombre: string; codigo: string; categoria: string; descripcion: string }) => Promise<void>;
  subirFoto: (id: number, archivo: File) => Promise<void>;
  quitarFoto: (id: number) => Promise<void>;
  cambiarEstadoProducto: (id: number, activo: boolean) => Promise<void>;
  editarVariante: (productoId: number, id: number, d: { talle: string; color: string }) => Promise<void>;
  ajustarStock: (productoId: number, id: number, d: AjusteStock) => Promise<void>;
  guardarPrecios: (cambios: { productoId: number; precio: number }[]) => Promise<void>;

  crearProveedor: (d: { nombre: string; telefono: string; ciudad: string }) => Promise<void>;
  editarProveedor: (id: number, d: { nombre: string; telefono: string; ciudad: string }) => Promise<void>;
  eliminarProveedor: (id: number) => Promise<void>;
  registrarCompra: (d: NuevaCompra) => Promise<void>;
  eliminarCompra: (id: number) => Promise<void>;

  registrarVenta: (d: NuevaVenta) => Promise<void>;
  editarVenta: (id: number, d: NuevaVenta) => Promise<void>;
  cobrarVenta: (id: number, d: NuevoPago) => Promise<void>;
  marcarRetiro: (id: number, d: { pendiente: boolean }) => Promise<void>;
  eliminarVenta: (id: number) => Promise<void>;
  registrarDevolucion: (d: NuevaDevolucion) => Promise<void>;
  registrarCambio: (d: NuevoCambio) => Promise<void>;
  eliminarDevolucion: (id: number) => Promise<void>;

  registrarEnvio: (d: NuevoEnvio) => Promise<void>;
  editarEnvio: (id: number, d: DatosEnvio) => Promise<void>;
  entregarEnvio: (id: number, d: { medioPago?: string }) => Promise<void>;
  cancelarEnvio: (id: number, d: { motivo: string }) => Promise<void>;

  crearItem: (tipo: Catalogo, d: { nombre: string; hex?: string }) => Promise<void>;
  editarItem: (tipo: Catalogo, id: number, d: { nombre: string; hex?: string }) => Promise<void>;
  eliminarItem: (tipo: Catalogo, id: number) => Promise<void>;
  guardarConfiguracion: (d: Partial<CambiosConfiguracion>) => Promise<void>;
};

const Contexto = createContext<Datos | null>(null);

export function DatosProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>(vacio);
  const [cargandoInicial, setCargandoInicial] = useState(true);
  const [errorCarga, setErrorCarga] = useState("");

  const recargar = useCallback(async () => {
    try {
      const [productos, proveedores, compras, lotes, ventas, devoluciones, envios, historial, categorias, talles, colores, config] = await Promise.all([
        api.productos(), api.proveedores(), api.compras(), api.lotes(), api.ventas(), api.devoluciones(), api.envios(), api.historial(),
        api.catalogo("categorias"), api.catalogo("talles"), api.catalogo("colores"), api.configuracion(),
      ]);
      setEstado({ productos, proveedores, compras, lotes, ventas, devoluciones, envios, historial, categorias, talles, colores, config });
      setErrorCarga("");
    } catch (e) {
      setErrorCarga(mensajeError(e));
    } finally {
      setCargandoInicial(false);
    }
  }, []);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  // Envía la operación y, si el servidor la acepta, vuelve a pedir los datos definitivos.
  const enviar = async (operacion: Promise<unknown>) => {
    await operacion;
    await recargar();
  };

  const valor: Datos = {
    ...estado, cargandoInicial, errorCarga, recargar,
    editarProducto: (id, d) => enviar(api.editarProducto(id, d)),
    subirFoto: (id, archivo) => enviar(prepararFoto(archivo).then((imagen) => api.subirFotoProducto(id, imagen))),
    quitarFoto: (id) => enviar(api.quitarFotoProducto(id)),
    cambiarEstadoProducto: (id, activo) => enviar(api.cambiarEstadoProducto(id, activo)),
    editarVariante: (pid, id, d) => enviar(api.editarVariante(pid, id, d)),
    ajustarStock: (pid, id, d) => enviar(api.ajustarStock(pid, id, d)),
    guardarPrecios: (cambios) => enviar(api.guardarPrecios({ cambios })),
    crearProveedor: (d) => enviar(api.crearProveedor(d)),
    editarProveedor: (id, d) => enviar(api.editarProveedor(id, d)),
    eliminarProveedor: (id) => enviar(api.eliminarProveedor(id)),
    registrarCompra: (d) => enviar(api.registrarCompra(d)),
    eliminarCompra: (id) => enviar(api.eliminarCompra(id)),
    registrarVenta: (d) => enviar(api.registrarVenta(d)),
    editarVenta: (id, d) => enviar(api.editarVenta(id, d)),
    cobrarVenta: (id, d) => enviar(api.cobrarVenta(id, d)),
    marcarRetiro: (id, d) => enviar(api.marcarRetiro(id, d)),
    eliminarVenta: (id) => enviar(api.eliminarVenta(id)),
    registrarDevolucion: (d) => enviar(api.registrarDevolucion(d)),
    registrarCambio: (d) => enviar(api.registrarCambio(d)),
    eliminarDevolucion: (id) => enviar(api.eliminarDevolucion(id)),
    registrarEnvio: (d) => enviar(api.registrarEnvio(d)),
    editarEnvio: (id, d) => enviar(api.editarEnvio(id, d)),
    entregarEnvio: (id, d) => enviar(api.entregarEnvio(id, d)),
    cancelarEnvio: (id, d) => enviar(api.cancelarEnvio(id, d)),
    crearItem: (tipo, d) => enviar(api.crearItem(tipo, d)),
    editarItem: (tipo, id, d) => enviar(api.editarItem(tipo, id, d)),
    eliminarItem: (tipo, id) => enviar(api.eliminarItem(tipo, id)),
    guardarConfiguracion: (d) => enviar(api.guardarConfiguracion({ stockMinimo: estado.config.stockMinimo, recargo: estado.config.recargo, ...d })),
  };

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useDatos() {
  const c = useContext(Contexto);
  if (!c) throw new Error("useDatos debe usarse dentro de DatosProvider");
  return c;
}
