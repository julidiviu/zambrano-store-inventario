# SDD — Caja

**Estado:** implementado.  
**Ruta:** `/caja`.  
**Vistas:** `Turno actual` e `Historial`.

## 1. Objetivo y alcance

Controlar la apertura y el cierre de la caja del negocio, mostrar el resumen del turno abierto y conservar el historial de sesiones cerradas con su desglose por medio de pago.

La caja separa únicamente dos medios:

- **Efectivo:** pagos con método `EFECTIVO`.
- **Digital:** `TARJETA`, `NEQUI`, `DAVIPLATA` y `TRANSFERENCIA`.

### Incluido

- Apertura con base inicial de efectivo y base inicial digital.
- Precarga de las bases de la última caja cerrada.
- Resumen del turno actual con base, ventas, abonos, gastos y esperado por medio.
- Cierre con confirmación e irreversible.
- Historial de sesiones cerradas con filtro por fecha de apertura.
- Detalle expandible por sesión con el mismo desglose del turno.
- Enlaces desde la navegación, Inicio y Nueva venta.

### Fuera de alcance

- Conteo de denominaciones (billetes y monedas).
- Registro de dinero contado al cierre y cálculo de diferencias.
- Reapertura de una sesión cerrada.
- Desglose individual por Nequi, Daviplata, tarjeta o transferencia dentro de Caja.
- Actualización automática entre pestañas.
- Paginación del historial.

## 2. Reglas de negocio

### RN-C01 — Una sola caja abierta

Solo puede existir una sesión `ABIERTA` a la vez. La base lo garantiza con el índice único parcial `sesiones_caja_una_abierta_idx`. Si dos pestañas intentan abrir, una gana y la otra recibe un aviso.

### RN-C02 — Bases iniciales

- Al abrir se exigen `base_efectivo` y `base_digital` como enteros COP no negativos; se permite `0`.
- Los campos se precargan con las bases de la sesión cerrada más reciente; si no hay ninguna, con `0`.
- El usuario puede cambiarlas antes de abrir.
- Las bases no son ventas ni gastos: son el dinero inicial del turno y quedan guardadas en la sesión.

### RN-C03 — Esperado por medio

Para cada medio:

```text
esperado = base_inicial + ventas + abonos_de_separados − gastos
```

- Las ventas y abonos se separan según `metodo_pago`.
- Los gastos se muestran como egreso negativo cuando son mayores que cero.
- Si el esperado resulta negativo, se muestra tal cual; no se convierte a cero.
- No hay un total combinado entre efectivo y digital: son dos cajas independientes.

### RN-C04 — Cierre sin arqueo ni diferencias

- Cerrar caja pide confirmación, muestra los esperados de ambos medios y advierte que la acción es irreversible.
- Al confirmar se guarda `estado = 'CERRADA'` y `fecha_cierre = now()`.
- No se piden montos contados ni se calculan diferencias.
- Los campos `real_efectivo_cierre` y `real_digital_cierre` se mantienen en `NULL`.
- Cerrar con cero movimientos está permitido.

### RN-C05 — Cierre irreversible

Una sesión cerrada no se reabre. Si se cierra por error, se debe abrir una caja nueva; el historial conservará ambas sesiones por separado.

### RN-C06 — Integridad con otros módulos

Toda venta, gasto, abono o creación de separado exige una caja abierta y se vincula a su `sesion_caja_id`. Las acciones de otros módulos deben validar la caja abierta dentro de su propia transacción. Caja no crea esos movimientos: solo los agrega para calcular los totales.

Si una venta y un cierre ocurren al mismo tiempo, ambos bloquean la fila de la sesión abierta; la operación se serializa. Si el cierre gana, la venta se rechaza; si la venta gana, queda incluida antes del cierre.

### RN-C07 — Historial por fecha de apertura

- Solo muestra sesiones `CERRADA`; la sesión abierta no aparece.
- El filtro **Desde / Hasta** se aplica sobre `fecha_apertura` en `America/Bogota`.
- Ambos extremos son inclusivos: se compara desde las 00:00:00 del día inicial hasta antes de las 00:00:00 del día siguiente al final.
- Por defecto se muestran los últimos 7 días calendario, incluido hoy en Bogotá.
- El orden es por apertura descendente y luego por id descendente.
- Si la fecha “Desde” es posterior a “Hasta”, se muestra un error y no se consultan sesiones.
- Valores de fecha inválidos en la URL se reemplazan por los valores por defecto.

### RN-C08 — Presentación de fechas

- **Mismo día:** la columna Fecha muestra la fecha completa (`4 dic 2026`) y Apertura/Cierre muestran solo la hora.
- **Varios días del mismo año:** Fecha muestra el rango (`6 dic – 8 dic 2026`); Apertura y Cierre incluyen día y mes (`6 dic · 8:05 a. m.`).
- **Varios años:** cada extremo incluye el año (`31 dic 2025 – 2 ene 2026`).
- Las horas se presentan en formato de 12 horas con `America/Bogota`.

### RN-C09 — Columnas y detalle

- Resumen de la tabla: Fecha, Apertura, Cierre, Ventas y Gastos.
- Ventas es la suma de todas las ventas de la sesión, en efectivo y digital.
- Gastos es la suma de todos los gastos de la sesión, en efectivo y digital.
- Abonos no tiene columna propia en el resumen; aparece al expandir.
- Al expandir se muestran dos tarjetas, Efectivo y Digital, con Base inicial, Ventas, Abonos de separados, Gastos / egresos y Esperado al cierre.
- No existen columnas “Diferencia en efectivo” ni “Diferencia digital”.

## 3. Modelo de datos utilizado

| Tabla | Uso en Caja |
|---|---|
| `sesiones_caja` | Estado, fechas de apertura/cierre, bases y campos de cierre real (sin uso). |
| `ventas` | Ventas de la sesión agrupadas por método de pago (`EFECTIVO` vs. no efectivo). |
| `gastos` | Gastos de la sesión agrupados por método de pago. |
| `abonos_separado` | Abonos de separados de la sesión agrupados por método de pago. |

Campos y restricciones relevantes:

- `estado` solo admite `ABIERTA` o `CERRADA`.
- Una sesión `ABIERTA` no tiene `fecha_cierre`; una `CERRADA` sí.
- `fecha_cierre >= fecha_apertura`.
- Bases y cierre real no negativos.
- Los campos `real_*_cierre` solo pueden tener valor cuando la sesión está cerrada; Caja los deja siempre en `NULL`.
- Índice único parcial para una sola sesión abierta e índices por estado y fecha de apertura.
- FKs de movimientos hacia `sesiones_caja` con `ON DELETE RESTRICT`.

## 4. Diseño técnico y trazabilidad

| Archivo | Responsabilidad |
|---|---|
| `src/app/caja/page.tsx` | Página dinámica, pestañas por URL, filtros y carga de datos. |
| `src/app/caja/actions.ts` | Server Actions `abrirCaja` y `cerrarCaja` con Zod y transacción. |
| `src/app/caja/loading.tsx` | Estado de carga del módulo. |
| `src/lib/caja.ts` | Resumen de sesión, flujos agrupados, historial y últimas bases. |
| `src/lib/formato.ts` | Fechas y horas en Bogotá, claves de día, suma de días y formato COP. |
| `src/components/caja/TurnoActual.tsx` | Decide entre estado cerrado y resumen abierto. |
| `src/components/caja/AperturaCaja.tsx` | Aviso de caja cerrada y formulario de bases. |
| `src/components/caja/CerrarCaja.tsx` | Botón y diálogo de confirmación de cierre. |
| `src/components/caja/TarjetaResumenMedio.tsx` | Tarjeta reutilizable de efectivo o digital. |
| `src/components/caja/HistorialCajas.tsx` | Filtros, filas expandibles y vacío. |
| `src/components/layout/navegacion.tsx` | Enlace habilitado a `/caja`. |
| `src/app/page.tsx` | Enlace “Ver caja” y resumen compartido con Inicio. |
| `src/components/nueva-venta/NuevaVenta.tsx` | Enlace al módulo desde el aviso de caja cerrada. |

### Apertura

1. `Abrir caja` envía `baseEfectivo` y `baseDigital` como texto.
2. Zod exige dígitos enteros, no negativos y dentro del rango entero de PostgreSQL.
3. La transacción verifica que no exista una sesión `ABIERTA` e inserta la nueva sesión.
4. El índice único parcial cubre una posible condición de carrera y se traduce en “Ya hay una caja abierta”.
5. Se revalidan `/caja`, `/` y `/nueva-venta`.

### Cierre

1. La acción busca la sesión `ABIERTA` con `SELECT ... FOR UPDATE`.
2. Actualiza `estado = 'CERRADA'` y `fecha_cierre = now()`.
3. No escribe los campos `real_*_cierre`.
4. Revalida las mismas rutas.

### Consultas del historial

- Primero selecciona las sesiones cerradas del rango con límites de día calculados en SQL sobre `America/Bogota`.
- Luego agrupa ventas, gastos y abonos por `sesion_caja_id` con `SUM` y `CASE` según efectivo/digital.
- Combina los resultados en memoria; no ejecuta una consulta por sesión.

## 5. Experiencia de usuario

### Turno actual cerrado

- Aviso “La caja está cerrada. Ingresa las bases iniciales para abrir un nuevo turno.”
- Tarjetas de Caja efectivo y Caja digital con sus campos de base inicial precargados.
- Botón único **Abrir caja**.
- Errores de validación junto al campo correspondiente o en un aviso general.

### Turno actual abierto

- Estado “Caja abierta · desde …” y botón **Cerrar caja**.
- Tarjetas de efectivo y digital con base, ventas, abonos, gastos y esperado.
- El cierre abre un diálogo modal con los esperados y botones **Cancelar** / **Confirmar cierre**.

### Historial

- Pestañas **Turno actual** / **Historial** mediante `/caja` y `/caja?vista=historial`.
- Formulario GET con Desde, Hasta y Buscar.
- En escritorio: encabezado y filas en grilla de columnas.
- En móvil: cada sesión se presenta como tarjeta apilada con los mismos datos.
- La fila se expande con `<details>` nativo y muestra las dos tarjetas de detalle.
- Estado vacío: “No hay cajas cerradas en este rango de fechas.”

## 6. Criterios de aceptación

- [x] **CA-C01:** al abrir sin caja previa, las bases inician en 0; con una caja cerrada previa, se precargan sus bases.
- [x] **CA-C02:** no se puede abrir una segunda caja desde otra pestaña; la acción se rechaza.
- [x] **CA-C03:** al abrir, el turno muestra base, movimientos en cero y esperado igual a la base de cada medio.
- [x] **CA-C04:** con ventas en efectivo y digital, Caja calcula correctamente ventas y esperado por medio.
- [x] **CA-C05:** cerrar pide confirmación; cancelar mantiene la caja abierta; confirmar la cierra y precarga sus bases.
- [x] **CA-C06:** una sesión cerrada no se puede reabrir y aparece en el historial; la abierta no aparece.
- [x] **CA-C07:** el historial filtra por apertura en Bogotá, inclusivo, últimos 7 días por defecto.
- [x] **CA-C08:** se muestran correctamente sesiones de un día, de varios días y que cruzan de año.
- [x] **CA-C09:** expandir una sesión muestra base, ventas, abonos, gastos y esperado de efectivo y digital, sin diferencias ni denominaciones.
- [x] **CA-C10:** un rango inválido muestra error y no lista sesiones.
- [x] **CA-C11:** el módulo funciona en escritorio y móvil, en modo claro y oscuro, sin desborde horizontal.
- [x] **CA-C12:** `npm run lint` y `npm run build` pasan sin errores.

La verificación se realizó con Chrome headless sobre una base temporal con sesiones y movimientos de prueba; la base temporal se eliminó al finalizar.

## 7. Limitaciones conocidas y evolución

- No hay refresco automático entre pestañas: una pestaña desatendida muestra el estado anterior hasta recargar o navegar. Las acciones del servidor impiden abrir o cerrar dos veces.
- El historial no está paginado; muestra todas las sesiones cerradas del rango consultado.
- No se desglosa el digital por método individual dentro de Caja; se agrupa como Digital.
- Los totales del turno actual solo reflejarán ventas, gastos y abonos cuando existan movimientos reales de esos módulos; la estructura de cálculo ya está preparada.
- Si en el futuro se decide registrar montos contados sin conteo de denominaciones, los campos `real_efectivo_cierre` y `real_digital_cierre` ya existen, pero requerirían una nueva regla de negocio y cambios en el cierre y el historial.
