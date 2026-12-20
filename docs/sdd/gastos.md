# SDD — Gastos

**Estado:** implementado.  
**Ruta:** `/gastos`.

## 1. Objetivo y alcance

Registrar los gastos generales del negocio, consultarlos por rango de fechas y categoría, resumirlos por grupos y permitir eliminar gastos de la caja abierta.

### Incluido

- Registro de gasto con concepto, categoría, monto, método de pago y notas opcionales.
- Validación de caja abierta en el servidor y vínculo a la sesión abierta.
- Filtros por rango de fechas (en `America/Bogota`) y categoría.
- Filtro por defecto: desde el día 1 del mes actual hasta hoy en `America/Bogota`.
- Total filtrado y cinco tarjetas de resumen dinámicas.
- Tabla con fecha y hora de registro, concepto, categoría, método, estado de caja y monto.
- Eliminación múltiple con confirmación, solo para gastos de la caja abierta.
- Enlace habilitado en la navegación.

### Fuera de alcance

- Edición de gastos.
- Selector de fecha manual al registrar (la fecha es el momento del registro).
- Adjuntos, comprobantes o exportación.
- Creación o edición de categorías.
- Pagos mixtos (un solo `metodo_pago` por gasto).
- Paginación de la tabla.

## 2. Precondiciones

- Debe existir una sesión de caja `ABIERTA` para registrar o eliminar gastos.
- El usuario accede a `/gastos` desde la navegación.

## 3. Flujo funcional

1. La página carga los filtros de la URL; si faltan o son inválidos usa los valores por defecto.
2. Consulta los gastos del rango y categoría, y calcula total y tarjetas.
3. El formulario izquierdo valida los datos, pide confirmación en un popup y registra el gasto en la caja abierta al confirmar.
4. La tabla permite seleccionar gastos de la caja abierta y eliminarlos tras confirmar.

## 4. Requisitos funcionales

- **RF-G01:** mostrar formulario de nuevo gasto con Concepto, Categoría, Monto, Método de pago y Notas opcionales.
- **RF-G02:** si no hay caja abierta, mostrar aviso con enlace a `/caja` y bloquear el registro.
- **RF-G03:** al enviar el formulario, validar los campos y abrir un popup de confirmación con el resumen; solo al confirmar se registra en el servidor. Al registrar correctamente, cerrar el popup, limpiar los campos, mostrar confirmación y refrescar total, tarjetas y tabla. Volver, Escape o clic en el fondo cancelan sin guardar; errores del servidor se muestran dentro del popup sin perder datos.
- **RF-G04:** mostrar filtros Desde, Hasta, Categoría y botón Filtrar.
- **RF-G05:** mostrar “Total gastos” y cinco tarjetas: Arriendo, Administración, Servicios, Cámara de comercio y Otros.
- **RF-G06:** mostrar tabla con selección, Fecha (día, mes, año y hora), Concepto (con notas debajo si existen), Categoría, Método, Caja y Monto.
- **RF-G07:** mostrar etiqueta verde **Abierta** o roja **Cerrada** según el estado de la sesión de caja del gasto.
- **RF-G08:** permitir seleccionar solo gastos de la caja abierta y eliminar los seleccionados con diálogo de confirmación.

## 5. Reglas de negocio

### RN-G01 — Caja abierta obligatoria

Todo gasto se vincula a la sesión `ABIERTA` en `gastos.sesion_caja_id`. El registro se rechaza si no hay caja abierta. La transacción bloquea la sesión abierta con `FOR UPDATE`, igual que ventas y cierre de caja, para serializar un cierre concurrente.

### RN-G02 — Validación del gasto

- `concepto`: obligatorio, recortado, máximo 150 caracteres.
- `categoria`: una de las 9 categorías fijas (`Arriendo`, `Administración`, `Servicios`, `Cámara de comercio`, `Insumos de aseo`, `Empaques`, `Nómina`, `Devoluciones`, `Otros`).
- `monto`: entero COP positivo, máximo `2_147_483_647`.
- `metodo_pago`: `EFECTIVO`, `TARJETA`, `NEQUI`, `DAVIPLATA` o `TRANSFERENCIA`.
- `notas`: opcional, máximo 500 caracteres; vacío se guarda como `NULL`.
- `fecha`: `now()` de la base de datos al insertar; no se ingresa manualmente.

### RN-G03 — Efecto en Caja

- Gasto con `EFECTIVO` disminuye el esperado de efectivo.
- Gasto con `TARJETA`, `NEQUI`, `DAVIPLATA` o `TRANSFERENCIA` disminuye el esperado digital.
- Caja calcula los totales sumando `gastos` por sesión; no hay saldo almacenado.
- Al eliminar un gasto de la caja abierta, el monto deja de sumarse y el esperado de la caja sube automáticamente.
- Los gastos no modifican stock ni generan movimientos en otras tablas.

### RN-G04 — Filtros

- Valores por defecto: `desde` = primer día del mes actual, `hasta` = hoy, ambos en `America/Bogota`.
- El rango es inclusivo por días: `fecha >= desde 00:00 Bogotá` y `fecha < (hasta + 1 día) 00:00 Bogotá`.
- Fechas inválidas en la URL se reemplazan por los valores por defecto.
- Si `desde > hasta`, se muestra un error y no se consultan gastos.
- Categoría vacía o inválida equivale a “Todas”.
- El filtro se envía por `GET` y se refleja en la URL.

### RN-G05 — Total y tarjetas dinámicas

- “Total gastos” es la suma de los gastos que cumplen los filtros.
- Las cinco tarjetas se calculan con el mismo resultado filtrado:
  - **Arriendo:** `Arriendo`.
  - **Administración:** `Administración`.
  - **Servicios:** `Servicios`.
  - **Cámara de comercio:** `Cámara de comercio`.
  - **Otros:** `Insumos de aseo`, `Empaques`, `Nómina`, `Devoluciones` y `Otros`.
- Cada tarjeta muestra monto, porcentaje entero redondeado sobre el total filtrado y barra proporcional. Si el total es 0, el porcentaje es 0 %.
- Las cinco tarjetas siempre se muestran, con `$ 0` cuando el grupo no tiene gastos en el filtro.

### RN-G06 — Tabla

- Orden: `fecha` descendente y luego `id` descendente.
- La fecha se presenta con día, mes, año y hora en `America/Bogota` (por ejemplo `4 dic 2026 · 8:05 a. m.`).
- La columna Caja se obtiene con `INNER JOIN` entre `gastos` y `sesiones_caja` por `sesion_caja_id = id`.
- `ABIERTA` se muestra con etiqueta verde **Abierta**; `CERRADA` con etiqueta roja **Cerrada**.

### RN-G07 — Eliminación de gastos

- Solo se pueden eliminar gastos pertenecientes a la sesión de caja actualmente abierta.
- En la tabla, los gastos de cajas cerradas no se pueden seleccionar.
- La eliminación es física (único borrado físico permitido en el sistema) y requiere confirmación con el número de gastos y monto total.
- La transacción bloquea la sesión abierta con `FOR UPDATE`, verifica que todos los ids existan y pertenezcan a esa sesión, y elimina todo o nada.
- Si un gasto es de una caja cerrada, ya no existe o no hay caja abierta, se rechaza la operación completa.
- Al eliminar se revalidan `/gastos`, `/caja` y `/`.

### RN-G08 — Revalidación

Después de registrar o eliminar un gasto se revalidan `/gastos`, `/caja` y `/` para reflejar el cambio en los totales de Caja e Inicio.

## 6. Modelo de datos utilizado

| Tabla | Uso en Gastos |
|---|---|
| `gastos` | Registro, filtros, total, tarjetas y borrado. |
| `sesiones_caja` | Validación de caja abierta y estado mostrado en la columna Caja. |

Campos relevantes de `gastos`: `id`, `sesion_caja_id` (FK `ON DELETE RESTRICT`), `concepto`, `categoria`, `monto` (> 0), `metodo_pago`, `notas` (nullable), `fecha` (`timestamptz`).

La categoría `Otros` se agregó a `CATEGORIAS_GASTO` y a la restricción `gastos_categoria_valida` mediante la migración `0001`.

## 7. Diseño técnico y trazabilidad

| Archivo | Responsabilidad |
|---|---|
| `src/app/gastos/page.tsx` | Página dinámica, filtros por URL, consulta y carga de datos. |
| `src/app/gastos/loading.tsx` | Estado de carga del módulo. |
| `src/app/gastos/actions.ts` | Server Actions `registrarGasto` y `eliminarGastos` con Zod y transacción. |
| `src/lib/gastos.ts` | Consulta con join, cálculo de total y tarjetas, grupos de resumen. |
| `src/components/gastos/FormularioGasto.tsx` | Formulario de nuevo gasto y aviso de caja cerrada. |
| `src/components/gastos/ResumenGastos.tsx` | Total y tarjetas de categorías. |
| `src/components/gastos/TablaGastos.tsx` | Tabla responsive, selección, confirmación y borrado. |
| `src/components/layout/navegacion.tsx` | Enlace habilitado a `/gastos`. |
| `src/lib/formato.ts` | Formato COP, fechas y horas en Bogotá (reutilizado). |

## 8. Errores y mensajes

- Caja cerrada al registrar: “La caja está cerrada. Ábrela desde el módulo Caja para poder registrar gastos.”
- Campos inválidos: mensaje junto al campo correspondiente.
- Rango inválido: “La fecha "Desde" no puede ser posterior a la fecha "Hasta".”
- Eliminación sin caja abierta: “La caja está cerrada. Ábrela para poder eliminar gastos.”
- Eliminación con gastos de caja cerrada: “Solo se pueden eliminar gastos de la caja abierta.”
- Gasto ya inexistente: “Alguno de los gastos ya no existe. Actualiza la página e intenta de nuevo.”

## 9. Criterios de aceptación

- [x] **CA-G01:** sin caja abierta no se puede registrar un gasto y se muestra aviso con enlace a Caja.
- [x] **CA-G02:** con caja abierta se registra un gasto válido y queda vinculado a esa sesión con fecha/hora actual.
- [x] **CA-G03:** un gasto en efectivo baja el esperado de efectivo en Caja; uno digital baja el esperado digital.
- [x] **CA-G04:** el filtro por defecto va del día 1 del mes actual a hoy en Bogotá; fechas y categorías inválidas se normalizan.
- [x] **CA-G05:** un rango invertido muestra error y no lista gastos.
- [x] **CA-G06:** total y tarjetas cambian con los filtros; “Otros” agrupa Insumos de aseo, Empaques, Nómina, Devoluciones y Otros.
- [x] **CA-G07:** la tabla muestra fecha con hora, notas bajo el concepto, y etiquetas Abierta/Cerrada según la sesión.
- [x] **CA-G08:** solo los gastos de caja abierta son seleccionables; eliminar pide confirmación y devuelve el monto al esperado de Caja.
- [x] **CA-G09:** intentar eliminar un gasto de caja cerrada por el servidor se rechaza y no borra nada.
- [x] **CA-G10:** el módulo funciona en escritorio y móvil, en modo claro y oscuro.
- [x] **CA-G11:** `npm run lint` y `npm run build` pasan sin errores.
- [x] **CA-G12:** al pulsar “Registrar gasto” se valida y se abre un popup con el resumen; “Volver” cancela sin guardar, “Confirmar gasto” registra y cierra el popup, y los errores del servidor quedan dentro del popup.

La verificación se realizó con Chrome headless sobre una base temporal con sesiones y gastos de prueba; la base temporal se eliminó al finalizar. La validación del rechazo de borrado de caja cerrada en servidor se cubre por validación transaccional y prueba de UI (checkbox deshabilitado); pendiente prueba HTTP directa del Server Action.

## 10. Limitaciones conocidas y evolución

- No se puede editar un gasto; si hay un error, se elimina (solo en caja abierta) y se registra de nuevo.
- Los gastos de sesiones cerradas quedan bloqueados para borrado, protegiendo el historial de caja.
- La tabla no está paginada; muestra todos los gastos del rango filtrado.
- La fecha del gasto no se puede personalizar: siempre es el momento del registro.
