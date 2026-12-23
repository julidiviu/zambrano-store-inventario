# SDD — Inventario

**Estado:** implementado.  
**Ruta:** `/inventario`.

## 1. Objetivo y alcance

Consultar, filtrar, crear, editar y desactivar productos, con su foto, categoría, proveedor, precios y existencias.

### Incluido

- Filtros por categoría (pills), búsqueda por nombre o código y filtro por estado de stock (Todos, Activo, Bajo mínimo, Agotado, Inactivos).
- Tabla con Foto, Código, Nombre, Categoría, Costo, Precio venta, Stock, Mín., Estado y Acciones (editar y desactivar/reactivar).
- Pie con cantidad de productos, «Valor en costo» y «Valor en venta» calculados sobre el listado filtrado.
- Modal de nuevo producto y de edición con foto opcional, categoría, proveedor opcional (existente o nuevo creado en el mismo formulario), costo, precio de venta, stock y stock mínimo.
- Subida de fotos a `public/uploads/productos/` con reemplazo y eliminación del archivo anterior.
- Desactivación lógica (`activo = false`), filtro «Inactivos» y reactivación.
- Enlace habilitado en la navegación.

### Fuera de alcance

- Edición o gestión de categorías.
- Gestión completa de proveedores (vive en `/proveedores`); desde el modal de producto solo se listan los activos y se permite crear uno nuevo.
- Switch de activo dentro del modal: el estado solo cambia con Desactivar / Reactivar.
- Paginación, importación/exportación y compresión de imágenes en servidor.
- Módulo de compras: el stock se edita directamente en el modal.

## 2. Precondiciones

- El usuario accede a `/inventario` desde la navegación.
- El inventario no exige caja abierta.
- Para fotos, el servidor debe poder escribir en `public/uploads/productos/`.

## 3. Flujo funcional

1. La página lee `q`, `categoria` y `estado` de la URL, los valida y consulta los productos.
2. Calcula el pie sobre las filas devueltas y las muestra en tabla (escritorio) o tarjetas (móvil).
3. «Nuevo producto» abre un modal con los datos; al guardar se valida en servidor y se refresca la tabla.
4. Editar abre el mismo modal precargado; no modifica `activo`.
5. Desactivar pide confirmación y pone `activo = false`; desde el filtro «Inactivos» se puede editar o reactivar.

## 4. Requisitos funcionales

- **RF-I01:** mostrar encabezado «Inventario», subtítulo «Productos, precios y existencias» y botón «Nuevo producto».
- **RF-I02:** filtros combinables: pills de categoría con «Todos», búsqueda por nombre o código (debounce 300 ms) y selector de estado.
- **RF-I03:** el filtro por defecto solo muestra productos activos; «Inactivos» muestra los desactivados y su badge de estado es «Inactivo».
- **RF-I04:** cada fila muestra foto (o placeholder), código, nombre, categoría, costo, precio de venta, stock, stock mínimo, estado y acciones.
- **RF-I05:** el pie muestra la cantidad y los valores en costo (`Σ costo × stock`) y en venta (`Σ precio_venta × stock`) del listado filtrado.
- **RF-I06:** el modal de crear/editar muestra código, nombre, foto opcional, categoría, proveedor opcional, costo, precio de venta, stock y stock mínimo.
- **RF-I07:** «+ Agregar nuevo proveedor» despliega un subpanel con Nombre (obligatorio), Teléfono, Correo y Dirección (opcionales); el proveedor se crea en la misma transacción del producto.
- **RF-I08:** si se sube una foto nueva o se pulsa «Quitar foto» en edición, el archivo anterior se elimina del disco tras guardar en BD.
- **RF-I09:** «Desactivar producto» pide confirmación y explica que se podrá recuperar desde «Inactivos»; en «Inactivos» aparece «Reactivar».
- **RF-I10:** los errores de validación se muestran por campo dentro del modal y el código duplicado muestra «Ya existe un producto con ese código.».
- **RF-I11:** el modal se cierra con X, Cancelar, Escape, clic en el fondo o al guardar con éxito; cancelar el explorador de archivos de la foto no lo cierra (el `onCancel` del diálogo ignora eventos cuyo objetivo no sea el propio diálogo).

## 5. Reglas de negocio

### RN-I01 — Estado de stock dinámico

- `stock = 0` → Agotado; `0 < stock <= stock_minimo` → Bajo mínimo; `stock > stock_minimo` → Activo.
- El estado se calcula con `estadoStock()`; no se almacena en BD.
- El selector «Activo» filtra por estado de stock, no por la bandera `productos.activo`.

### RN-I02 — Borrado lógico

- «Eliminar/Desactivar» nunca borra filas: actualiza `productos.activo = false`.
- Los productos inactivos quedan excluidos de Nueva venta, Separados, Consulta de precios y del listado por defecto, pero conservan su historial.
- La reactivación solo ocurre desde el filtro «Inactivos».
- Crear un producto siempre lo deja `activo = true`; editar no cambia `activo`.

### RN-I03 — Validación del producto

- `codigo`: obligatorio, máximo 50, se recorta y convierte a mayúsculas; único (error por campo si ya existe).
- `nombre`: obligatorio, máximo 150.
- `categoriaId`: debe existir en `categorias_producto`.
- `costo`: entero ≥ 0, máximo `2_147_483_647`.
- `precioVenta`: entero > 0, máximo `2_147_483_647`.
- `stock` y `stockMinimo`: enteros ≥ 0, máximo `2_147_483_647`.
- `proveedorId`: opcional; al crear debe existir y estar activo; al editar debe estar activo o ser el proveedor actual del producto (aunque esté inactivo).
- Proveedor nuevo: mismas reglas que `/proveedores` (`esquemaProveedor`): nombre obligatorio (máx. 150); teléfono (máx. 30), correo (formato válido si se ingresa, máx. 150) y dirección (máx. 200) opcionales; vacíos se guardan como `NULL`; nace `activo = true`.
- Selector de proveedor: al crear solo se ofrecen activos; al editar se ofrecen los activos más el proveedor actual si está inactivo, marcado «(inactivo)».

### RN-I04 — Fotos

- Formatos permitidos: JPG, PNG y WebP; tamaño máximo 3 MB (validación en cliente y servidor).
- Se guardan en `public/uploads/productos/<uuid>.<ext>` y en BD solo se guarda `foto_url = /uploads/productos/<archivo>`.
- Nunca se sobrescribe un archivo: cada subida genera un nombre único.
- En edición: primero se guarda el archivo nuevo, luego se actualiza la BD y solo si esta tiene éxito se elimina el archivo anterior; si la BD falla se elimina el archivo nuevo.
- «Quitar foto» deja `foto_url = NULL` y elimina el archivo anterior.
- Solo se eliminan archivos con prefijo `/uploads/productos/` y nombre simple (sin separadores ni `..`).
- `next.config.ts` configura `experimental.serverActions.bodySizeLimit = '4mb'` para permitir fotos de hasta 3 MB.
- En Docker, `public/uploads` debe montarse como volumen persistente (p. ej. `/app/public/uploads`).
- `public/uploads/` está en `.gitignore`.

### RN-I05 — Filtros y totales

- Valores inválidos de `categoria` o `estado` en la URL se ignoran y equivalen a «Todos».
- Los filtros se combinan con AND; la búsqueda usa `ILIKE` sobre nombre y código escapando `%`, `_` y `\`.
- Los totales del pie se calculan sobre las filas visibles tras aplicar todos los filtros.

## 6. Modelo de datos utilizado

- `productos` (todas las columnas; `activo` para borrado lógico, `foto_url` para la ruta relativa).
- `categorias_producto` (lectura para pills y select).
- `proveedores` (lectura para el select e inserción cuando se crea uno nuevo desde el modal).

No requiere migraciones.

## 7. Diseño técnico y trazabilidad

- `src/app/inventario/page.tsx`: Server Component dinámico (`connection()`), lee `searchParams`, consulta y arma el pie.
- `src/app/inventario/loading.tsx`: esqueleto de carga.
- `src/app/inventario/actions.ts`: `crearProducto`, `actualizarProducto`, `cambiarActivoProducto` (Server Actions con Zod, transacción para producto + proveedor, revalidación de `/inventario`, `/nueva-venta`, `/separados`, `/consulta-precios` y `/`).
- `src/lib/inventario.ts`: helpers puros de estado de stock, filtros y resumen (apto para cliente).
- `src/lib/inventario-datos.ts`: consulta `listarInventario` con filtros SQL.
- `src/lib/proveedores-datos.ts`: `listarProveedores` (todas para el selector; el modal filtra activos y el actual inactivo).
- `src/lib/proveedores-esquema.ts`: validación compartida del proveedor nuevo.
- `src/lib/imagenes.ts`: `guardarFotoProducto` y `eliminarFotoProducto`.
- `src/components/inventario/`: `BotonNuevoProducto`, `FiltrosInventario`, `TablaInventario`, `ModalProducto`.
- `src/components/layout/navegacion.tsx` y `modulos.ts`: módulo habilitado en `/inventario`.

## 8. Errores y mensajes

- Validación por campo dentro del modal (código, nombre, categoría, proveedor, costo, precio, stock, stock mínimo, foto y datos del proveedor nuevo).
- Error general dentro del modal si falla la transacción.
- Error visible en la tabla si falla reactivar; error dentro del diálogo si falla desactivar.
- Mensaje de estado vacío cuando ningún producto coincide con los filtros.

## 9. Criterios de aceptación

- Filtros de categoría, búsqueda y estado se combinan y actualizan la URL; el pie refleja el listado filtrado.
- Crear producto con foto y proveedor nuevo crea ambos registros en una transacción y la foto es accesible por HTTP.
- Crear producto sin foto ni proveedor deja `foto_url` y `proveedor_id` en `NULL`.
- Editar con foto nueva actualiza `foto_url`, borra el archivo anterior y la URL vieja responde 404.
- «Quitar foto» borra el archivo y deja `foto_url = NULL`.
- Código duplicado muestra error por campo y no cierra el modal.
- Desactivar oculta el producto del listado y del catálogo de venta; «Inactivos» lo muestra con «Reactivar», que lo devuelve al catálogo.
- El modal no contiene switch de «Producto activo» ni en creación ni en edición.
- Funciona en modo claro/oscuro y en móvil (tarjetas y modal en una columna con scroll interno).

## 10. Limitaciones conocidas y evolución prevista

- Editar el stock directamente puede pisar una venta concurrente en otra pestaña (equipo local, riesgo aceptado).
- Las fotos no se comprimen ni redimensionan; se valida tipo y tamaño.
- Si falla el borrado físico del archivo anterior, queda un archivo huérfano en disco sin afectar la BD.
- Los proveedores se gestionan en `/proveedores`; al crear producto solo se ofrecen activos y al editar se conserva el proveedor inactivo actual marcado «(inactivo)».
- El volumen Docker de `public/uploads` se configura al crear el Dockerfile de la aplicación.
