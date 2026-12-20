# SDD — Nueva venta y cobro

**Estado:** implementado.  
**Ruta:** `/nueva-venta`.  
**Dependencia principal:** [Caja](./caja.md) debe tener una sesión `ABIERTA`.

## 1. Objetivo y alcance

Permitir que el cajero arme una venta con productos del catálogo, aplique un descuento global opcional, asocie un cliente si lo desea, elija un único método de pago y confirme el cobro mediante un popup de resumen. Al confirmar, el sistema registra la venta, su detalle, actualiza el cliente si aplica, descuenta stock y deja la operación reflejada en Caja e Inicio.

### Incluido

- Catálogo con búsqueda por nombre/código y filtro por categoría.
- Carrito con cantidades limitadas por el stock mostrado.
- Cliente opcional con autocompletado por cédula.
- Descuento global sobre la venta.
- Un método de pago por venta.
- Popup de confirmación con resumen corto y botones **Volver** / **Confirmar cobro**.
- Server Action transaccional `registrarVenta`.
- Actualización de stock, Caja e Inicio.
- Aviso de venta registrada y limpieza del formulario.
- Borrador persistente en `localStorage` entre navegaciones y recargas, hasta completar o pulsar **Limpiar**.
- Carrito con scroll interno en escritorio para no recorrer toda la página.

### Fuera de alcance por ahora

- Impresión de tirilla o comprobante.
- Historial de ventas como módulo de consulta.
- Devoluciones o anulaciones de venta.
- Pagos mixtos.
- Reserva de stock al abrir el popup.
- Idempotencia en servidor (ver RN-V11).
- Edición de precios desde esta pantalla.

## 2. Actores y precondiciones

- **Actor:** cajero que opera el sistema local.
- La caja debe estar **abierta** para agregar productos, abrir el popup y confirmar el cobro.
- Solo se muestran productos con `activo = true`.
- Los productos con stock `0` se muestran agotados y no se pueden agregar.
- La venta siempre queda vinculada a la sesión de caja abierta al momento de confirmar.

## 3. Flujo funcional

1. El cajero entra a **Nueva venta**. Si la caja está cerrada, se muestra un aviso con enlace al módulo Caja y las acciones de venta están bloqueadas.
2. Busca o filtra productos y los agrega al carrito. La cantidad no puede superar el stock mostrado.
3. Opcionalmente escribe la cédula del cliente:
   - Si existe, se autocompletan nombre y teléfono.
   - Si no existe, se indica “Nuevo cliente” y se habilitan nombre y teléfono.
4. Si lo necesita, escribe un descuento global en pesos.
5. Selecciona un método de pago: Efectivo, Tarjeta, Nequi, Daviplata o Transferencia.
6. Pulsa **Cobrar**. No se registra nada todavía: se abre el popup **Confirmar cobro**.
7. El popup muestra:
   - Cliente (“Consumidor final” o nombre y cédula).
   - Método de pago.
   - Líneas del carrito: cantidad, producto y subtotal de la línea.
   - Subtotal, descuento y total.
   - Aviso de que el stock se descuenta al confirmar.
8. El cajero elige:
   - **Volver:** cierra el popup sin modificar carrito, stock ni caja.
   - **Confirmar cobro:** ejecuta `registrarVenta`. Ambos botones se deshabilitan mientras procesa.
9. Si la venta se rechaza, el error aparece dentro del popup y el carrito se conserva para corregirlo.
10. Si la venta se registra, el popup se cierra, se muestra “Venta V-#### registrada. Total cobrado: $ …”, se limpia el formulario, se refresca el catálogo y se actualizan Caja e Inicio.

## 4. Requisitos funcionales

- **RF-V01:** mostrar catálogo activo con búsqueda y filtro por categoría.
- **RF-V02:** permitir agregar, aumentar, disminuir y quitar productos del carrito.
- **RF-V03:** limitar la cantidad del carrito al stock conocido del producto.
- **RF-V04:** autocompletar cliente por cédula y permitir registrarlo si no existe.
- **RF-V05:** permitir descuento global y un solo método de pago.
- **RF-V06:** mantener **Cobrar** deshabilitado si no hay caja abierta, carrito vacío, cliente incompleto o descuento inválido.
- **RF-V07:** al pulsar **Cobrar**, abrir un popup modal con resumen y confirmación explícita.
- **RF-V08:** **Volver** cierra el popup sin efectos secundarios.
- **RF-V09:** **Confirmar cobro** registra la venta una sola vez desde la interfaz y deshabilita las acciones mientras procesa.
- **RF-V10:** mostrar errores del servidor dentro del popup sin borrar el carrito.
- **RF-V11:** al finalizar correctamente, mostrar número y total, limpiar el formulario y refrescar existencias.
- **RF-V12:** reflejar la venta en Caja como efectivo o digital y en los totales de Inicio.
- **RF-V13:** conservar el borrador de la venta en `localStorage` al navegar a otro módulo o recargar, restaurando productos, cliente, descuento y método sin sobrescribir campos editados.
- **RF-V14:** en escritorio, el carrito tiene scroll propio cuando excede el alto de la ventana; en móvil usa el scroll normal de la página.

## 5. Reglas de negocio

### RN-V01 — Caja abierta obligatoria

Toda venta exige una sesión de caja en estado `ABIERTA`. La acción bloquea la sesión dentro de la transacción y guarda su `id` en `ventas.sesion_caja_id`. Si la caja se cerró desde otra pestaña antes de confirmar, la venta se rechaza.

### RN-V02 — Stock real y no negativo

El stock mostrado en pantalla es informativo. Al confirmar, el servidor lee el stock actual, bloquea los productos y rechaza la venta completa si algún producto está inactivo o no alcanza la cantidad. El stock solo se descuenta al confirmar el cobro; abrir el popup no reserva ni descuenta unidades.

### RN-V03 — Precios y costos congelados

El cliente envía únicamente `productoId` y `cantidad`. El servidor lee `precio_venta` y `costo` desde `productos`:

- `detalle_ventas.subtotal = cantidad × precio_unitario`.
- `detalle_ventas.precio_unitario` y `costo_unitario` guardan la copia del momento de la venta.
- Los precios y costos históricos no cambian si el producto se actualiza después.

### RN-V04 — Descuento global

El descuento es un entero en COP, mayor o igual a cero y menor o igual al subtotal. Se aplica a la venta completa, no por línea:

- `ventas.subtotal` = suma de subtotales de las líneas.
- `ventas.descuento` = descuento global.
- `ventas.total = subtotal − descuento`.

El descuento no se distribuye en `detalle_ventas`; cada línea conserva su subtotal bruto.

### RN-V05 — Un solo método de pago

Se permite exactamente un método por venta: `EFECTIVO`, `TARJETA`, `NEQUI`, `DAVIPLATA` o `TRANSFERENCIA`.

Para [Caja](./caja.md):

- `EFECTIVO` suma a **Caja efectivo**.
- `TARJETA`, `NEQUI`, `DAVIPLATA` y `TRANSFERENCIA` suman a **Caja digital**.

### RN-V06 — Cliente opcional

- Si cédula, nombre y teléfono están vacíos, la venta queda con `cliente_id = NULL` (consumidor final).
- Si se escribe cédula, nombre y teléfono son obligatorios.
- No se permiten nombre o teléfono sin cédula.
- La búsqueda y el alta/actualización se hacen por cédula.
- Si el cliente existe, se actualizan nombre y teléfono; **correo y dirección se conservan**.
- La operación usa inserción con conflicto sobre `clientes.cedula`, dentro de la misma transacción.

### RN-V07 — Consecutivo de venta

El número se genera con la secuencia global `ventas_numero_seq` y se muestra como `V-####` (por ejemplo `V-0001`). Los números nunca se reutilizan; si una transacción falla pueden quedar huecos.

### RN-V08 — Atomicidad

La venta, el detalle, el cliente y el descuento de stock se confirman en una sola transacción:

1. Bloquear la sesión de caja abierta.
2. Bloquear los productos solicitados (ordenados por id).
3. Validar existencia, estado activo, stock, subtotal, descuento y total.
4. Crear o actualizar el cliente.
5. Descontar stock con actualización condicional (`stock >= cantidad`).
6. Insertar `ventas`.
7. Insertar `detalle_ventas`.

Si cualquier paso falla, se revierte todo. No existe descuento parcial de stock ni venta sin detalle.

### RN-V09 — Concurrencia

El bloqueo de sesión y productos más la actualización condicional de stock evitan vender la misma unidad dos veces. Si dos pestañas intentan vender la última unidad:

- La primera confirma.
- La segunda recibe un error de stock y no crea venta ni descuenta stock.

El servidor siempre recalcula totales; no confía en el resumen visual del popup.

### RN-V10 — Formato de datos

- Montos en COP como enteros no negativos.
- Límite de entero de base de datos: `2.147.483.647`.
- Un máximo de 200 productos distintos por venta; no se permiten productos repetidos en la misma solicitud.
- Los precios, costos y totales deben caber en el rango entero.
- Fechas en `timestamptz`; la presentación usa `America/Bogota`.

### RN-V11 — Protección contra doble cobro

La interfaz usa una guardia local (`cobrandoRef`) y deshabilita **Confirmar cobro** mientras procesa. No existe clave de idempotencia en servidor:

> `shortcut:` un reenvío manual de la misma venta (por ejemplo, repetir la petición fuera de la interfaz o una conexión inestable) se registraría como una venta nueva. Agregar idempotencia en servidor si el sistema se usa con más de un equipo o conexión inestable.

### RN-V12 — Comportamiento del popup

- Usa `<dialog>` nativo con `showModal()`.
- **Volver**, Escape y clic en el fondo cierran sin vender, salvo mientras el cobro está en proceso.
- Mientras procesa, ambos botones están deshabilitados y no se puede cerrar por Escape ni por el fondo.
- Los errores se muestran dentro del popup y el carrito permanece intacto.
- Al confirmar con éxito, el popup se cierra y se muestra el aviso de venta registrada.

### RN-V13 — Borrador persistente

- El borrador se guarda en `localStorage` con la clave `borrador-nueva-venta`.
- Incluye productos con cantidades (snapshot del producto), cédula, nombre, teléfono, descuento, método de pago y el estado de cliente encontrado. No guarda el popup ni estados de carga.
- Al montar la pantalla se restaura después de la hidratación del cliente. Si el borrador ya tiene datos de cliente, no se vuelve a consultar la cédula ni se sobrescriben nombre o teléfono; la consulta solo se repite si el usuario cambia la cédula.
- Cada cambio guarda el borrador. Al pulsar **Limpiar** o al registrar correctamente la venta, el borrador vuelve al estado inicial y se elimina la clave.
- Si `localStorage` falla o el contenido es inválido, se ignora y el formulario funciona en memoria.
- La página y el snapshot pueden quedar desactualizados (precio/stock) mientras el borrador esté guardado; el servidor siempre recalcula y valida al confirmar.
- Al compartirse `localStorage` entre pestañas del navegador, dos pestañas con el mismo módulo comparten borrador y gana el último guardado.

### RN-V14 — Scroll del carrito

- En escritorio (`lg` en adelante) el panel del carrito es `sticky` con `top: 1.5rem`, altura máxima `calc(100dvh - 9rem)` (reserva el encabezado de la página para caber en la ventana desde la carga inicial), `overflow-y: auto` y `overscroll-contain`.
- La rueda sobre el panel desplaza solo el carrito y permite alcanzar **Cobrar** sin recorrer el catálogo.
- En pantallas menores a `lg` no se aplica altura máxima ni scroll interno: la página se desplaza normalmente.

## 6. Modelo de datos utilizado

| Tabla | Uso |
|---|---|
| `sesiones_caja` | Se lee y bloquea la sesión `ABIERTA`; su id queda en la venta. |
| `productos` | Precio, costo, stock, estado activo. Se descuenta `stock`. |
| `clientes` | Alta/actualización por cédula; nombre y teléfono se actualizan, correo y dirección se conservan. |
| `ventas` | Cabecera: `numero_documento`, `sesion_caja_id`, `cliente_id`, `subtotal`, `descuento`, `total`, `metodo_pago`, `fecha`. |
| `detalle_ventas` | Líneas: producto, cantidad, `precio_unitario`, `costo_unitario`, subtotal. |

Restricciones relevantes de base:

- `ventas.total = subtotal − descuento`.
- `0 <= descuento <= subtotal`.
- Stock, precio, costo y subtotales no negativos.
- `detalle_ventas.subtotal = cantidad × precio_unitario`.
- Métodos de pago y cantidades válidos.
- FKs con `ON DELETE RESTRICT`; ventas y detalles no se borran físicamente.

## 7. Diseño técnico y trazabilidad

| Archivo | Responsabilidad |
|---|---|
| `src/components/nueva-venta/NuevaVenta.tsx` | Estado del carrito, cliente, descuento, método de pago, popup de confirmación y avisos; usa catálogo y controles compartidos. |
| `src/components/catalogo/CatalogoProductos.tsx` | Catálogo compartido con búsqueda, filtros, grilla y estados. |
| `src/components/venta/` | Lista del carrito, selector de método de pago, campo de descuento y estilos compartidos con Separados. |
| `src/components/venta/useBorrador.ts` | Hook compartido que hidrata y guarda el borrador en `localStorage`. |
| `src/components/venta/borradores.ts` | Esquemas Zod del borrador de venta y separado. |
| `src/app/nueva-venta/actions.ts` | Server Action `registrarVenta` con validación Zod y transacción. |
| `src/app/nueva-venta/page.tsx` | Carga inicial de categorías, productos y estado de caja. |
| `src/lib/productos.ts` | Consulta del catálogo activo. |
| `src/lib/caja.ts` | Cálculo de totales de caja usados por Caja e Inicio. |
| `src/app/api/productos/route.ts` | Búsqueda/filtro del catálogo desde el cliente. |
| `src/app/api/clientes/route.ts` | Autocompletado de cliente por cédula. |
| `src/components/ui/Badge.tsx` | Variantes visuales, incluida la digital. |

### Flujo de confirmación

1. **Cobrar** solo valida en cliente y abre el diálogo. No llama al servidor.
2. **Confirmar cobro** envía `items`, `cedula`, `nombre`, `telefono`, `descuento` y `metodoPago`.
3. `registrarVenta` valida la entrada con Zod, rechaza cliente incompleto y abre `db.transaction`.
4. Dentro de la transacción se bloquean sesión y productos, se calculan líneas y totales, se hace el upsert del cliente, se descuentan stock y se insertan venta y detalle.
5. Al terminar, se revalidan `/nueva-venta`, `/caja` y `/`.
6. La UI cierra el popup, muestra el aviso, limpia el formulario, incrementa `recarga` para volver a consultar el catálogo y permite iniciar otra venta.

## 8. Errores y mensajes

| Situación | Comportamiento |
|---|---|
| Caja cerrada al confirmar | Error dentro del popup; no se crea venta ni se descuenta stock. |
| Stock insuficiente | “No hay stock suficiente de … Disponible: N.”; carrito conservado. |
| Producto inactivo o inexistente | “Uno de los productos ya no está disponible. Actualiza el catálogo.” |
| Descuento mayor al subtotal | El botón **Cobrar** está deshabilitado; el servidor también lo rechaza. |
| Cliente incompleto | El botón **Cobrar** está deshabilitado; el servidor también lo rechaza. |
| Datos inválidos o método no permitido | Error de validación; no se escribe en base. |
| Falla inesperada de base | Se revierte la transacción y se muestra “No se pudo registrar la venta. Intenta de nuevo.” |
| Venta exitosa | `V-####`, total cobrado, formulario limpio y catálogo actualizado. |

## 9. Criterios de aceptación

- [x] **CA-V01:** con caja abierta, una venta en efectivo sin cliente y con descuento muestra subtotal, descuento y total correctos.
- [x] **CA-V02:** al pulsar **Cobrar** se abre el popup y todavía no existe venta ni cambio de stock.
- [x] **CA-V03:** **Volver** cierra el popup sin crear venta, sin descontar stock y conservando el carrito.
- [x] **CA-V04:** **Confirmar cobro** registra la venta, guarda detalle con precio y costo congelados y descuenta stock.
- [x] **CA-V05:** tras confirmar se muestra el aviso con número y total, el carrito queda vacío y el formulario se reinicia.
- [x] **CA-V06:** el cliente existente se actualiza por cédula conservando correo y dirección; el cliente nuevo se crea y ambos quedan vinculados.
- [x] **CA-V07:** un doble clic en **Confirmar cobro** no crea dos ventas.
- [x] **CA-V08:** dos pestañas no pueden vender la misma última unidad; la segunda recibe error de stock.
- [x] **CA-V09:** si la caja se cierra desde otra pestaña, el cobro se rechaza y no se descuenta stock.
- [x] **CA-V10:** Caja muestra la venta en efectivo o digital y el historial de la sesión cerrada coincide con las ventas registradas.
- [x] **CA-V11:** el popup y los avisos funcionan en escritorio y móvil, en modo claro y oscuro, sin desborde horizontal.
- [x] **CA-V12:** `npm run lint` y `npm run build` pasan sin errores.
- [x] **CA-V13:** al navegar a otro módulo y volver, o al recargar, se restauran productos, cliente, descuento y método; la consulta por cédula no sobrescribe datos editados.
- [x] **CA-V14:** **Limpiar** y la venta exitosa borran el borrador de `localStorage`; un borrador corrupto no rompe la pantalla.
- [x] **CA-V15:** en 1600×900 la rueda sobre el carrito desplaza solo el panel, el botón **Cobrar** queda accesible sin mover la página y en móvil el panel no tiene scroll interno.

### Verificación realizada

Se probó con Chrome headless sobre una base temporal: ventas en efectivo, tarjeta, Nequi y Daviplata; descuento; cliente nuevo y existente; doble clic; concurrencia de stock; cierre de caja desde otra pestaña; actualización de Caja e Inicio; y capturas en escritorio/móvil y claro/oscuro. Se agregó E2E de borradores y scroll: navegación SPA y recarga conservan productos, cliente editado, descuento y método sin que el autocompletado sobrescriba datos; **Limpiar** y la venta exitosa eliminan la clave de `localStorage`; un borrador corrupto se ignora; a 1600×900 la rueda sobre el carrito mueve solo su contenido sin desplazar la página; en móvil no hay scroll interno ni desborde horizontal. La base temporal se eliminó al terminar.

## 10. Limitaciones conocidas y evolución

- No hay tirilla ni pantalla de recibo; el aviso de venta registrada es la confirmación visible.
- No hay idempotencia de servidor (RN-V11).
- El catálogo en una pestaña desatendida puede mostrar stock desactualizado hasta refrescar; el servidor siempre valida el stock real al confirmar.
- Si el servidor rechaza por stock, el carrito conserva las cantidades previas y el catálogo no se refresca automáticamente; el cajero puede volver, ajustar y reintentar.
- El resumen del popup usa los datos del carrito en pantalla; los totales definitivos son los que calcula el servidor al confirmar.
- La consulta histórica de ventas queda para el módulo **Historial de ventas**.
- El borrador puede conservar un snapshot de precio/stock desactualizado hasta confirmar; el servidor siempre recalcula y valida (RN-V13).
- Dos pestañas del navegador comparten el borrador de `localStorage`; no hay sincronización en vivo entre ellas y gana el último guardado (RN-V13).
