# SDD — Proveedores

**Estado:** implementado.  
**Ruta:** `/proveedores`.

## 1. Objetivo y alcance

Consultar, buscar, filtrar, crear, editar, eliminar lógicamente y reactivar proveedores.

### Incluido

- Filtro desplegable por estado: «Activos» (por defecto) e «Inactivos».
- Búsqueda por nombre o teléfono (debounce 300 ms) guardada en la URL.
- Tabla con Nombre, Teléfono, Correo, Dirección y Acciones (escritorio) o tarjetas (móvil).
- Modal de nuevo proveedor y de edición.
- Eliminación lógica (`activo = false`) con confirmación y reactivación inmediata.
- Enlace habilitado en la navegación.
- Ajuste del selector de proveedores en el modal de producto de Inventario.

### Fuera de alcance

- Borrado físico de proveedores: `productos.proveedor_id` usa `ON DELETE RESTRICT` y los productos conservan su proveedor.
- Filtros por ciudad, categoría u otros campos.
- Paginación, importación/exportación y prevención de nombres duplicados.
- Historial de cambios o auditoría.

## 2. Precondiciones

- El usuario accede a `/proveedores` desde la navegación.
- El módulo no exige caja abierta.
- No requiere migraciones: usa la tabla `proveedores` existente.

## 3. Flujo funcional

1. La página lee `q` y `estado` de la URL, los valida y consulta los proveedores.
2. Muestra el listado filtrado, el pie con la cantidad y el estado vacío correspondiente.
3. «Nuevo proveedor» abre un modal; al guardar se valida en servidor y se refresca el listado.
4. Editar abre el mismo modal precargado; no modifica `activo`.
5. «Eliminar» pide confirmación y cambia `activo = false`; el proveedor desaparece de «Activos».
6. Desde «Inactivos» se puede buscar, editar o reactivar; «Reactivar» lo devuelve a «Activos».

## 4. Requisitos funcionales

- **RF-P01:** mostrar encabezado «Proveedores», subtítulo «Directorio y datos de contacto» y botón «Nuevo proveedor».
- **RF-P02:** selector de estado con «Activos» (por defecto) e «Inactivos»; sin opción «Todos».
- **RF-P03:** búsqueda por nombre o teléfono con debounce de 300 ms; los parámetros `q` y `estado` se reflejan en la URL.
- **RF-P04:** la tabla muestra Nombre, Teléfono, Correo, Dirección y Acciones, ordenada alfabéticamente por nombre; los campos vacíos se muestran como «—».
- **RF-P05:** en «Inactivos», cada fila muestra el badge «Inactivo» junto al nombre.
- **RF-P06:** los proveedores activos ofrecen Editar y Eliminar; los inactivos ofrecen Editar y Reactivar.
- **RF-P07:** el modal de crear/editar muestra Nombre (obligatorio), Teléfono, Correo y Dirección (opcionales), con validación por campo.
- **RF-P08:** «Eliminar» abre una confirmación que explica que el proveedor queda inactivo, que sus productos lo conservan y que puede recuperarse desde «Inactivos».
- **RF-P09:** «Reactivar» se ejecuta sin confirmación y devuelve el proveedor al listado de activos.
- **RF-P10:** el pie muestra la cantidad de proveedores del listado filtrado en singular o plural.
- **RF-P11:** en Inventario, el modal de crear producto solo ofrece proveedores activos; al editar un producto cuyo proveedor actual está inactivo, este se muestra marcado «(inactivo)» y se conserva.

## 5. Reglas de negocio

### RN-P01 — Baja lógica y reactivación

- «Eliminar» nunca borra la fila: actualiza `proveedores.activo = false`.
- Los productos asociados conservan su `proveedor_id`; no se reasigna ni se borra nada.
- Editar un proveedor no cambia su estado `activo`.
- Crear un proveedor siempre lo deja `activo = true`.
- «Reactivar» actualiza `activo = true` y el proveedor vuelve a ofrecerse para productos nuevos.
- No se requiere transacción: cada operación modifica una sola fila y no toca dinero ni stock.

### RN-P02 — Validación del proveedor

- `nombre`: obligatorio, máximo 150 caracteres.
- `telefono`: opcional, máximo 30 caracteres; sin formato obligatorio.
- `correo`: opcional, máximo 150 caracteres; si se ingresa debe tener formato válido.
- `direccion`: opcional, máximo 200 caracteres.
- Los campos se recortan; los opcionales vacíos se guardan como `NULL`.
- Se permiten nombres duplicados.
- Las mismas reglas se comparten con el alta rápida desde Inventario (`esquemaProveedor`).

### RN-P03 — Búsqueda y filtro

- El filtro por defecto es `ACTIVOS`; un valor de `estado` inválido equivale a `ACTIVOS`.
- La búsqueda se combina con AND con el filtro de estado.
- Se busca por coincidencia parcial en `nombre` o `telefono` con `ILIKE`, escapando `%`, `_` y `\`.
- Si el texto contiene dígitos, también se compara contra el teléfono normalizado a dígitos, ignorando espacios, guiones u otros caracteres no numéricos (p. ej. «300123» encuentra «300 123 4567»).
- Un término de hasta 100 caracteres se conserva en `?q=`; el estado «Inactivos» se conserva en `?estado=INACTIVOS`.

### RN-P04 — Proveedores en el modal de producto

- Al crear un producto solo se ofrecen proveedores activos; el servidor rechaza un proveedor inexistente o inactivo con «Selecciona un proveedor activo.».
- Al editar un producto se ofrecen los proveedores activos más el proveedor actual si está inactivo, marcado «(inactivo)».
- El servidor permite conservar el proveedor inactivo actual, pero rechaza asignar cualquier otro proveedor inactivo.
- Al reactivar un proveedor, vuelve a aparecer en el selector de creación de productos.

## 6. Modelo de datos utilizado

- `proveedores`: `id`, `nombre`, `telefono`, `correo`, `direccion`, `activo`, `creado_en`.
- `productos.proveedor_id`: lectura para validar el proveedor actual al editar un producto (FK `ON DELETE RESTRICT`).

No requiere migraciones.

## 7. Diseño técnico y trazabilidad

- `src/app/proveedores/page.tsx`: Server Component dinámico (`connection()`), lee `searchParams` y consulta el listado.
- `src/app/proveedores/loading.tsx`: esqueleto de carga.
- `src/app/proveedores/actions.ts`: `crearProveedor`, `actualizarProveedor` y `cambiarActivoProveedor` (Server Actions con Zod y revalidación de `/proveedores` e `/inventario`).
- `src/lib/proveedores.ts`: tipos, filtros y helpers puros (apto para cliente).
- `src/lib/proveedores-datos.ts`: `listarProveedores` y `listarProveedoresTabla` (consultas SQL).
- `src/lib/proveedores-esquema.ts`: `esquemaProveedor` compartido con Inventario.
- `src/components/proveedores/`: `BotonNuevoProveedor`, `FiltrosProveedores`, `TablaProveedores`, `ModalProveedor`.
- `src/components/inventario/ModalProducto.tsx`: filtra las opciones del selector de proveedor.
- `src/app/inventario/actions.ts`: valida que el proveedor asignado esté activo (salvo el actual en edición).
- `src/components/layout/navegacion.tsx` y `modulos.ts`: módulo habilitado en `/proveedores`.

## 8. Errores y mensajes

- Validación por campo dentro del modal: «Ingresa el nombre del proveedor.», «El nombre del proveedor es demasiado largo.», «El teléfono es demasiado largo.», «El correo es demasiado largo.», «Ingresa un correo válido.», «La dirección es demasiado larga.».
- Error general dentro del modal si falla la escritura en base de datos.
- Error visible en la tabla si falla «Reactivar»; error dentro del diálogo si falla «Eliminar».
- Estados vacíos: «No hay proveedores activos.», «No hay proveedores inactivos.» o «No hay proveedores que coincidan con la búsqueda.».
- En Inventario: «Selecciona un proveedor activo.» si se intenta asignar un proveedor inactivo no permitido.

## 9. Criterios de aceptación

- El filtro «Activos» muestra solo activos y «Inactivos» solo inactivos con badge «Inactivo»; el filtro se conserva en la URL.
- La búsqueda por nombre o por dígitos del teléfono filtra el listado y muestra el estado vacío cuando no hay coincidencias.
- Crear un proveedor con solo el nombre guarda teléfono, correo y dirección como `NULL`.
- Los errores de validación se muestran por campo y el modal permanece abierto.
- Editar un proveedor actualiza sus datos sin cambiar `activo`; editar un inactivo lo deja inactivo.
- «Eliminar» cambia `activo = false`, el proveedor desaparece de «Activos», permanece en «Inactivos» y los productos asociados conservan `proveedor_id`.
- «Reactivar» devuelve el proveedor a «Activos» y a las opciones de creación de productos.
- En Inventario, crear producto no ofrece proveedores inactivos; editar un producto con proveedor inactivo lo muestra como «(inactivo)» y permite guardar sin cambiarlo.
- Funciona en modo claro/oscuro y en móvil (tarjetas sin desbordamiento horizontal y modal en una columna con scroll interno).

## 10. Limitaciones conocidas y evolución prevista

- Se permiten proveedores con el mismo nombre; si se quiere evitar, agregar una validación compartida o un `UNIQUE` en base de datos.
- La búsqueda de teléfono normalizado no usa índice; es suficiente para el volumen local de proveedores.
- Si se crea un proveedor estando en el filtro «Inactivos», el nuevo registro (activo) no aparece hasta cambiar a «Activos», igual que ocurre en Inventario.
- Sin paginación: el listado muestra todos los proveedores que cumplen el filtro.
