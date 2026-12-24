# SDD — Historial de separados

**Estado:** implementado.  
**Ruta:** `/historial-separados` (API de paginación: `GET /api/historial-separados`).

## 1. Objetivo y alcance

Consultar separados con filtros de fecha, cliente y estado; ver sus abonos, saldo y vencimiento; registrar abonos #2 y #3, pagar el saldo total y anular separados con devolución de stock.

### Incluido

- Filtros de fecha **Hoy / Este mes / Año** (día 1 → hoy en Bogotá, por defecto Este mes) o rango **Desde / Hasta + Consultar**, siempre sobre `fecha_creacion`.
- Búsqueda de cliente por **nombre, cédula o teléfono** (parcial); funciona como la búsqueda por cédula de Historial de ventas: ignora y deshabilita las fechas, pero mantiene activos los estados.
- Filtros de estado **Todos / Pendientes / Pagados / Vencidos / Anulados**, combinables con fechas (sin búsqueda de cliente) o con la búsqueda de cliente.
- Tarjetas sobre todo el filtro: Registros, Saldo por cobrar, Abonos recibidos y Vencidos.
- Tabla paginada de 30 en 30 con Fecha, Factura, Cliente, Productos, Total, Abonado, Saldo, Vence y Estado.
- Fila expandible con cliente, productos, historial de abonos, resumen y panel de acciones.
- Registro de abono #2, pago total (#2 o #3), abono #3 obligatoriamente por el saldo completo y anulación con devolución de stock.
- Transición perezosa de `PENDIENTE` a `VENCIDO` al consultar o mutar.
- Enlace habilitado en la navegación, en Historial.

### Fuera de alcance

- Impresión, exportación, edición de productos o cliente desde el detalle.
- Reembolso automático de dinero al anular.
- Creación de separados (vive en `/separados`) o registro de gastos (vive en `/gastos`).
- Búsqueda por número de factura.

## 2. Precondiciones

- El usuario accede desde la navegación; el módulo no maneja usuarios ni roles.
- Consultar no exige caja abierta. Registrar abonos, pagar saldo total y anular sí la exigen (se valida en servidor).
- No requiere migraciones: usa `separados`, `detalle_separados`, `abonos_separado`, `productos`, `categorias_producto`, `clientes`, `sesiones_caja` y `gastos` (solo lectura para mostrar enlaces/avisos).

## 3. Flujo funcional

1. La página lee `periodo`, `desde`, `hasta`, `q` y `estado` de la URL, resuelve el rango en Bogotá y determina si está en modo cliente.
2. Ejecuta `marcarSeparadosVencidos()`: los `PENDIENTE` con `fecha_vencimiento < now()` pasan a `VENCIDO` sin tocar stock.
3. Calcula el resumen sobre todo el filtro, carga las primeras 30 filas con sus productos y abonos, y consulta si hay caja abierta.
4. Al llegar al final de la tabla, el cliente pide el siguiente lote a `GET /api/historial-separados` con cursor `(fecha_creacion, id)`.
5. Al expandir una fila se muestra el detalle. Si el separado está `PENDIENTE` o `VENCIDO`, aparece el panel de acciones; `PAGADO` y `ANULADO` muestran un aviso y no ofrecen acciones.
6. Tras una acción exitosa, el servidor devuelve el separado actualizado, el cliente actualiza la fila, refresca las tarjetas y conserva la fila abierta. Si la fila deja de cumplir el filtro de estado activo, se quita y se recarga la primera página.

## 4. Requisitos funcionales

- **RF-HS01:** encabezado «Historial de separados» y subtítulo «Abonos, saldos y vencimientos».
- **RF-HS02:** pills de fecha con `?periodo=` y rango manual con `?desde=&hasta=`; por defecto Este mes.
- **RF-HS03:** búsqueda por nombre, cédula o teléfono parcial con botón Buscar y Enter; al activarse, fechas y pills quedan deshabilitadas con aviso y aparece **Quitar búsqueda**.
- **RF-HS04:** los estados permanecen activos durante la búsqueda de cliente y se conservan al quitar la búsqueda; las fechas conservadas se restauran al salir del modo cliente.
- **RF-HS05:** tarjetas Registros, Saldo por cobrar, Abonos recibidos y Vencidos calculadas sobre todo el filtro, no solo sobre lo cargado.
- **RF-HS06:** tabla con las nueve columnas solicitadas; en pantallas menores a `xl` cada separado se muestra como tarjeta compacta; el encabezado de tabla solo se muestra desde `xl`.
- **RF-HS07:** la columna Productos muestra el primer producto y `+N` productos adicionales, con el listado completo en el detalle.
- **RF-HS08:** scroll infinito de 30 en 30, Reintentar ante error y «Fin del historial · N separados» al agotar.
- **RF-HS09:** fila expandible con cabecera (`SEP-####`, fecha y `N de 3 abonos`), Cliente (cédula, nombre, teléfono, dirección y correo), Productos, Historial de abonos, Resumen y acciones.
- **RF-HS10:** en el panel de acciones, con 1 abono se ofrece monto + método + **Registrar abono** y **Pagar saldo total**; con 2 abonos se oculta el monto parcial y solo se ofrece **Pagar saldo total**.
- **RF-HS11:** cada acción de dinero o anulación abre un diálogo de confirmación con Volver/Confirmar; los errores se muestran dentro del diálogo y no cierran la fila.
- **RF-HS12:** al anular se advierte que el stock vuelve y que no hay reembolso automático; se indica registrar un gasto `Devoluciones` si el usuario decide devolver dinero.
- **RF-HS13:** con caja cerrada se muestra un aviso con enlace a Caja y se deshabilitan los botones de abono, pago total y anulación.

## 5. Reglas de negocio

### RN-HS01 — Filtros de fecha y estado

- Las fechas se interpretan como días calendario en `America/Bogota` sobre `separados.fecha_creacion`: desde las 00:00 del día `desde` hasta antes de las 00:00 del día siguiente a `hasta`.
- Sin búsqueda de cliente, el estado se combina con el rango de fechas (intersección).
- Un rango inválido o invertido muestra el mismo estilo de alerta de Historial de ventas y no consulta datos.
- `estado` inválido en la URL se trata como Todos.

### RN-HS02 — Modo cliente

- La búsqueda compara de forma parcial e insensible a mayúsculas contra nombre, cédula y teléfono; si el texto contiene dígitos, también compara cédula y teléfono normalizados a dígitos.
- En modo cliente se ignoran las fechas por completo: el resumen y la lista cubren todo el historial del cliente que coincida, y el estado seleccionado sí aplica.
- La URL conserva los parámetros de fecha vigentes junto a `q`; **Quitar búsqueda** vuelve a ese rango conservando el estado. Si las fechas conservadas eran inválidas, se vuelve a Este mes.
- Si el texto de búsqueda está vacío, se vuelve al modo de fechas.

### RN-HS03 — Vencimiento perezoso

- Al consultar la página o la API, todo separado `PENDIENTE` con `fecha_vencimiento < now()` se actualiza a `VENCIDO`; el stock no cambia.
- Un separado vencido sigue admitiendo abonos parciales o pago total con caja abierta.
- Al registrar un abono sobre un `PENDIENTE` cuyo vencimiento ya pasó dentro de la misma transacción, el resultado parcial queda `VENCIDO`; si el pago salda todo, queda `PAGADO`.

### RN-HS04 — Resumen

- **Registros:** cantidad de separados del filtro (incluye todos los estados).
- **Saldo por cobrar:** suma de `saldo_pendiente` de los separados del filtro excluyendo `ANULADO` (un saldo legado en un anulado no se cuenta).
- **Abonos recibidos:** suma de todos los montos de `abonos_separado` de los separados del filtro, incluidos los anulados y sin importar la fecha del abono.
- **Vencidos:** cantidad de separados del filtro en estado `VENCIDO`.

### RN-HS05 — Orden, paginación y detalle

- Orden por `fecha_creacion` descendente e `id` descendente; líneas de producto por `detalle_separados.id` ascendente y abonos por `numero_abono` ascendente.
- Lotes de 30 con cursor `(fecha_creacion, id)`; el cursor no se invalida por abonos ni anulaciones porque no cambia la fecha de creación.
- El detalle muestra nombre, código y categoría actuales del producto y datos actuales del cliente; precios unitarios, costos, subtotales, totales y montos de abonos son los congelados/registrados.
- Para un anulado, Saldo y Vence se muestran como «—»; Abonado conserva el histórico.

### RN-HS06 — Registro de abonos

- Requiere caja abierta; se bloquea la sesión `ABIERTA` con `FOR UPDATE` y luego el separado con `FOR UPDATE` antes de leer o escribir.
- Solo se admite sobre `PENDIENTE` o `VENCIDO` con saldo mayor a 0. `PAGADO` y `ANULADO` se rechazan.
- El monto es entero, mayor a 0 y menor o igual al saldo. El número de abono es el siguiente al máximo existente y no puede superar 3.
- El abono #3 debe ser exactamente igual al saldo pendiente. Un abono que iguala el saldo marca el separado `PAGADO` y deja saldo 0; uno parcial mantiene `PENDIENTE` o `VENCIDO`.
- El abono se inserta con `sesion_caja_id` de la caja abierta, método de pago elegido y `saldo_restante`; no modifica stock. Caja lo suma automáticamente por ser un ingreso de su sesión.
- **Pagar saldo total** usa la misma rutina, calculando el monto como el saldo real dentro de la transacción, con el método elegido.

### RN-HS07 — Concurrencia y doble envío

- El cliente envía `abonoEsperado` (siguiente número) y `saldoEsperado`; el servidor los compara con el estado bloqueado y rechaza si cambiaron, por ejemplo por otra pestaña o por un doble envío.
- El botón de confirmación se bloquea con una guardia síncrona mientras la acción está pendiente.
- No existe clave de idempotencia independiente (ver limitaciones): la protección se basa en la guardia local, el bloqueo de filas y la verificación de estado esperado.

### RN-HS08 — Anulación

- Requiere caja abierta y se permite solo desde `PENDIENTE` o `VENCIDO`; `PAGADO` y `ANULADO` se rechazan.
- En la misma transacción: bloquea sesión y separado, valida `abonoEsperado`/`saldoEsperado`, marca `ANULADO` con saldo 0 y suma al stock las cantidades agrupadas por producto de `detalle_separados`.
- Devuelve el stock exactamente una vez; una segunda anulación se rechaza por estado.
- Los abonos previos se conservan y siguen apareciendo en el historial y en «Abonos recibidos».
- No crea gastos, no descuenta dinero de la caja y no reembolsa nada automáticamente. Si el usuario decide devolver dinero, lo registra manualmente en Gastos con categoría `Devoluciones` y el método correspondiente.

## 6. Modelo de datos utilizado

| Tabla | Uso |
|---|---|
| `separados` | Cabecera, filtro por `fecha_creacion`/`estado`, saldo, vencimiento y bloqueo. |
| `detalle_separados` | Productos, cantidades y precios congelados; origen de la devolución de stock. |
| `abonos_separado` | Historial de abonos, suma de abonado, sesión de caja y método. |
| `clientes` | Nombre, cédula, teléfono, correo y dirección actuales; búsqueda. |
| `productos` / `categorias_producto` | Nombre, código, categoría y stock actual. |
| `sesiones_caja` | Validación y bloqueo de la caja abierta. |
| `gastos` | Solo lectura indirecta: el reembolso manual se registra desde Gastos. |

## 7. Diseño técnico y trazabilidad

- **Lógica pura:** `src/lib/historial.ts` (periodos, rangos y tamaño de lote compartidos con Historial de ventas) y `src/lib/historial-separados.ts` (tipos, estados, filtros y textos de vencimiento).
- **Datos:** `src/lib/historial-separados-datos.ts` — transición perezosa, resumen, listado hidratado, consulta por id y paginación.
- **API:** `src/app/api/historial-separados/route.ts` — valida filtros, estado y cursor; ejecuta la transición perezosa y devuelve el lote.
- **Acciones:** `src/app/historial-separados/actions.ts` — `registrarAbonoSeparado`, `pagarSaldoSeparado`, `anularSeparado`, con Zod, transacciones y revalidación de `/historial-separados`, `/separados`, `/caja`, `/inventario`, `/consulta-precios` y `/`.
- **Página:** `src/app/historial-separados/page.tsx` y `loading.tsx`.
- **Componentes:** `src/components/historial-separados/` — `FiltrosSeparados`, `ResumenSeparados`, `TablaSeparados`, `DetalleSeparado`, `AccionesSeparado` y `EstadoSeparadoBadge`.
- **Reutilización:** `formatearCOP`, helpers de fechas de Bogotá, `Badge`, `EstadoVacio`, `SelectorMetodoPago`, patrón de paginación con `IntersectionObserver` y extracción de periodos/rangos a `historial.ts`.
- **Navegación:** `href` en `navegacion.tsx` y ruta en `modulos.ts`.

## 8. Errores y mensajes

- Rango inválido: «Ingresa fechas válidas en "Desde" y "Hasta".» / «La fecha "Desde" no puede ser posterior a la fecha "Hasta".».
- Monto vacío: «Ingresa un monto mayor a 0.».
- Monto mayor al saldo: «El abono no puede superar el saldo pendiente de $ …».
- Tercer abono parcial: «El tercer abono debe saldar la totalidad del saldo pendiente.».
- Caja cerrada al abonar: «La caja está cerrada. Ábrela desde Caja para registrar abonos.».
- Caja cerrada al anular: «La caja está cerrada. Ábrela desde Caja para poder anular separados.».
- Estado cambiado: «El separado cambió desde que abriste el detalle. Recarga la página e intenta de nuevo.».
- Separado pagado/anulado: «Este separado ya está pagado.» / «Este separado está anulado y no admite abonos.».
- Anular pagado: «Un separado pagado no se puede anular.»; ya anulado: «Este separado ya está anulado.».
- Fallos inesperados de BD: mensaje genérico «No se pudo registrar el abono. Intenta de nuevo.» o «No se pudo anular el separado. Intenta de nuevo.».

## 9. Criterios de aceptación

- [x] **CA-HS01:** la página carga por defecto en Este mes con tarjetas y filas correctas frente a la base de datos.
- [x] **CA-HS02:** Hoy/Este mes/Año, rango manual, rango inválido y filtros de estado conservan los demás parámetros y calculan el resumen sobre el filtro completo.
- [x] **CA-HS03:** la búsqueda por nombre, cédula o teléfono ignora fechas, conserva estados, deshabilita fechas y **Quitar búsqueda** restaura el rango.
- [x] **CA-HS04:** un cliente con 35 separados pagina 30 + 5 con scroll y muestra el fin del historial.
- [x] **CA-HS05:** consultar marca `VENCIDO` sin modificar stock; un vencido admite abonos parciales y pago total.
- [x] **CA-HS06:** el abono #2 parcial actualiza saldo, resumen, historial, Caja y BD sin tocar stock; el #3 exige saldo completo y deja `PAGADO`.
- [x] **CA-HS07:** con dos abonos no se ofrece monto parcial y solo queda pagar el saldo total.
- [x] **CA-HS08:** un abono rechazado con caja cerrada no altera BD y mantiene el diálogo con el error.
- [x] **CA-HS09:** anular desde `PENDIENTE` o `VENCIDO` devuelve el stock exacto una vez, conserva abonos, no crea gastos, no cambia Caja y saca la fila del filtro de estado si deja de cumplirlo.
- [x] **CA-HS10:** un anulado legado con saldo distinto de cero no suma en Saldo por cobrar y muestra «—».
- [x] **CA-HS11:** la interfaz funciona en claro/oscuro y escritorio/móvil sin desbordamiento horizontal.
- [x] **CA-HS12:** Historial de ventas sigue cargando tras extraer los helpers compartidos.

Verificación realizada: `npm run lint`, `npx tsc --noEmit`, `npm run build` y 162 comprobaciones E2E de Chrome headless sobre una base temporal, con validación directa en PostgreSQL de stock, abonos, gastos y totales de Caja.

## 10. Limitaciones conocidas y evolución

- No hay clave de idempotencia independiente; un reenvío fuera de la guardia local y de la verificación de estado esperado podría duplicar un abono. Agregar idempotencia si se usa con más de un equipo o conexión inestable.
- Consultar o pagar mientras otra pestaña modifica el separado produce un error de estado cambiado; el usuario debe recargar la página.
- El detalle muestra nombre/categoría actuales de productos y datos actuales del cliente; solo los valores monetarios y cantidades quedan congelados.
- La búsqueda de cliente no es por número de factura ni por coincidencia difusa de nombres con errores de escritura.
- No se imprimen tirillas ni comprobantes de abono o anulación.
- El reembolso manual no queda vinculado técnicamente al separado; es un gasto independiente de categoría `Devoluciones`.
