# AGENTS.md — Sistema POS e Inventario Local

Sistema punto de venta (POS) y gestión de inventario, caja, gastos y separados diseñado para operar de forma local-first en el computador de una tienda de ropa, marroquinería y perfumes en Colombia. Su objetivo es garantizar un control exacto de efectivo, saldos digitales, existencias y abonos sin depender de internet.

## Stack y estructura
- **Frontend / Backend:** Next.js 16.5.1 (App Router), React 19.3.1, TypeScript estricto y Tailwind CSS 4.3.3 (vía `@tailwindcss/turbopack`). React Compiler activo (`next.config.ts`).
- **Base de datos (próximo paso):** PostgreSQL 17 (corriendo en Docker local) + Drizzle ORM (`postgres` driver) + validación con Zod.
- **Estructura base:**
  - `src/app/`: Rutas del App Router, layouts y páginas por módulo (`inicio`, `nueva-venta`, `consulta-precios`, `caja`, `gastos`, `separados`, `inventario`, `proveedores`, `historial-ventas`, `historial-separados`).
  - `src/db/`: Esquema de Drizzle, conexión y migraciones (se creará en la siguiente fase).
  - `public/uploads/`: Almacenamiento local de fotografías de productos (persistido mediante volumen en Docker).

## Comandos
- Desarrollo local: `npm run dev`
- Compilar producción: `npm run build`
- Iniciar producción: `npm run start`
- Linter: `npm run lint` (ejecuta `eslint` directamente; no usar `next lint`)

## Convenciones
- **Idioma:** Todo el código (variables, funciones, tablas, columnas) y la interfaz de usuario (textos, etiquetas, mensajes de error) deben escribirse en **español**.
- **Mutaciones y consultas:** Usar Server Components para lectura de datos y Server Actions validadas con Zod para mutaciones.
- **Moneda:** Pesos colombianos (COP). Almacenar siempre como números enteros (`integer`) sin decimales y formatear en UI con separador de miles (ej. `$ 149.000`).
- **Imágenes:** Preferir etiquetas `<img>` estándar o rutas locales simples para archivos subidos en `public/uploads` sin optimización remota.

## Esquema de base de datos (decisiones confirmadas)
- **Llaves primarias:** `integer generated always as identity` en las 11 tablas.
- **Fechas:** `timestamptz` en BD (UTC); conversión y presentación en `America/Bogota` en la app.
- **Consecutivos:** secuencias PostgreSQL globales y permanentes `ventas_numero_seq` y `separados_numero_seq`, desde 1 y formateadas con 4 dígitos (`V-0001`, `SEP-0001`); se aceptan huecos si una transacción falla y los números nunca se reutilizan.
- **Integridad referencial:** `ON DELETE RESTRICT` en todas las FK; el único borrado físico permitido es el de `gastos` desde su pantalla (ninguna tabla lo referencia). Soft delete con `activo` solo en `proveedores` y `productos`.
- **Restricciones e índices:** `CHECK` estrictos (stock y montos no negativos, `cantidad > 0`, `0 <= descuento <= subtotal`, `total = subtotal - descuento`, saldos >= 0, estados/métodos/categorías válidos, coherencia de cierre de caja, `numero_abono` entre 1 y 3), índice único parcial para garantizar una sola sesión `ABIERTA`, `UNIQUE (separado_id, numero_abono)` e índices en FKs y columnas de filtro (`fecha`, `estado`).
- **Historial de precios:** `detalle_ventas` y `detalle_separados` guardan `precio_unitario` y `costo_unitario` congelados al momento de la operación.
- **Estadísticas de ventas de Inicio:** Ventas de hoy, ventas por hora, últimos 7 días y top/menos productos 30 días cuentan cada separado `PAGADO` como una venta por su `total` completo, en la fecha y hora de su último abono (cuando quedó pagado), no en su fecha de creación. No se duplica en `ventas` ni en Historial de ventas; Caja sigue registrando los abonos cuando se reciben.
- **Pagos:** un solo `metodo_pago` por venta, gasto o abono (sin pagos mixtos).

## Reglas de dominio / trampas conocidas
- **Modelo de datos de 11 tablas:** El sistema se sustenta estrictamente en 11 entidades: `proveedores`, `categorias_producto`, `productos`, `clientes`, `sesiones_caja`, `gastos`, `ventas`, `detalle_ventas`, `separados`, `detalle_separados` y `abonos_separado`.
- **Sesiones de caja continuas:** Solo puede existir **una** sesión en estado `ABIERTA` a la vez. Toda venta, gasto, abono, creación o anulación de separado exige una caja abierta; ventas, gastos y abonos se vinculan a su `sesion_caja_id` (incluido el abono inicial obligatorio del separado; la anulación solo exige la caja abierta y no registra movimientos de dinero). Si el usuario olvida cerrar la caja al final del día y apaga el equipo, la sesión permanece `ABIERTA` al día siguiente y sigue acumulando movimientos hasta que se cierre manualmente. La etiqueta «Caja abierta · desde…» muestra solo la hora si la apertura es del día actual en Bogotá; si es de otro día, muestra fecha (y año si cambió) + hora mediante `formatearAperturaCajaBogota`.
- **Arqueo de caja sin conteo de billetes:** No existe contador de denominaciones; la caja separa únicamente **Efectivo** (`EFECTIVO`) y **Digital** (`TARJETA`, `NEQUI`, `DAVIPLATA`, `TRANSFERENCIA`).
- **Categorías de gastos fijas:** No llevan tabla propia; se controlan por diccionario/enum en código y restricción en BD con exactamente estas 9 opciones: `Arriendo`, `Administración`, `Servicios`, `Cámara de comercio`, `Insumos de aseo`, `Empaques`, `Nómina`, `Devoluciones`, `Otros`.
- **Gastos:** Se registran únicamente con caja abierta y se vinculan a su sesión. Solo se pueden eliminar gastos de la caja abierta (borrado físico con confirmación, en transacción y bloqueando la sesión); los gastos de cajas cerradas no se pueden borrar. Caja calcula sus totales sumando `gastos`, así que eliminar un gasto de la caja abierta devuelve automáticamente su monto al esperado.
- **Estado dinámico del inventario:** No guardar `Activo`, `Bajo mínimo` o `Agotado` como columna fija en `productos`. Calcularlo siempre según `stock` y `stock_minimo` (`stock === 0` -> Agotado; `stock <= stock_minimo` -> Bajo mínimo; resto -> Activo).
- **Clientes:** En BD, `nombre`, `telefono`, `correo` y `direccion` son nullable (cadenas vacías se normalizan a `NULL`) y `cedula` es `TEXT NULL UNIQUE` (usada para buscar y autocompletar clientes). En **Nueva venta** los datos del cliente (cédula, nombre, teléfono) son opcionales: si los tres están vacíos, `venta.cliente_id = NULL`; si se ingresa cédula, nombre y teléfono son obligatorios (no se permiten nombre/teléfono sin cédula), se busca por cédula, se crea o actualiza el cliente (conservando correo y dirección existentes) y se vincula a la venta. En **Separados** son obligatorios `cedula`, `nombre`, `telefono` y `direccion` (`correo` opcional); si la cédula ya existe, se actualizan sus datos con lo ingresado (correo vacío queda `NULL`) y se vincula al separado. En **Clientes** (`/clientes`) solo se consultan, buscan (cédula, nombre o teléfono) y editan clientes existentes: no se crean ni se eliminan; la cédula es editable y única, cédula/nombre/teléfono son obligatorios y correo/dirección opcionales; el orden es alfabético por defecto o «Más recientes».

## Reglas permanentes de UI
- Todo módulo debe funcionar y verse bien en **modo claro y oscuro** y ser **responsive** (móvil y escritorio).
- Marca fija en la navegación: ícono + `Inventario` y debajo `Zambrano Store` (nunca "Punto de venta").
- La barra lateral **no** muestra usuario, administrador ni roles; el sistema no maneja usuarios.
- Los mocks del usuario son la referencia visual; adaptarlos a los tokens semánticos de `src/app/globals.css` y componentes reutilizables, sin colores sueltos.
- Navegación compartida entre sidebar y menú móvil en `src/components/layout/navegacion.tsx`; los módulos aún no implementados se muestran deshabilitados.
- Identidad de color por módulo («aura de módulo»): cada módulo, aunque esté deshabilitado, muestra su chip de color en la barra lateral; el activo usa píldora profunda, chip sólido y halo en el panel derecho. Al habilitar un módulo nuevo, agregar su `href` en `src/components/layout/navegacion.tsx` y su ruta en `src/components/layout/modulos.ts` (el color ya está definido para los 12 módulos). Los estilos usan `color-mix()`, así que el navegador local debe ser una versión actual de Chrome/Edge.
- Sin columna de género en `productos`: no mostrar etiquetas Hombre/Mujer en tarjetas salvo que se agregue al esquema (previo acuerdo).
- **Consulta de precios:** Es una vista de solo lectura (`SELECT`), nunca realiza escrituras.
- **Reglas estrictas de Separados:**
  1. Requieren caja abierta y un cliente con `cedula`, `nombre`, `telefono` y `direccion` obligatorios (`correo` opcional).
  2. Descuentan el `stock` de los productos **en el momento en que se crea el separado** y registran obligatoriamente un abono inicial (`numero_abono = 1`) vinculado a la sesión de caja abierta.
  3. Admiten **máximo 3 abonos** por separado (`numero_abono` del 1 al 3); el abono inicial cuenta como 1. En el abono #3 el sistema exige saldar la totalidad del saldo restante.
  4. Tienen un plazo de **30 días calendario**; vencen a las 23:59:59 `America/Bogota` del día 30 y pasan de `PENDIENTE` a `VENCIDO` mediante transición perezosa al consultar o mutar separados, **sin devolver el stock automáticamente**.
  5. Un separado en estado `VENCIDO` aún puede recibir abonos parciales o liquidación total si el cliente se presenta, respetando el límite de 3 pagos y con caja abierta.
  6. El stock de los productos apartados **únicamente** regresa al inventario cuando el usuario ejecuta explícitamente la acción de **Anular separado** (estado `ANULADO`). Solo se permite anular desde `PENDIENTE` o `VENCIDO` con caja abierta (un separado `PAGADO` o `ANULADO` no se puede anular); los abonos previos quedan en el historial. Anular no reembolsa dinero automáticamente ni crea gastos: si el usuario decide devolverlo, lo registra manualmente como un gasto (categoría `Devoluciones`).

## Despliegue local (Docker)
- `docker-compose.yml` deja iniciados automáticamente `postgres` y `app` al encender el PC (Docker Desktop al iniciar sesión + `restart: unless-stopped`) y ejecuta la **versión compilada** (`next build` + `next start`, nunca `next dev`). `migrador` es de un solo uso: aplica `drizzle-kit migrate` y crea las 7 categorías base solo si `categorias_producto` está vacía.
- La app se publica en `0.0.0.0:${APP_PORT:-3000}` para PC y celular en la red local; PostgreSQL solo escucha en `127.0.0.1:${POSTGRES_PORT:-5432}`. El sistema no maneja usuarios ni roles: no agregar login.
- Volúmenes nombrados fijos: `zambrano-store-inventario_postgres_data` (BD), `zambrano-store-uploads` (`/app/public/uploads`) y `zambrano-store-respaldos` (`/app/datos/respaldos`). Nunca usar `docker compose down -v` en producción.
- El `README.md` documenta instalación, `.env`, autoarranque, acceso por red local/firewall, actualización (`docker compose up -d --build`) y respaldos.

## Forma de trabajar
- Usar **modo Plan** antes de implementar cambios estructurales, migraciones de base de datos o lógica transaccional.
- Avanzar en bloques pequeños y verificables (primero documentación, luego base de datos, luego acciones de servidor y finalmente módulos de UI).
- Al terminar cada tarea, resumir brevemente qué archivos se crearon/modificaron y cómo probarlos.

## Límites
- ✅ **Siempre:**
  - Usar transacciones atómicas (`db.transaction`) cuando una operación modifique dinero y stock simultáneamente (ventas, separados, abonos, anulaciones).
  - Guardar copia del `precio_unitario` y `costo_unitario` en los detalles de venta/separado para proteger el historial ante futuros cambios de precio.
  - Actualizar `MEMORY.md` al terminar cada tarea.
- ⚠️ **Pregunta antes:**
  - Instalar cualquier dependencia nueva no acordada.
  - Modificar la estructura de las 11 tablas definidas o alterar reglas de negocio.
  - Eliminar archivos o reiniciar volúmenes de base de datos.
- 🚫 **Nunca:**
  - Exponer o commitear archivos `.env`, credenciales o datos reales de clientes.
  - Descontar o devolver stock fuera de una transacción validada.
  - Crear tablas extra para categorías de gastos o estados calculados de productos.
  - Reutilizar números de consecutivos o borrar físicamente ventas, separados, abonos o sus detalles (solo `gastos` admite borrado físico).

## Verificación
- Comprobar que `npm run lint` y `npm run build` pasen sin errores de TypeScript antes de dar por cerrada cualquier fase de código.
- Verificar en base de datos que toda venta, separado o anulación refleje el cambio exacto en `productos.stock` y en los totales de `sesiones_caja`.

## Memoria
- Al empezar, lee `MEMORY.md` para conocer el estado del proyecto y las decisiones tomadas.
- Al terminar una tarea, actualízalo: estado actual, decisiones importantes (con su porqué) y errores a evitar.
- Mantenlo breve (máximo ~50 líneas): resume o elimina lo que ya no aporte.
- Si algo se convierte en una regla permanente, propón moverlo a `AGENTS.md` en lugar de dejarlo en la memoria.
- No guardes nunca datos sensibles (claves, tokens, datos personales).
- **Siempre:** actualizar `MEMORY.md` al terminar cada tarea.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
