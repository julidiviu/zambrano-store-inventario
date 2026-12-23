# SDD — Historial de ventas

**Estado:** implementado.  
**Ruta:** `/historial-ventas`.

## 1. Objetivo y alcance

Consultar las ventas registradas desde Nueva venta mediante filtros de fecha o búsqueda por cédula del cliente, con totales del filtro y detalle expandible por venta.

### Incluido

- Filtro rápido por pills **Hoy / Este mes / Año** (inicio del período hasta hoy en Bogotá) y rango manual **Desde / Hasta + Consultar**.
- Búsqueda por **cédula del cliente** (coincidencia parcial normalizada a dígitos) que trae todo el historial de la cédula e ignora las fechas.
- Cuatro tarjetas de resumen sobre todo el filtro activo: Registros, Total vendido, Ticket promedio y Descuentos.
- Tabla con Fecha, Factura, Cliente, Artículos, Método, Descuento y Total; carga de 30 ventas por lote con scroll infinito.
- Fila expandible con Productos, Resumen y cédula/teléfono del cliente.
- Enlace habilitado en la navegación, en Historial, con acento azul propio.

### Fuera de alcance

- Separados (tienen su propio módulo Historial de separados).
- Filtros por método de pago, nombre de cliente o número de factura.
- Ganancia, costo, sesión de caja, correo o dirección del cliente.
- Agrupación por día, edición, anulación, exportación o impresión de facturas.

## 2. Precondiciones

- El usuario accede a `/historial-ventas` desde la navegación.
- El módulo es de solo lectura (salvo la transición perezosa de separados, que aquí no aplica) y no exige caja abierta.
- No requiere migraciones: usa `ventas`, `detalle_ventas`, `productos`, `categorias_producto` y `clientes`.

## 3. Flujo funcional

1. La página lee `periodo`, `desde`, `hasta` y `cedula` de la URL y resuelve el filtro en el servidor (la cédula tiene prioridad sobre las fechas).
2. Calcula el resumen con una consulta agregada y carga las primeras 30 ventas con sus detalles.
3. Al llegar al final de la tabla, el cliente pide el siguiente lote a `GET /api/historial-ventas` usando un cursor por `(fecha, id)`.
4. Al expandir una venta se muestran sus productos y el resumen de pago; si el cliente tiene cédula o teléfono, se muestran encima del detalle.
5. Las pills y el formulario de fechas navegan a la URL correspondiente; la búsqueda por cédula muestra un aviso, deshabilita las fechas y ofrece **Quitar búsqueda** para volver al rango anterior.

## 4. Requisitos funcionales

- **RF-HV01:** encabezado «Historial de ventas» y subtítulo «Ventas registradas desde Nueva venta».
- **RF-HV02:** pills Hoy / Este mes / Año activas según `?periodo=`; por defecto abre en Este mes.
- **RF-HV03:** inputs Desde/Hasta + Consultar con `?desde=&hasta=`; un rango manual válido no marca ninguna pill.
- **RF-HV04:** campo «Cédula del cliente» con botón Buscar y envío con Enter; si no se ingresa al menos un dígito muestra «Ingresa al menos un dígito de la cédula.» y no navega.
- **RF-HV05:** con cédula activa se muestra el aviso «Mostrando todas las ventas de la cédula X · sin filtro de fechas», pills y fechas quedan deshabilitadas y aparece «Quitar búsqueda».
- **RF-HV06:** tarjetas Registros, Total vendido (resaltada), Ticket promedio y Descuentos calculadas sobre el filtro completo, no solo sobre las ventas cargadas.
- **RF-HV07:** tabla con columnas Fecha, Factura, Cliente, Artículos, Método, Descuento y Total; en móvil cada venta se muestra como tarjeta compacta.
- **RF-HV08:** la factura muestra `numero_documento` (`V-####`) bajo la columna «Factura»; un descuento en cero se muestra como «—».
- **RF-HV09:** scroll infinito con lotes de 30 ventas; al agotarse muestra «Fin del historial · N ventas» y, si falla un lote, un botón Reintentar.
- **RF-HV10:** fila expandible con Productos (nombre, código · categoría, cantidad × precio y subtotal) y Resumen (Subtotal, Descuento, Método de pago y Total); arriba, cédula y teléfono del cliente cuando existan.
- **RF-HV11:** estados vacíos propios para fechas y cédula, y alerta para rangos inválidos.

## 5. Reglas de negocio

### RN-HV01 — Resolución de fechas

- Las fechas se interpretan como días calendario en `America/Bogota`: el rango incluye desde las 00:00:00 del día `desde` hasta antes de las 00:00:00 del día siguiente a `hasta`.
- Hoy = hoy→hoy; Este mes = día 1 del mes actual→hoy; Año = 1 de enero del año actual→hoy.
- Un `periodo` inválido o ausente con fechas válidas usa las fechas; sin parámetros usa Este mes.
- Fechas con formato inválido muestran «Ingresa fechas válidas en "Desde" y "Hasta".»; `desde > hasta` muestra «La fecha "Desde" no puede ser posterior a la fecha "Hasta".». En ambos casos no se consulta ni se muestran tarjetas/tabla.

### RN-HV02 — Modo cédula

- La cédula se normaliza a dígitos (máximo 50) y se compara de forma parcial contra `clientes.cedula` normalizada, ignorando puntos, espacios y guiones.
- Mientras hay cédula activa, las fechas se ignoran: el resumen y la tabla cubren todo el historial de las ventas de cualquier cliente cuya cédula contenga esos dígitos.
- La URL conserva los parámetros de fecha vigentes (`periodo` o `desde`/`hasta`) junto a `cedula`; **Quitar búsqueda** vuelve exactamente a ese rango. Si las fechas conservadas eran inválidas, se vuelve a Este mes.
- Cambiar de cédula reemplaza la búsqueda; las ventas sin cliente o con cédula `NULL` nunca coinciden.

### RN-HV03 — Resumen y totales

- Registros = cantidad de ventas del filtro; Total vendido = suma de `ventas.total` (neto después de descuento); Descuentos = suma de `ventas.descuento`.
- Ticket promedio = Total vendido / Registros redondeado al entero más cercano (0 si no hay ventas).
- El resumen se recalcula al cambiar el filtro, no al hacer scroll.

### RN-HV04 — Orden, paginación y detalle

- Las ventas se ordenan por `fecha` descendente y `id` descendente; las líneas de detalle por `id` ascendente.
- Cada lote trae 30 ventas; si existen más se devuelve el cursor de la última venta cargada y el cliente pide el siguiente lote. El cursor es la pareja `(fecha, id)` de la última fila, de modo que ventas nuevas no duplican ni saltan filas ya mostradas.
- Artículos = suma de `detalle_ventas.cantidad` (cantidades, no productos distintos).
- Nombre, cédula, teléfono del cliente y nombre, código, categoría del producto se leen en vivo por join; solo `precio_unitario` y `costo_unitario` están congelados.
- `detalle_ventas.subtotal = cantidad × precio_unitario`; el descuento es de la venta completa y no se reparte por línea.

## 6. Modelo de datos utilizado

- `ventas`: `id`, `numero_documento`, `cliente_id`, `subtotal`, `descuento`, `total`, `metodo_pago`, `fecha`.
- `detalle_ventas`: `venta_id`, `producto_id`, `cantidad`, `precio_unitario`, `subtotal`.
- `clientes`: `id`, `cedula`, `nombre`, `telefono` (lectura).
- `productos` y `categorias_producto`: `nombre`, `codigo`, `categoria_id` (lectura).

No requiere migraciones. Se usan los índices existentes `ventas_fecha_idx`, `ventas_cliente_id_idx` y `detalle_ventas_venta_id_idx`.

## 7. Diseño técnico y trazabilidad

- `src/app/historial-ventas/page.tsx`: Server Component dinámico (`connection()`), resuelve filtro, resumen y primer lote.
- `src/app/historial-ventas/loading.tsx`: esqueleto de carga.
- `src/app/api/historial-ventas/route.ts`: `GET` de paginación; valida filtros (`cedula` o `desde`/`hasta`) y cursor; responde 400 si son inválidos y 500 si falla la consulta.
- `src/lib/historial-ventas.ts`: tipos, períodos, normalización de cédula, ticket promedio y formato de fecha (apto para cliente).
- `src/lib/historial-ventas-datos.ts`: `obtenerResumenHistorialVentas` y `obtenerVentasHistorial` (Drizzle, sin transacciones por ser solo lectura).
- `src/components/historial-ventas/`: `FiltrosHistorial` (cliente), `ResumenHistorial` y `TablaHistorial` (cliente, `IntersectionObserver` + `fetch`).
- `src/components/layout/navegacion.tsx` y `modulos.ts`: módulo «Historial de ventas» habilitado en `/historial-ventas`.

## 8. Errores y mensajes

- Sin dígitos en la cédula: «Ingresa al menos un dígito de la cédula.».
- Fechas con formato inválido: «Ingresa fechas válidas en "Desde" y "Hasta".».
- Rango invertido: «La fecha "Desde" no puede ser posterior a la fecha "Hasta".».
- Fallo al cargar un lote: «No se pudieron cargar más ventas. Intenta de nuevo.» con botón Reintentar.
- API con filtros o cursor inválidos: HTTP 400 (`Los filtros de la consulta no son válidos.`, `El cursor de paginación no es válido.`); fallo de base de datos: HTTP 500 (`No se pudieron cargar las ventas.`).
- Estados vacíos: «No hay ventas registradas en este rango de fechas.» y «No hay ventas registradas para clientes con esa cédula.».

## 9. Criterios de aceptación

- Al abrir sin parámetros muestra Este mes activo, fechas del día 1 a hoy y las 4 tarjetas correctas.
- Con más de 30 ventas en el filtro, la página carga 30 y el scroll agrega lotes de 30 sin duplicar facturas hasta mostrar «Fin del historial».
- Las tarjetas no cambian al hacer scroll y coinciden con `COUNT`, `SUM(total)`, `SUM(descuento)` y el promedio redondeado en base de datos.
- Cambiar entre Hoy, Este mes, Año y un rango manual actualiza URL, pills, tarjetas y tabla.
- Buscar «1.020.345.678» normaliza a `cedula=1020345678`, ignora las fechas, muestra el aviso, deshabilita fechas/pills y **Quitar búsqueda** restaura el rango anterior.
- La búsqueda parcial «1020» trae ventas de todos los clientes cuya cédula contiene esos dígitos.
- Expandir una venta muestra productos y resumen correctos; si hay cliente muestra cédula y teléfono.
- Un rango invertido o con fechas inválidas muestra la alerta y no consulta.
- Funciona en modo claro/oscuro y en móvil sin desbordamiento horizontal.

## 10. Limitaciones conocidas y evolución prevista

- Los datos del cliente y del producto se leen en vivo: editar un cliente en `/clientes` cambia el nombre, la cédula y el teléfono que muestran las ventas antiguas, y cambiar su cédula cambia qué búsquedas las encuentran. Congelarlos exigiría agregar columnas a `ventas` y `detalle_ventas`.
- La búsqueda normalizada por cédula usa `regexp_replace` y no aprovecha índice; es suficiente para el volumen local de ventas.
- Una venta registrada mientras se hace scroll no aparece hasta recargar; el resumen corresponde al momento de cargar la página.
- Cada lote incluye los detalles de sus 30 ventas para que expandir sea instantáneo; si una venta tuviera cientos de líneas, convendría cargar el detalle al expandir.
- El ticket promedio se redondea al peso entero y no descuenta costos (no muestra ganancia).
- La paginación no permite volver a lotes anteriores sin recargar: al cambiar de filtro la tabla vuelve a empezar.
