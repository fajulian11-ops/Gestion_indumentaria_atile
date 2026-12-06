import { BadRequestException, ValidationError } from "@nestjs/common";

const nombres: Record<string, string> = {
  nombre: "nombre", codigo: "código", categoria: "categoría", descripcion: "descripción", precio: "precio", cantidad: "cantidad",
  fecha: "fecha", envio: "costo de envío", otrosGastos: "otros gastos", items: "prendas", proveedorId: "proveedor", responsable: "responsable",
  medioPago: "medio de pago", descuento: "descuento", motivo: "motivo", destino: "destino", cambio: "cantidad modificada", hex: "tono",
  talle: "talle", color: "color", telefono: "teléfono", ciudad: "ciudad", stockMinimo: "stock mínimo", recargo: "recargo", responsables: "nombres",
  clienta: "nombre de la clienta", turno: "turno", pagado: "monto abonado", monto: "monto", pendiente: "retiro", retiroPendiente: "retiro", nota: "nota",
  direccion: "dirección", costoEnvio: "costo del envío", varianteId: "prenda", itemId: "renglón de la venta", ventaId: "venta", nuevaVarianteId: "prenda nueva", activo: "estado", cambios: "precios", productoId: "producto", usuario: "usuario", contrasena: "contraseña",
};

const mensaje = (campo: string, restriccion: string) => {
  const c = `«${nombres[campo] ?? campo}»`;
  if (["isNotEmpty", "isDefined", "arrayMinSize", "isString", "isArray"].includes(restriccion)) return `Falta completar ${c}.`;
  if (["isInt", "isNumber", "isPositive", "min", "isNumberString"].includes(restriccion)) return `${c} debe ser un número válido.`;
  if (restriccion === "max") return `${c} es demasiado grande.`;
  if (restriccion === "isHexColor") return "El tono del color no es válido.";
  if (restriccion === "maxLength") return `${c} es demasiado largo.`;
  if (restriccion === "arrayMaxSize") return `${c} tiene demasiados elementos.`;
  return `El dato ${c} no es válido.`;
};

function aplanar(errores: ValidationError[], prefijo = ""): string[] {
  return errores.flatMap((e) => {
    const propios = Object.keys(e.constraints ?? {}).map((r) => mensaje(e.property, r));
    return [...propios, ...aplanar(e.children ?? [], `${prefijo}${e.property}.`)];
  });
}

/** Los errores de validación llegan al front como lista de textos en español. */
export const fabricaErrores = (errores: ValidationError[]) => new BadRequestException([...new Set(aplanar(errores))]);
