# Contrato de la API

El front ya está escrito contra este contrato (`src/services/api.ts`). Los ejemplos de respuesta están en `src/mocks/*.json`
y los tipos en `src/types/index.ts`. Modelo de datos: `docs/schema.prisma`.

## Principios
- **El back es la fuente de verdad.** Cada operación es **una transacción**: o se aplica completa o no se aplica.
- **El front solo envía datos de entrada** (nunca costos, stock, ganancias ni reparto de gastos) y muestra lo que devuelve la API.
- **Con login.** Toda la API exige sesión salvo `POST /auth/login` y `POST /auth/logout` (ver "Sesión y seguridad"). El **responsable** de cada operación es la persona logueada: el cliente ya no lo manda (si lo manda, se ignora) y el back guarda el nombre que esa persona tiene (cada una lo cambia con `PUT /auth/yo`).
- **Errores:** respuesta 4xx con `{ "message": "texto para mostrar" }` (o lista de textos). El front lo muestra tal cual, en español.
- Base: `VITE_API_URL` (por defecto `/api`, mismo origen; en desarrollo Vite lo redirige a `http://localhost:3000`). Con `VITE_USE_MOCKS=false` el front deja de usar los ejemplos.
- Fechas de entrada `dd/mm/aaaa`; las de salida ya formateadas para mostrar.

## Sesión y seguridad
| Método y ruta | Cuerpo | Respuesta |
|---|---|---|
| `POST /auth/login` | `{usuario, contrasena}` | `200 {usuario, nombre}` y la cookie de sesión. Con datos incorrectos, `401 {"message":"Usuario o contraseña incorrectos."}` (mismo mensaje y tiempo parecido exista o no el usuario). Máximo 5 intentos por minuto por IP; al pasarse, `429` y la IP queda bloqueada 15 minutos |
| `POST /auth/logout` | — | `204`. Borra la cookie (cierra la sesión solo en ese dispositivo). No exige sesión |
| `GET /auth/yo` | — | `{usuario, nombre}` de la sesión actual, o `401` |
| `PUT /auth/yo` | `{nombre}` | Cambia el nombre con que la persona logueada figura en el sistema y devuelve `{usuario, nombre}`. No puede quedar vacío ni repetir el de la otra persona (`400`). Todo lo que ya registró (historial, compras, ventas, pagos, devoluciones, envíos, movimientos y cambios de precio) pasa a mostrar el nombre nuevo |

- **Cookie:** `__Host-sesion` en producción (`sesion` en desarrollo), `HttpOnly`, `SameSite=Strict`, `Path=/`, `Secure` en producción, 12 h. Contiene un JWT HS256 firmado con `JWT_SECRET` con el id del usuario y su `sesionVersion`; el front nunca lo lee.
- **Sin sesión** (falta la cookie, está alterada o vencida, o se cambió la contraseña): `401`. Incluye `GET /productos/:id/foto`.
- **CSRF:** `POST`, `PUT` y `DELETE` exigen el encabezado `Origin` igual a `FRONT_URL`; si falta o es otro, `403`.
- **Límites:** 600 pedidos por minuto por IP (configurable); cuerpo JSON de hasta 256 KB (`413`); textos con largo máximo, listas con tamaño máximo y números con tope (`400` con el campo en español).
- **Usuarios:** se crean en el servidor con `npm run crear-usuario -- <usuario>` (contraseña de 12 caracteres o más, guardada como hash argon2id); `--reset` cambia la contraseña y cierra todas las sesiones de ese usuario. Cada usuario corresponde a una de las dos personas de `Configuracion`.

## Lecturas (GET)
| Ruta | Devuelve |
|---|---|
| `/productos` | `Producto[]` con `variantes[{stock, estado}]`, `costos{costoReal, recomendado, recargoPct, margenPct, bajoRecomendado}` `precioCambiadoPor` y `precioCambiadoEn` (quién cambió el precio por última vez y cuándo, o `null`) y el movimiento del producto: `ultimaVenta` (fecha ISO de su última venta, o `null`) y `vendidas30` (unidades vendidas en los últimos 30 días); el front los usa para ordenar el catálogo |
| `/proveedores` | `Proveedor[]` con `compras`, `ultimaCompra`, `totalComprado` |
| `/compras` | `Compra[]` con `subtotal`, `total`, `cantidadPrendas` y `responsable` (quién la registró) |
| `/lotes` | `Lote[]` con `costoReal`, `inversion`, `recaudado`, `ganancia`, `quedan`, `recuperadoEn` (fecha en que recuperó la inversión, o `null`) y `responsable` (quién registró la compra del lote) |
| `/lotes?periodo=` | Lo mismo más `recaudadoPeriodo` y `gananciaPeriodo`: lo que cada lote recaudó y ganó dentro del período |
| `/lotes/:id` | Detalle de un lote: todo lo anterior más `ventas[{fecha, codigoVenta, cantidad, importe, responsable}]` (de dónde salió lo recaudado y quién vendió) y `devoluciones[{fecha, cantidad, importe, responsable}]` (lo que se revirtió) |
| `/ventas` | `Venta[]` con `codigo`, `total`, `items[{devolubles}]`, `clienta`, `turno` ("Mañana", "Tarde" o "" en ventas anteriores), `pagado`, `saldo` (total − pagado), `pagos[{fecha, monto, medioPago, concepto, responsable}]`, `retiroPendiente`, `entregadaEn` (cuándo se entregó la bolsa, o `null`) y `envioId` (el envío al que pertenece, o `null`) |
| `/envios` | `Envio[]` (también los cancelados), del día más próximo al más lejano: ver "Envíos a domicilio" |
| `/devoluciones` | `Devolucion[]` (devoluciones y cambios) |
| `/historial` | `RegistroHistorial[]`, más reciente primero |
| `/categorias` `/talles` `/colores` | `ItemCatalogo[]` con `usos` (cuántos productos o variantes lo usan) |
| `/configuracion` | `{ stockMinimo, recargo, responsables[2] }` (solo con sesión; `responsables` son los nombres actuales, para el filtro del Historial) |
| `/dashboard` | `DatosDashboard` |
| `/reportes?periodo=` | `DatosReportes` (períodos: Este mes, Mes anterior, Últimos 3 meses, Este año). Indicadores: Ventas del período, Gasto en compras y encomiendas, Ganancia real estimada, Valor del inventario y Monto de envíos (solo informativo) |

## Escrituras
| Método y ruta | Cuerpo | Qué hace el back |
|---|---|---|
| `PUT /productos/:id` | nombre, codigo, categoria, descripcion | Edita datos del producto |
| `PUT /productos/:id/estado` | `{activo}` | Activa o desactiva |
| `PUT /productos/:id/foto` | multipart, campo `foto` (JPG/PNG/WebP, máx. 4 MB) | Sube o reemplaza la foto; devuelve el producto |
| `DELETE /productos/:id/foto` | — | Quita la foto; devuelve el producto |
| `GET /productos/:id/foto` | — | La imagen (404 si no tiene). El producto trae `foto`: la ruta con `?v=` (cambia al subir otra) o `null` |
| `DELETE /productos/:id` | — | Solo si el producto nunca tuvo compras; si tiene compras responde 400 y se usa Desactivar (borrarlo perdería el historial) |
| `PUT /productos/:id/variantes/:vid` | talle, color | Corrige talle o color; rechazar si la combinación ya existe |
| `DELETE /productos/:id/variantes/:vid` | — | Igual que el producto: solo si nunca tuvo compras |
| `POST /productos/:id/variantes/:vid/ajustes` | `AjusteStock` | Ver "Ajuste" |
| `PUT /precios` | `{cambios:[{productoId, precio}]}` | Guarda precios finales, anota en cada prenda quién y cuándo cambió el precio y registra "Precio" en el historial |
| `POST /compras` | `NuevaCompra` | Ver "Compra" |
| `DELETE /compras/:id` | — | Anula la compra: descuenta su stock y deja sus lotes fuera de las cuentas. **Solo si no se usó ninguna unidad** (todo el lote disponible y nada recaudado); si no, responde 400 |
| `POST /ventas` | `NuevaVenta` | Ver "Venta" |
| `PUT /ventas/:id` | `NuevaVenta` (reemplaza los datos editables) | Edita una venta confirmada sin eliminarla: ver "Edición de una venta" |
| `POST /ventas/:id/pagos` | `{monto, medioPago}` | Registra el pago del saldo (total o parcial). No puede superar lo que falta cobrar |
| `PUT /ventas/:id/retiro` | `{pendiente}` | `true` reserva la bolsa en el local (pide nombre de la clienta); `false` la marca como entregada y deja de figurar como pendiente |
| `DELETE /ventas/:id` | — | Anula: devuelve stock y revierte la recaudación de cada lote. La venta de un envío no se anula así (400): se cancela el envío |
| `POST /envios` | `NuevoEnvio` | Registra el envío y su venta: ver "Envíos a domicilio" |
| `PUT /envios/:id` | `{clienta, direccion, fecha, items, descuento, costoEnvio}` | Edita un envío pendiente; si cambia la fecha, la venta pasa a ese día. Los pagos no cambian |
| `POST /envios/:id/entrega` | `{medioPago?}` | Lo marca entregado y cobra todo el saldo de la venta con `medioPago` (obligatorio si hay saldo) |
| `POST /envios/:id/cancelacion` | `{motivo}` | Cancela un envío pendiente: anula su venta y guarda motivo y quién lo canceló |
| `POST /devoluciones` | `NuevaDevolucion` | Ver "Devolución" |
| `POST /cambios` | `NuevoCambio` | Ver "Cambio" |
| `DELETE /devoluciones/:id` | — | Anula la devolución o el cambio y revierte sus efectos |
| `POST/PUT/DELETE /proveedores[/:id]` | nombre, telefono, ciudad | CRUD (nombre único) |
| `POST/PUT/DELETE /categorias \| /talles \| /colores [/:id]` | nombre (+ hex en colores) | CRUD. Renombrar propaga a todo lo que lo usa. Eliminar solo si `usos = 0` |
| `PUT /configuracion` | `{stockMinimo, recargo}` | Guarda el stock mínimo y el recargo. Los nombres ya no se cambian acá (si llegan, se ignoran): cada persona cambia el suyo con `PUT /auth/yo` |

## Reglas de negocio (todas en el back)

**Compra** (`POST /compras`) — una transacción que:
1. Valida proveedor, fecha y que cada línea tenga cantidad y precio > 0.
2. Por cada línea busca el producto por nombre (sin distinguir mayúsculas ni tildes); si no existe lo crea con `categoria`, código automático y precio 0.
3. Busca o crea la variante (talle + color) y **suma la cantidad al stock**.
4. Crea **un lote por línea**. Reparte `envio + otrosGastos` según el peso de cada línea en el subtotal → `gastosAsignados` del lote.
5. Escribe `MovimientoStock` y `Registro` con el responsable (la persona logueada).

**Venta** (`POST /ventas`):
1. Valida stock por variante y que el descuento no supere el subtotal.
2. Toma las unidades de los **lotes más antiguos con stock** de esa variante (puede usar más de un lote), guardando de cuál salió cada unidad (`VentaItemLote`).
3. Atribuye a cada lote lo realmente cobrado (descuento repartido) y lo suma a `Lote.recaudado`; baja `Lote.quedan` y `Variante.stock`.
4. Escribe movimiento e historial.

`NuevaVenta` acepta además, todos opcionales: `clienta`, `turno` (`Mañana` o `Tarde`), `pagado` y `retiroPendiente`.
- **Fecha de la venta:** `fecha` (opcional, `"aaaa-mm-dd"`) permite cargar una venta de otro día, ya sea una que se olvidó o una vieja. Sin `fecha`, o si es hoy, queda el momento actual; otro día pasado queda al mediodía de ese día. No puede ser futura ni inexistente (400). Todo se cuenta con esa fecha: ganancia del mes, reportes, dashboard y el cobro inicial (pago o seña). Las ventas devuelven `fecha` (para mostrar; lleva el año si no es el actual) y `fechaISO` (`"aaaa-mm-dd"`, para el selector de fecha).
- **Señas:** `pagado` es lo que abona ahora; si se omite se cobra el total. Menos que el total es una **seña** y la venta queda con `saldo` pendiente (`total − pagado`). Cada cobro se guarda en `VentaPago` con su medio de pago, de modo que `pagado` es la suma de los pagos. `Reportes → medios de pago` suma lo efectivamente cobrado por medio.
- **Lotes y señas:** el stock se descuenta y lo vendido se atribuye al lote **por el total de la venta** al confirmarla, aunque quede saldo (la prenda ya está apartada). La ganancia del lote cuenta ese total desde la venta; si la clienta nunca retira ni paga, se elimina la venta y se revierte todo.
- **Retiros:** `retiroPendiente = true` marca que la prenda quedó en una bolsa a nombre de la clienta (con o sin saldo). Se desmarca al entregarla (`entregadaEn`). Una venta con saldo pendiente o reservada **exige** `clienta`.
- No se puede registrar una **devolución o cambio** de una venta con saldo pendiente: primero se cobra.

**Edición de una venta** (`PUT /ventas/:id`): mismo cuerpo que `POST /ventas` (los campos que no se envían vuelven a su valor por defecto).
- Si cambian las prendas, las cantidades o el descuento: se devuelven las unidades a sus lotes, se revierte lo recaudado y se vuelven a tomar (misma transacción). Las prendas que ya estaban conservan el precio al que se vendieron aunque el producto cambie de precio.
- Si la venta tiene o tuvo devoluciones o cambios, no se pueden modificar prendas ni descuento (sí clienta, turno, nota, medio de pago, retiro y pagos).
- `fecha` (si se envía) cambia el día de la venta y mueve con ella su cobro inicial; los cobros posteriores conservan su fecha. Si es el mismo día que ya tenía, no se toca la hora.
- `pagado` (si se envía) corrige lo cobrado: la diferencia queda como un pago de concepto `Ajuste`. No puede superar el nuevo total.

**Envíos a domicilio** (`/envios`): un envío es una venta que se lleva a la casa de la clienta, más su `direccion` y su `costoEnvio`.
- `NuevoEnvio` = `{clienta, direccion, fecha ("aaaa-mm-dd"), items[{varianteId, cantidad}], descuento, costoEnvio, pagado, medioPago}`. `clienta`, `direccion`, `fecha` y al menos una prenda son obligatorios.
- **Fecha:** la venta lleva la fecha del envío, que puede ser pasada (uno que se olvidó cargar) o **futura**. La venta cuenta ese día en todo: ventas del período, ganancia por lote, medios de pago, más vendidos y dashboard. Las ventas comunes siguen sin poder ser futuras.
- **Stock:** las prendas se descuentan al registrar el envío (como una venta), aunque sea para otro día.
- **Pagos:** `pagado` es lo que paga antes del envío (0, una seña o todo) con `medioPago`; ese pago queda con la fecha en que se hizo (hoy), no con la del envío. Al entregar se cobra todo el saldo de la venta con el medio que se elige; si no había pagado nada, el medio de la venta pasa a ser ese.
- **Costo del envío:** se le cobra a la clienta y se muestra (`totalAPagar = totalVenta + costoEnvio`, `aCobrar = saldo + costoEnvio` mientras está pendiente), pero **no se guarda como pago** ni suma a ventas, ganancia o gastos. Reportes lo muestra aparte como "Monto de envíos" (envíos no cancelados del período, por fecha del envío).
- **Estados:** `Pendiente` → `Entregado` (con `entregadoEn` y `entregadoPor`) o `Cancelado` (con `canceladoEn`, `canceladoPor` y `motivoCancelacion`). Solo se editan, entregan o cancelan los pendientes.
- **Cancelar** anula la venta (vuelve el stock, se revierte lo recaudado y lo cobrado) y la saca de ventas y reportes; el envío queda guardado como cancelado. La venta de un envío tampoco se puede reservar para retiro.
- Historial: registrar el envío deja un renglón "Venta" con el día del envío y la dirección; entregarlo y cancelarlo dejan renglones "Envío".

**Ganancia de un lote** = `max(0, recaudado − inversión)`; la inversión incluye mercadería + envío + otros gastos. Cada lote se calcula por separado. El Dashboard y Reportes usan este valor.

**Consulta de lotes** (todo se calcula al consultar, nada se guarda salvo `recuperadoEn`):
- `inversion = mayorista × cantidad + gastosAsignados`, `costoReal = mayorista + gastosAsignados / cantidad` y `ganancia = max(0, recaudado − inversion)`.
- `recuperadoEn` se completa una sola vez, cuando `recaudado ≥ inversion`. Si una devolución o una anulación hace que vuelva a quedar por debajo, vuelve a `null` hasta que se recupere de nuevo.
- **Por período** (`periodo=`): `gananciaPeriodo = ganancia acumulada al fin del período − ganancia acumulada al inicio`. Se arma sumando, por fecha, lo cobrado en `VentaItemLote` y restando lo revertido en `DevolucionLote`. Un lote que recupera su inversión a mitad de mes cuenta como ganancia del mes solo el excedente.
- `/reportes?periodo=` usa esta misma cuenta para la ganancia total y para las demás cifras del período.

**Devolución** (`POST /devoluciones`): valida `cantidad ≤ devolubles` del renglón de la venta. Revierte la recaudación en los lotes de origen. Si `destino = "Vuelve al inventario"` repone stock en esos lotes; si es "Queda fuera de stock (dañada)" no repone ni genera recaudación.

**Cambio** (`POST /cambios`): una unidad. Repone la prenda entregada y descuenta la nueva (con su lote más antiguo). `importe` = precio nuevo − **lo realmente cobrado** por la prenda entregada (con un descuento, puede diferir de la diferencia de precios de lista que muestra el front como provisional). No duplica la venta original.

**Ajuste** (`POST …/ajustes`): `cambio` con signo, motivo obligatorio (si es "Otro", descripción obligatoria), el stock resultante no puede ser negativo. Guarda cantidad anterior, modificada y resultante.

**Anulaciones**: marcar `anuladaEn`, revertir stock, lotes y recaudación, y registrar quién anuló.

## Implementado en `gestion-indumentaria-api`
- Todo lo de este documento está programado y probado (`npm test`: 130 pruebas con PostgreSQL real, incluidas dos ventas simultáneas sobre las últimas unidades y una prueba que compara la forma de cada respuesta con los ejemplos del front).
- Las operaciones que tocan stock, lotes o recaudación toman un bloqueo (`pg_advisory_xact_lock`) y corren de a una; es suficiente para dos personas.
- Una devolución elige los lotes en el orden en que salieron las unidades de esa venta; lo recaudado que se revierte es lo realmente cobrado (con el descuento ya repartido).
- Anular una venta no se permite si tiene devoluciones o cambios (se eliminan primero).

## Decisiones tomadas (revisables)
- Un ajuste que **suma** unidades, ¿a qué lote se asigna? Propuesta: al lote más reciente de esa variante. Un ajuste que **resta** toma del más antiguo.
- Al anular una venta, las unidades vuelven al **mismo lote** del que salieron (propuesta).
- Moneda: Decimal(12,2) en pesos; el front muestra sin decimales.
