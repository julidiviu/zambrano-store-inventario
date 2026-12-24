# SDD — Separados (creación y abono inicial)

**Estado:** implementado.  
**Ruta:** `/separados`.  
**Dependencia principal:** [Caja](./caja.md) debe tener una sesión `ABIERTA`.

## 1. Objetivo y alcance

Permitir que el cajero registre un separado: arma un carrito con productos del catálogo, asocia un cliente obligatorio con cédula, nombre, teléfono, dirección y correo opcional, aplica un descuento global opcional, elige un método de pago y registra un abono inicial obligatorio mayor a cero y menor al total. Al confirmar, el sistema crea el separado en estado `PENDIENTE`, guarda su detalle con precios y costos congelados, descuenta el stock, registra el abono #1 vinculado a la caja abierta y calcula el vencimiento a 30 días calendario.

La pantalla está basada en **Nueva venta** y reutiliza sus componentes de catálogo, carrito y pago.

### Incluido

- Catálogo con búsqueda por nombre/código y filtro por categoría.
- Carrito con cantidades limitadas por el stock mostrado.
- Cliente obligatorio con autocompletado por cédula de nombre, teléfono, correo y dirección.
- Descuento global sobre el separado.
- Un método de pago para el abono inicial.
- Campo de abono inicial con validación `0 < abono < total`.
- Resumen en vivo de total, saldo pendiente y fecha de vencimiento.
- Popup de confirmación con **Volver** / **Confirmar abono**.
- Server Action transaccional `registrarSeparado`.
- Actualización de stock, Caja e Inicio.
- Aviso de separado registrado y limpieza del formulario.
- Borrador persistente en `localStorage` entre navegaciones y recargas, hasta completar o pulsar **Limpiar**.
- Carrito con scroll interno en escritorio para no recorrer toda la página.
- Enlace habilitado en la navegación (`/separados`).

### Fuera de alcance (otros módulos)

- Listado, consulta y detalle de separados (**Historial de separados**).
- Abonos #2 y #3 (**Historial de separados**).
- Transición perezosa a `VENCIDO` y anulación con devolución de stock (**Historial de separados**).
- Impresión de tirilla o comprobante.
- Pagos mixtos.
- Reserva de stock al abrir el popup.
- Idempotencia en servidor (ver RN-S11).
- Edición de precios o de productos desde esta pantalla.

## 2. Actores y precondiciones

- **Actor:** cajero que opera el sistema local.
- La caja debe estar **abierta** para buscar/agregar productos, abrir el popup y confirmar el separado.
- Solo se muestran productos con `activo = true`.
- Los productos con stock `0` se muestran agotados y no se pueden agregar.
- El abono inicial queda vinculado a la sesión de caja abierta al momento de confirmar.
- No se exige que el cliente exista previamente: se crea o actualiza por cédula.

## 3. Flujo funcional

1. El cajero entra a **Separados**. Si la caja está cerrada, se muestra un aviso con enlace al módulo Caja y las acciones están bloqueadas.
2. Busca o filtra productos y los agrega al carrito. La cantidad no puede superar el stock mostrado.
3. Escribe la cédula del cliente:
   - Se consulta el cliente por cédula.
   - Si existe, se autocompletan **nombre, teléfono, correo y dirección**; el cajero puede editar o borrar cualquier campo.
   - Si no existe, se indica “Nuevo cliente” y se habilitan los campos para digitarlos.
4. Completa o ajusta los datos del cliente. Cédula, nombre, teléfono y dirección son obligatorios; correo es opcional.
5. Si lo necesita, escribe un descuento global en pesos.
6. Selecciona el método de pago del abono: Efectivo, Tarjeta, Nequi, Daviplata o Transferencia.
7. Escribe el monto del abono inicial. La pantalla muestra en vivo:
   - Total = subtotal − descuento.
   - Saldo pendiente = total − abono.
   - Fecha de vencimiento = fecha actual + 30 días calendario, a las 23:59:59 hora Colombia.
8. Pulsa **Cobrar abono $X**. No se registra nada todavía: se abre el popup **Confirmar separado**.
9. El popup muestra:
   - Cliente (nombre y cédula).
   - Método de pago.
   - Líneas del carrito: cantidad, producto y subtotal de la línea.
   - Subtotal, descuento, total, abono inicial y saldo pendiente.
   - Fecha de vencimiento.
   - Aviso de que el stock se descuenta y el separado nace `PENDIENTE` al confirmar.
10. El cajero elige:
    - **Volver:** cierra el popup sin modificar carrito, cliente, stock ni caja.
    - **Confirmar abono:** ejecuta `registrarSeparado`. Ambos botones se deshabilitan mientras procesa.
11. Si el separado se rechaza, el error aparece dentro del popup y el formulario se conserva para corregirlo.
12. Si se registra, el popup se cierra, se muestra “Separado SEP-#### registrado. Abono inicial: $ … Saldo pendiente: $ … Vence el …”, se limpia el formulario, se refresca el catálogo y se actualizan Caja e Inicio.

## 4. Requisitos funcionales

- **RF-S01:** mostrar catálogo activo con búsqueda y filtro por categoría, reutilizando los componentes de Nueva venta.
- **RF-S02:** permitir agregar, aumentar, disminuir y quitar productos del carrito.
- **RF-S03:** limitar la cantidad del carrito al stock conocido del producto.
- **RF-S04:** autocompletar cliente por cédula con nombre, teléfono, correo y dirección; permitir editarlos o borrarlos.
- **RF-S05:** exigir cédula, nombre, teléfono y dirección; correo opcional.
- **RF-S06:** permitir descuento global y un solo método de pago para el abono inicial.
- **RF-S07:** validar abono inicial entero, mayor a 0 y estrictamente menor que el total.
- **RF-S08:** mostrar en vivo total, saldo pendiente y fecha de vencimiento.
- **RF-S09:** mantener **Cobrar abono** deshabilitado si no hay caja abierta, carrito vacío, cliente incompleto, descuento inválido o abono inválido.
- **RF-S10:** al pulsar **Cobrar abono**, abrir un popup modal con resumen y confirmación explícita.
- **RF-S11:** **Volver** cierra el popup sin efectos secundarios.
- **RF-S12:** **Confirmar abono** registra el separado una sola vez desde la interfaz y deshabilita las acciones mientras procesa.
- **RF-S13:** mostrar errores del servidor dentro del popup sin borrar el carrito ni los datos del cliente.
- **RF-S14:** al finalizar correctamente, mostrar número, abono inicial, saldo pendiente y vencimiento, limpiar el formulario y refrescar existencias.
- **RF-S15:** reflejar el abono inicial en Caja como efectivo o digital.
- **RF-S16:** conservar el borrador del separado en `localStorage` al navegar a otro módulo o recargar, restaurando productos, cliente, descuento, método y abono sin sobrescribir campos editados.
- **RF-S17:** en escritorio, el carrito tiene scroll propio cuando excede el alto de la ventana; en móvil usa el scroll normal de la página.

## 5. Reglas de negocio

### RN-S01 — Caja abierta obligatoria

Todo separado exige una sesión de caja en estado `ABIERTA`. La acción bloquea la sesión dentro de la transacción (`FOR UPDATE`) y guarda su `id` en `abonos_separado.sesion_caja_id` del abono #1. La tabla `separados` no tiene `sesion_caja_id`; la trazabilidad con la caja queda en sus abonos. Si la caja se cerró desde otra pestaña antes de confirmar, el separado se rechaza.

### RN-S02 — Stock real y no negativo

El stock mostrado en pantalla es informativo. Al confirmar, el servidor lee el stock actual, bloquea los productos solicitados (ordenados por id) y rechaza el separado completo si algún producto está inactivo o no alcanza la cantidad. El stock se descuenta al confirmar (no al abrir el popup) y solo regresa cuando el usuario anule explícitamente el separado desde el módulo de historial (fuera de alcance de esta entrega).

### RN-S03 — Precios y costos congelados

El cliente envía únicamente `productoId` y `cantidad`. El servidor lee `precio_venta` y `costo` desde `productos`:

- `detalle_separados.subtotal = cantidad × precio_unitario`.
- `detalle_separados.precio_unitario` y `costo_unitario` guardan la copia del momento de la creación.
- Los precios y costos históricos no cambian si el producto se actualiza después.

### RN-S04 — Descuento global y total

El descuento es un entero COP, mayor o igual a cero y menor o igual al subtotal. Se aplica al separado completo, no por línea:

- `separados.subtotal` = suma de subtotales de las líneas.
- `separados.descuento` = descuento global.
- `separados.total = subtotal − descuento`.

El descuento no se distribuye en `detalle_separados`; cada línea conserva su subtotal bruto. Como el abono inicial debe ser `> 0` y `< total`, en la práctica el total debe ser al menos 2; si el descuento deja un total sin abono válido posible, la operación se rechaza.

### RN-S05 — Abono inicial obligatorio (#1)

- Todo separado registra obligatoriamente un abono con `numero_abono = 1` en `abonos_separado`.
- `monto` es entero COP con `0 < monto < total`.
- Si el cliente va a pagar la totalidad, debe usarse **Nueva venta**; un abono igual al total se rechaza.
- El separado nace siempre en estado `PENDIENTE` con `saldo_pendiente = total − monto`, que siempre es mayor a 0.
- El abono guarda `saldo_restante = saldo_pendiente` y `sesion_caja_id` de la caja abierta.
- Se permite exactamente un método por abono: `EFECTIVO`, `TARJETA`, `NEQUI`, `DAVIPLATA` o `TRANSFERENCIA`.
- Para Caja: `EFECTIVO` suma a efectivo; los demás suman a digital.

### RN-S06 — Cliente obligatorio y actualización por cédula

- `cedula`, `nombre`, `telefono` y `direccion` son obligatorios y se recortan; `correo` es opcional.
- Espacios vacíos en `correo` se normalizan a `NULL`.
- La búsqueda y el alta/actualización se hacen por cédula.
- Si la cédula existe, se autocompletan nombre, teléfono, correo y dirección; el cajero puede editarlos o borrar el correo.
- Al confirmar, el servidor actualiza el cliente existente con **lo ingresado en el formulario** (`nombre`, `telefono`, `correo`, `direccion`), incluyendo `correo = NULL` si el campo quedó vacío. No conserva el correo anterior si el usuario lo borró.
- Si la cédula no existe, crea el cliente con los datos ingresados.
- La operación usa inserción con conflicto sobre `clientes.cedula`, dentro de la misma transacción.
- `AGENTS.md` actualizado: donde decía “si la cédula ya existe, se actualizan los datos faltantes y se vincula al separado”, ahora dice “si la cédula ya existe, se actualizan sus datos con lo ingresado (correo vacío queda `NULL`) y se vincula al separado”.
- Diferencia intencional con Nueva venta: allá la venta es opcional y al actualizar un cliente existente se conservan correo y dirección; aquí todos los campos se actualizan con lo digitado.

### RN-S07 — Consecutivo del separado

El número se genera con la secuencia global `separados_numero_seq` y se muestra como `SEP-####` (por ejemplo `SEP-0001`). Los números nunca se reutilizan; si una transacción falla pueden quedar huecos.

### RN-S08 — Vencimiento a 30 días calendario

- `fecha_creacion` es `now()` de la base de datos en `timestamptz`.
- `fecha_vencimiento` se calcula como la fecha de creación en `America/Bogota` + 30 días calendario, a las 23:59:59.999 hora Colombia, y se guarda en UTC (`timestamptz`).
- Ejemplo: creado el 5 de diciembre de 2026 → vence el 4 de enero de 2027 a las 23:59:59.999 hora Colombia.
- La UI muestra la fecha en `America/Bogota` como “Vence el 4 ene 2027 (30 días)”; el valor definitivo es el que calcula y guarda el servidor.
- Esta pantalla no transiciona estados a `VENCIDO`; esa lógica perezosa pertenece al módulo de historial.

### RN-S09 — Atomicidad

El separado, el detalle, el cliente, el abono inicial y el descuento de stock se confirman en una sola transacción:

1. Bloquear la sesión de caja abierta.
2. Bloquear los productos solicitados (ordenados por id).
3. Validar existencia, estado activo, stock, subtotal, descuento, total y abono inicial.
4. Crear o actualizar el cliente por cédula.
5. Descontar stock con actualización condicional (`stock >= cantidad`).
6. Insertar `separados` con estado `PENDIENTE`, saldo pendiente y vencimiento.
7. Insertar `detalle_separados`.
8. Insertar `abonos_separado` con `numero_abono = 1`.

Si cualquier paso falla, se revierte todo. No existe descuento parcial de stock ni separado sin detalle o sin abono inicial.

### RN-S10 — Concurrencia

El bloqueo de sesión y productos más la actualización condicional de stock evitan apartar la misma unidad dos veces. Si dos pestañas intentan separar la última unidad:

- La primera confirma.
- La segunda recibe un error de stock y no crea separado ni descuenta stock.

El servidor siempre recalcula totales, saldo y vencimiento; no confía en el resumen visual del popup.

### RN-S11 — Formato de datos y protección contra doble cobro

- Montos en COP como enteros no negativos; límite de entero de base de datos: `2.147.483.647`.
- Máximo 200 productos distintos por separado; no se permiten productos repetidos en la misma solicitud.
- Longitudes máximas: cédula 50, nombre 150, teléfono 50, correo 150 y dirección 300 caracteres.
- Fechas en `timestamptz`; la presentación usa `America/Bogota`.
- La interfaz usa guardia local (`cobrandoRef`) y deshabilita **Confirmar abono** mientras procesa. No existe clave de idempotencia en servidor:

> `shortcut:` un reenvío manual del mismo separado (por ejemplo, repetir la petición fuera de la interfaz o una conexión inestable) se registraría como un separado nuevo. Agregar idempotencia en servidor si el sistema se usa con más de un equipo o conexión inestable.

### RN-S12 — Comportamiento del popup

- Usa `<dialog>` nativo con `showModal()`.
- **Volver**, Escape y clic en el fondo cierran sin registrar, salvo mientras el cobro está en proceso.
- Mientras procesa, ambos botones están deshabilitados y no se puede cerrar por Escape ni por el fondo.
- Los errores se muestran dentro del popup y el formulario permanece intacto.
- Al confirmar con éxito, el popup se cierra y se muestra el aviso de separado registrado.

### RN-S13 — Revalidación

Al registrar un separado se revalidan `/separados`, `/caja` y `/` para reflejar el abono en Caja y el separado en Inicio (separados por vencer).

### RN-S14 — Borrador persistente

- El borrador se guarda en `localStorage` con la clave `borrador-separados`.
- Incluye productos con cantidades (snapshot del producto), cédula, nombre, teléfono, correo, dirección, descuento, método de pago, abono y el estado de cliente encontrado. No guarda el popup ni estados de carga.
- Al montar la pantalla se restaura después de la hidratación del cliente. Si el borrador ya tiene datos de cliente, no se vuelve a consultar la cédula ni se sobrescriben correo o dirección; la consulta solo se repite si el usuario cambia la cédula.
- Cada cambio guarda el borrador. Al pulsar **Limpiar** o al registrar correctamente el separado, el borrador vuelve al estado inicial y se elimina la clave.
- Si `localStorage` falla o el contenido es inválido, se ignora y el formulario funciona en memoria.
- La página y el snapshot pueden quedar desactualizados (precio/stock) mientras el borrador esté guardado; el servidor siempre recalcula y valida al confirmar.
- Al compartirse `localStorage` entre pestañas del navegador, dos pestañas con el mismo módulo comparten borrador y gana el último guardado.

### RN-S15 — Scroll del carrito

- En escritorio (`lg` en adelante) el panel del carrito es `sticky` con `top: 1.5rem`, altura máxima `calc(100dvh - 9rem)` (reserva el encabezado de la página para caber en la ventana desde la carga inicial), `overflow-y: auto` y `overscroll-contain`.
- La rueda sobre el panel desplaza solo el carrito y permite alcanzar el abono, el saldo y **Cobrar abono** sin recorrer el catálogo.
- En pantallas menores a `lg` no se aplica altura máxima ni scroll interno: la página se desplaza normalmente.

## 6. Modelo de datos utilizado

| Tabla | Uso |
|---|---|
| `sesiones_caja` | Se lee y bloquea la sesión `ABIERTA`; su id queda en el abono inicial. |
| `productos` | Precio, costo, stock y estado activo. Se descuenta `stock`. |
| `clientes` | Alta/actualización por cédula con nombre, teléfono, correo y dirección. |
| `separados` | Cabecera: `numero_documento`, `cliente_id`, `subtotal`, `descuento`, `total`, `saldo_pendiente`, `estado`, `fecha_creacion`, `fecha_vencimiento`. |
| `detalle_separados` | Líneas: producto, cantidad, `precio_unitario`, `costo_unitario`, subtotal. |
| `abonos_separado` | Abono inicial: separado, `sesion_caja_id`, `numero_abono = 1`, monto, método, saldo restante, fecha. |

Restricciones relevantes de base:

- `separados.total = subtotal − descuento`; `0 <= descuento <= subtotal`.
- `separados.saldo_pendiente <= total`; `estado = 'PAGADO'` exige saldo 0.
- `fecha_vencimiento > fecha_creacion`.
- `detalle_separados.subtotal = cantidad × precio_unitario`; precios, costos y cantidades válidos.
- `abonos_separado.numero_abono` entre 1 y 3; `monto > 0`; `saldo_restante >= 0`; método válido.
- `UNIQUE (separado_id, numero_abono)`.
- FKs `ON DELETE RESTRICT`; no se borran físicamente separados, detalles ni abonos.

No se requieren cambios de esquema ni migraciones.

## 7. Diseño técnico y trazabilidad

### Componentes reutilizados y extraídos de Nueva venta

| Archivo | Cambio | Motivo |
|---|---|---|
| `src/components/catalogo/CatalogoProductos.tsx` | Nuevo (extraído de `NuevaVenta.tsx`) | Búsqueda con debounce, `GET /api/productos`, filtro de categorías, grilla, carga, error y vacío compartidos por ambos módulos. |
| `src/components/catalogo/FiltroCategorias.tsx` | Movido desde `nueva-venta/` | Sin cambios de comportamiento; lo usan ambos. |
| `src/components/catalogo/TarjetaProducto.tsx` | Movido desde `nueva-venta/` | Sin cambios de comportamiento; lo usan ambos. |
| `src/components/venta/ListaCarrito.tsx` | Nuevo (extraído de `NuevaVenta.tsx`) | Lista de ítems con foto, precio, cantidad y botones +/− limitados por stock. |
| `src/components/venta/SelectorMetodoPago.tsx` | Nuevo (extraído de `NuevaVenta.tsx`) | Botonera de los 5 métodos de pago con selección única. |
| `src/components/venta/CampoDescuento.tsx` | Nuevo (extraído de `NuevaVenta.tsx`) | Input de descuento con `0`/placeholder y validación visual de exceso. |
| `src/components/venta/useBorrador.ts` | Nuevo | Hook compartido que hidrata y guarda el borrador en `localStorage`. |
| `src/components/venta/borradores.ts` | Nuevo | Esquemas Zod del borrador de venta y separado. |
| `src/components/nueva-venta/NuevaVenta.tsx` | Refactor | Consume los componentes compartidos y el borrador persistente; carrito con scroll interno en escritorio. |

No se comparte el formulario de cliente ni el popup: las reglas de cliente son distintas (obligatorios, campos y actualización) y el resumen del popup muestra datos propios del separado. Sí se comparten la API de clientes y los estilos de input.

### Archivos nuevos

| Archivo | Responsabilidad |
|---|---|
| `src/app/separados/page.tsx` | Página dinámica (`connection()`), carga categorías, productos y estado de caja; encabezado “Separados”. |
| `src/app/separados/loading.tsx` | Estado de carga del módulo. |
| `src/app/separados/actions.ts` | Server Action `registrarSeparado` con Zod y transacción. |
| `src/components/separados/Separados.tsx` | Catálogo, carrito, cliente, descuento, método, abono, vencimiento, popup y avisos. |
| `src/lib/separados.ts` | Cálculo de vencimiento a 30 días en Bogotá. |
| `src/components/venta/estilos.ts` | Clases compartidas de inputs de cliente para ambos módulos. |

### Archivos modificados

| Archivo | Cambio |
|---|---|
| `src/lib/clientes.ts` | `ClienteBasico` y la consulta incluyen `correo` y `direccion`. |
| `src/app/api/clientes/route.ts` | Devuelve el cliente con los nuevos campos (sin cambiar la forma `{ cliente }`). |
| `src/components/layout/navegacion.tsx` | Habilita `href: '/separados'` para **Separados**. |
| `docs/sdd/README.md` | Agrega la fila de `separados.md` en el índice. |
| `docs/sdd/separados.md` | Este documento. |
| `AGENTS.md` | Regla de clientes actualizada para Separados (RN-S06). |
| `MEMORY.md` | Estado del módulo y decisiones al terminar. |

### Flujo de confirmación

1. **Cobrar abono** solo valida en cliente y abre el diálogo. No llama al servidor.
2. **Confirmar abono** envía `items`, `cedula`, `nombre`, `telefono`, `correo`, `direccion`, `descuento`, `metodoPago` y `abono`.
3. `registrarSeparado` valida la entrada con Zod, rechaza cliente incompleto o abono inválido y abre `db.transaction`.
4. Dentro de la transacción se bloquean sesión y productos, se calculan líneas, totales y vencimiento, se hace el upsert del cliente, se descuenta stock y se insertan separado, detalle y abono inicial.
5. Al terminar, se revalidan `/separados`, `/caja` y `/`.
6. La UI cierra el popup, muestra el aviso, limpia el formulario, incrementa `recarga` para volver a consultar el catálogo y permite registrar otro separado.

### Catálogo y cliente en la UI

- El catálogo se comporta igual que en Nueva venta, con el aviso de caja cerrada y enlace a `/caja`; los textos de bloqueo usan “Abre la caja para separar”.
- Al escribir la cédula, se consulta `GET /api/clientes` con debounce; si el cliente existe se llenan los cuatro campos y se muestra la etiqueta **Cliente encontrado**; si no, **Nuevo cliente**.
- Al cambiar la cédula se limpian los campos dependientes y se vuelve a consultar, igual que en Nueva venta. Una vez autocompletados, todos los campos quedan editables (incluido borrar el correo).
- El campo de abono acepta solo dígitos, inicia vacío con placeholder `0`, y muestra el error si no es mayor a 0 o si es mayor o igual al total.

## 8. Errores y mensajes

| Situación | Comportamiento |
|---|---|
| Caja cerrada al confirmar | Error dentro del popup; no se crea separado ni se descuenta stock. |
| Stock insuficiente | “No hay stock suficiente de … Disponible: N.”; formulario conservado. |
| Producto inactivo o inexistente | “Uno de los productos ya no está disponible. Actualiza el catálogo.” |
| Cliente incompleto | Botón **Cobrar abono** deshabilitado; el servidor también lo rechaza con “Completa cédula, nombre, teléfono y dirección del cliente.” |
| Descuento mayor al subtotal | Botón deshabilitado; el servidor lo rechaza. |
| Abono menor o igual a 0 | Botón deshabilitado; el servidor responde “El abono inicial debe ser mayor a 0.” |
| Abono mayor o igual al total | Botón deshabilitado; el servidor responde “El abono inicial debe ser menor que el total. Si paga todo, usa Nueva venta.” |
| Datos inválidos o método no permitido | Error de validación; no se escribe en base. |
| Falla inesperada de base | Se revierte la transacción y se muestra “No se pudo registrar el separado. Intenta de nuevo.” |
| Separado exitoso | `SEP-####`, abono inicial, saldo pendiente y vencimiento; formulario limpio y catálogo actualizado. |

## 9. Criterios de aceptación

- [x] **CA-S01:** sin caja abierta se muestra el aviso con enlace a Caja y no se pueden agregar productos ni confirmar.
- [x] **CA-S02:** con caja abierta, un separado con productos, descuento y abono inicial válido muestra subtotal, descuento, total, saldo pendiente y vencimiento correctos.
- [x] **CA-S03:** al pulsar **Cobrar abono** se abre el popup y todavía no existe separado ni cambio de stock.
- [x] **CA-S04:** **Volver** cierra el popup sin crear separado, sin descontar stock y conservando el formulario.
- [x] **CA-S05:** **Confirmar abono** crea `SEP-####` en `PENDIENTE`, guarda detalle con precio y costo congelados, descuenta stock y registra el abono #1 con la sesión de caja.
- [x] **CA-S06:** tras confirmar se muestra el aviso con número, abono, saldo y vencimiento; el carrito y el cliente quedan limpios y el catálogo se refresca.
- [x] **CA-S07:** cédula, nombre, teléfono y dirección son obligatorios; el correo es opcional y puede quedar vacío.
- [x] **CA-S08:** un cliente existente se autocompleta con sus cuatro datos; editar o borrar el correo actualiza el cliente (correo vacío queda `NULL`); un cliente nuevo se crea con lo ingresado.
- [x] **CA-S09:** abono igual a 0, mayor al total o igual al total se bloquea en interfaz y se rechaza en servidor; el separado siempre nace con saldo mayor a 0.
- [x] **CA-S10:** el vencimiento guardado corresponde al día de creación en Bogotá + 30 días a las 23:59:59.999 y se presenta como “Vence el … (30 días)”.
- [x] **CA-S11:** un doble clic en **Confirmar abono** no crea dos separados.
- [x] **CA-S12:** dos pestañas no pueden separar la misma última unidad; la segunda recibe error de stock.
- [x] **CA-S13:** si la caja se cierra desde otra pestaña, la confirmación se rechaza y no se descuenta stock ni se crean registros parciales.
- [x] **CA-S14:** Caja muestra el abono inicial en efectivo o digital, e Inicio refleja el separado por vencer.
- [x] **CA-S15:** el módulo funciona en escritorio y móvil, en modo claro y oscuro, sin desborde horizontal.
- [x] **CA-S16:** tras el refactor, `/nueva-venta` conserva su comportamiento (catálogo, filtros, carrito, cliente opcional, descuento, popup y cobro).
- [x] **CA-S17:** `npm run lint` y `npm run build` pasan sin errores.
- [x] **CA-S18:** al navegar a otro módulo y volver, o al recargar, se restauran productos, cédula, nombre, teléfono, correo, dirección, descuento, método y abono; la consulta por cédula no sobrescribe correo ni dirección editados.
- [x] **CA-S19:** **Limpiar** y el registro exitoso borran el borrador de `localStorage`; un borrador corrupto no rompe la pantalla.
- [x] **CA-S20:** en 1600×900 la rueda sobre el carrito desplaza solo el panel, el botón **Cobrar abono** queda accesible sin mover la página y en móvil el panel no tiene scroll interno.

### Verificación realizada

- `npm run lint`, `npx tsc --noEmit` y `npm run build` pasan sin errores.
- E2E con Chrome headless sobre una base temporal: cliente existente autocompletado y actualizado (incluido borrado de correo a `NULL`), descuento, rechazo de abono igual al total, **Volver** sin efectos, **Confirmar abono** con `SEP-0001` en estado `PENDIENTE` y vencimiento exacto en Bogotá, detalle con precio y costo congelados, stock descontado, abono #1 en efectivo vinculado a la caja, reflejo en Caja, rechazo por cierre de caja desde otra pestaña sin cambios, y segundo separado `SEP-0002` con cliente nuevo y método Nequi.
- Re-verificación de `/nueva-venta` tras extraer los componentes compartidos: catálogo, carrito, botón **Cobrar** y popup con **Volver**.
- E2E de borradores y scroll: navegación SPA y recarga conservan productos, cédula, nombre, teléfono, correo, dirección, descuento, método y abono sin que el autocompletado sobrescriba correo/dirección; **Limpiar** y el registro exitoso eliminan la clave de `localStorage`; un borrador corrupto se ignora; a 1600×900 la rueda sobre el carrito mueve solo el panel (109..865 px) sin desplazar la página y el botón **Cobrar abono** queda accesible; en móvil no hay scroll interno ni desborde horizontal.
- Capturas en escritorio y móvil; sin desborde horizontal en 390 px y cambio de tema `.dark` aplicado.
- La base temporal se eliminó al terminar.

## 10. Limitaciones conocidas y evolución

- No hay idempotencia de servidor (RN-S11): aplicar el mismo `shortcut:` de Nueva venta.
- No hay tirilla ni pantalla de recibo; el aviso de separado registrado es la confirmación visible.
- El catálogo en una pestaña desatendida puede mostrar stock desactualizado hasta refrescar; el servidor siempre valida el stock real al confirmar.
- Los abonos #2 y #3, la anulación, el listado y la transición perezosa a `VENCIDO` se implementan en [Historial de separados](./historial-separados.md).
- Un separado nunca nace `PAGADO`: si el cliente paga todo, se registra como venta en **Nueva venta**.
- La fecha de vencimiento mostrada antes de confirmar usa la fecha/hora del navegador; la fecha definitiva es la calculada y guardada por el servidor.
- El borrador puede conservar un snapshot de precio/stock desactualizado hasta confirmar; el servidor siempre recalcula y valida (RN-S14).
- Dos pestañas del navegador comparten el borrador de `localStorage`; no hay sincronización en vivo entre ellas y gana el último guardado (RN-S14).
