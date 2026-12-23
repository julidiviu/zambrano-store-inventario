# SDD — Clientes

**Estado:** implementado.  
**Ruta:** `/clientes`.

## 1. Objetivo y alcance

Consultar, buscar, ordenar y actualizar los datos de los clientes que se registran desde Nueva venta o Separados.

### Incluido

- Búsqueda por cédula, nombre o teléfono (debounce 300 ms) guardada en la URL.
- Selector «Orden» con «Alfabético» (por defecto) y «Más recientes».
- Tabla con Cédula, Nombre, Teléfono, Correo, Dirección y Acciones (escritorio) o tarjetas (móvil).
- Modal de edición con cédula editable y validación de unicidad.
- Enlace habilitado en la navegación, debajo de Proveedores, con acento verde oliva propio.

### Fuera de alcance

- Crear clientes desde este módulo: solo se crean o actualizan desde Nueva venta y Separados.
- Eliminar clientes: las ventas y separados referencian `cliente_id` con `ON DELETE RESTRICT`.
- Filtros por estado u otros campos distintos de la búsqueda y el orden.
- Paginación, exportación, fusión de clientes duplicados e historial de cambios.

## 2. Precondiciones

- El usuario accede a `/clientes` desde la navegación.
- El módulo no exige caja abierta.
- No requiere migraciones: usa la tabla `clientes` existente.

## 3. Flujo funcional

1. La página lee `q` y `orden` de la URL, los valida y consulta los clientes.
2. Muestra el listado filtrado, el pie con la cantidad y el estado vacío correspondiente.
3. La acción «Editar» abre un modal precargado con los datos del cliente.
4. Al guardar se validan los campos y la unicidad de la cédula; si todo es correcto se actualiza el cliente y se refresca el listado.
5. Los cambios quedan disponibles para el autocompletado por cédula de Nueva venta y Separados.

## 4. Requisitos funcionales

- **RF-C01:** mostrar encabezado «Clientes», subtítulo «Datos registrados desde ventas y separados» y ningún botón para crear clientes.
- **RF-C02:** ofrecer búsqueda por cédula, nombre o teléfono con debounce de 300 ms; los parámetros `q` y `orden` se reflejan en la URL.
- **RF-C03:** ofrecer el selector «Orden» con «Alfabético» (por defecto) y «Más recientes».
- **RF-C04:** la tabla muestra Cédula, Nombre, Teléfono, Correo, Dirección y Acciones, únicamente con la acción Editar; los campos vacíos se muestran como «—».
- **RF-C05:** el pie muestra la cantidad de clientes del listado filtrado en singular o plural.
- **RF-C06:** el modal de edición muestra Cédula, Nombre, Teléfono, Correo y Dirección, con errores por campo.
- **RF-C07:** la cédula es editable y obligatoria; si pertenece a otro cliente se muestra «Ya existe un cliente con esa cédula.».
- **RF-C08:** no existe acción ni botón de eliminación en el módulo.

## 5. Reglas de negocio

### RN-C01 — Origen y permanencia

- Los clientes solo se crean o actualizan desde los flujos de Nueva venta y Separados; `/clientes` no inserta ni elimina filas.
- Editar un cliente actualiza únicamente la tabla `clientes`; las ventas y separados conservan su vínculo por `cliente_id`.
- No se requiere transacción: la operación modifica una sola fila y no toca dinero ni stock.

### RN-C02 — Validación de la edición

- `cedula`: obligatoria, máximo 50 caracteres, se recorta; única excluyendo al propio cliente.
- `nombre`: obligatorio, máximo 150 caracteres.
- `telefono`: obligatorio, máximo 50 caracteres; sin formato obligatorio.
- `correo`: opcional, máximo 150 caracteres; si se ingresa debe tener formato válido.
- `direccion`: opcional, máximo 300 caracteres.
- Los campos opcionales vacíos se guardan como `NULL`.
- La unicidad de la cédula se valida en aplicación y se respalda con el `UNIQUE` de la base de datos; una violación concurrente devuelve el mismo error por campo.

### RN-C03 — Búsqueda y orden

- La búsqueda compara por coincidencia parcial `nombre`, `cedula` y `telefono` con `ILIKE`, escapando `%`, `_` y `\`.
- Si el texto contiene dígitos, también compara cédula y teléfono normalizados a dígitos, ignorando puntos, espacios, guiones u otros caracteres no numéricos (p. ej. «1000» encuentra «1.000.000»).
- Un término de hasta 100 caracteres se conserva en `?q=`.
- «Alfabético» ordena por `nombre` ascendente y luego `id`; es el valor por defecto y se omite en la URL.
- «Más recientes» ordena por `creado_en` descendente y luego `id` descendente, y se conserva en `?orden=RECIENTES`.
- Un valor de `orden` inválido equivale a «Alfabético».

### RN-C04 — Efecto en otros módulos

- El autocompletado de Nueva venta y Separados consulta `clientes` por cédula; tras editar, usa los datos nuevos.
- Si se cambia la cédula, buscar la cédula anterior en esos flujos tratará al cliente como nuevo.
- Los flujos de Nueva venta y Separados pueden sobrescribir posteriormente nombre, teléfono, correo o dirección según sus propias reglas de upsert.

## 6. Modelo de datos utilizado

- `clientes`: `id`, `cedula` (única), `nombre`, `telefono`, `correo`, `direccion`, `creado_en`.
- `ventas.cliente_id` y `separados.cliente_id`: referencias existentes con `ON DELETE RESTRICT`; no se modifican.

No requiere migraciones.

## 7. Diseño técnico y trazabilidad

- `src/app/clientes/page.tsx`: Server Component dinámico (`connection()`), lee `searchParams` y consulta el listado.
- `src/app/clientes/loading.tsx`: esqueleto de carga.
- `src/app/clientes/actions.ts`: `actualizarCliente` (Server Action con Zod, validación de unicidad y revalidación de `/clientes` y `/`).
- `src/lib/clientes.ts`: tipos, filtros de orden y helpers puros (apto para cliente).
- `src/lib/clientes-datos.ts`: `buscarClientePorCedula` y `listarClientesTabla` (consultas SQL).
- `src/lib/clientes-esquema.ts`: `esquemaCliente` para la validación de edición.
- `src/app/api/clientes/route.ts`: usa `buscarClientePorCedula` desde `clientes-datos.ts`.
- `src/components/clientes/`: `FiltrosClientes`, `TablaClientes`, `ModalCliente`.
- `src/components/layout/navegacion.tsx`, `modulos.ts` y `src/app/globals.css`: módulo «Clientes» habilitado en `/clientes` con acento verde oliva.

## 8. Errores y mensajes

- Validación por campo dentro del modal: «Ingresa la cédula del cliente.», «La cédula es demasiado larga.», «Ingresa el nombre del cliente.», «El nombre es demasiado largo.», «Ingresa el teléfono del cliente.», «El teléfono es demasiado largo.», «El correo es demasiado largo.», «Ingresa un correo válido.», «La dirección es demasiado larga.».
- Cédula duplicada: «Ya existe un cliente con esa cédula.».
- Cliente inexistente al guardar: «El cliente ya no existe.».
- Error general dentro del modal si falla la escritura en base de datos.
- Estados vacíos: «No hay clientes registrados.» o «No hay clientes que coincidan con la búsqueda.».

## 9. Criterios de aceptación

- El módulo no muestra botón «Nuevo cliente» ni acción «Eliminar»; cada fila solo ofrece Editar.
- La tabla muestra las columnas en el orden Cédula, Nombre, Teléfono, Correo, Dirección y Acciones; los campos vacíos se ven como «—».
- La búsqueda encuentra por nombre, por cédula y por dígitos del teléfono, ignorando formato; se refleja en `?q=`.
- El selector «Orden» cambia entre alfabético y más recientes, se refleja en `?orden=RECIENTES` y un valor inválido vuelve a alfabético.
- Editar un cliente permite cambiar la cédula; una cédula de otro cliente muestra error por campo y no guarda.
- Cédula, nombre y teléfono vacíos muestran error por campo; correo y dirección vacíos se guardan como `NULL`.
- Un cliente creado desde Nueva venta sin correo ni dirección se puede editar sin completarlos.
- Tras guardar, el listado se actualiza y `GET /api/clientes?cedula=…` devuelve los datos nuevos.
- Funciona en modo claro/oscuro y en móvil (tarjetas sin desbordamiento horizontal y modal en una columna con scroll interno).

## 10. Limitaciones conocidas y evolución prevista

- Los flujos de Nueva venta y Separados pueden sobrescribir datos editados en este módulo (por ejemplo, Separados reemplaza correo y dirección con lo ingresado).
- Cambiar una cédula no migra nada más: la cédula anterior deja de encontrar al cliente en el autocompletado y se tratará como cliente nuevo si se vuelve a usar.
- La unicidad de cédula es literal sobre el texto recortado: «1.000.000» y «1000000» podrían coexistir como dos filas; la búsqueda normalizada encontraría ambas.
- La búsqueda normalizada no usa índice; es suficiente para el volumen local de clientes.
- Sin paginación: el listado muestra todos los clientes que cumplen la búsqueda.
- Un cliente con `cedula = NULL` (solo posible por datos heredados o carga manual) se muestra con «—» y deberá recibir una cédula para poder guardar la edición.
