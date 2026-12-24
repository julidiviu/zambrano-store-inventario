# SDD — Respaldos

**Estado:** implementado.  
**Ruta:** `/respaldos`.

## 1. Objetivo y alcance

Sacar una copia completa de la información del sistema en un archivo portable, restaurarla después en el mismo o en otro equipo, y poder limpiar por completo una instalación desactualizada antes de importar una copia.

### Incluido

- **Crear copia de seguridad:** genera un archivo `.zip` con `respaldo.json` (las 11 tablas y las secuencias globales) y las fotos de productos referenciadas. El navegador abre el diálogo nativo «Guardar como» para elegir la carpeta y el nombre (por ejemplo, la carpeta local de Google Drive). Si el navegador no soporta el selector, la copia se descarga en la carpeta de descargas.
- **Copia interna:** el sistema conserva únicamente la última copia generada o importada en `datos/respaldos/`, con fecha/hora visible y botón **Descargar**.
- **Importar copia:** reemplaza todas las tablas, restaura las secuencias y reemplaza las fotos de productos por las de la copia.
- **Eliminar todos los datos:** vacía las 11 tablas, reinicia identidades y consecutivos, y borra fotos y la copia interna. No toca archivos guardados fuera del sistema.

### Fuera de alcance

- Integración o sincronización automática con Google Drive: el usuario elige su carpeta de Drive en el diálogo del navegador.
- Respaldos automáticos programados.
- Restauración parcial o fusión de datos: la importación siempre es un reemplazo total.
- Cifrado del archivo: contiene datos de clientes y debe resguardarse; la interfaz lo advierte.
- Historial de copias internas: solo se conserva la última.

## 2. Precondiciones

- El usuario accede a `/respaldos` desde la navegación.
- Ninguna operación exige caja abierta ni cerrada: son operaciones de administración, no de caja, y la copia transporta su propio estado de caja.
- Para el diálogo nativo «Guardar como» se requiere Chrome o Edge actualizado y acceder por `localhost` o HTTPS; en otro caso se usa la descarga normal.
- No requiere migraciones.

## 3. Flujo funcional

1. La página muestra la última copia interna (fecha/hora y tamaño) o el estado «sin copia».
2. **Crear copia:** el botón abre el diálogo «Guardar como» con nombre sugerido `respaldo-AAAA-MM-DD_HH-mm.zip` (hora de Bogotá). Al aceptar, la app genera el ZIP, lo guarda como copia interna y escribe los mismos bytes en la ubicación elegida. Si se cancela el diálogo, no se genera nada.
3. **Importar copia:** el usuario elige un `.zip`; al confirmar el popup, la app valida el archivo, reemplaza los datos y las fotos, guarda el archivo importado como nueva copia interna y refresca la interfaz.
4. **Eliminar datos:** el botón abre un popup que exige escribir `ELIMINAR`; al confirmar se vacía todo y se refresca la interfaz.

## 4. Requisitos funcionales

- **RF-R01:** mostrar encabezado «Respaldos» y el estado de la última copia interna con botón **Descargar** cuando exista.
- **RF-R02:** el botón **Crear copia de seguridad** abre el diálogo nativo de guardado cuando `showSaveFilePicker` está disponible; si no, descarga el ZIP.
- **RF-R03:** tras crear una copia, la copia interna anterior se reemplaza por la nueva.
- **RF-R04:** el botón **Descargar** entrega la última copia interna como `.zip`.
- **RF-R05:** la importación exige seleccionar un archivo `.zip` y confirmar en un popup que advierte que se reemplazan todos los datos actuales.
- **RF-R06:** tras importar, se muestra el resumen de registros y fotos restaurados.
- **RF-R07:** el botón **Eliminar todos los datos** exige escribir `ELIMINAR` en el popup para habilitar la confirmación.
- **RF-R08:** el módulo funciona en modo claro/oscuro y en móvil y escritorio.

## 5. Reglas de negocio

### RN-R01 — Contenido de la copia

- El ZIP contiene `respaldo.json` y, si existen, las fotos referenciadas por `productos.foto_url` en `fotos/productos/<archivo>`.
- `respaldo.json` incluye `formato: "zambrano-store-respaldo"`, `version: 1`, `creadoEn`, `resumen` (conteos y fotos incluidas), `secuencias` (`ventas_numero_seq` y `separados_numero_seq` con `ultimo` y `usado`) y `tablas` con las 11 tablas en nombres de columna de la base.
- Los `id` originales se conservan para mantener las referencias entre tablas.
- La instantánea se lee en una transacción `repeatable read` de solo lectura: la copia no modifica la base y es consistente frente a operaciones concurrentes.
- No incluye `.env`, credenciales, logs ni código.

### RN-R02 — Fotos

- Las fotos se guardan en `public/uploads/productos` con nombres `uuid.ext` y `productos.foto_url` guarda la ruta relativa `/uploads/productos/<archivo>`.
- Al exportar se incluyen solo las fotos existentes referenciadas por productos; si una referencia apunta a un archivo inexistente, la copia se genera igual.
- Al importar se escriben en `public/uploads/productos` únicamente los archivos referenciados por los productos de la copia, conservando sus nombres; las fotos anteriores se reemplazan por completo. Una referencia sin archivo en el ZIP se conserva tal cual (igual que en el equipo de origen).
- Los nombres de foto aceptados solo pueden ser `[A-Za-z0-9-]+` con extensión `.jpg`, `.png` o `.webp`; cualquier otra entrada del ZIP se ignora.
- Las fotos se preparan en una carpeta temporal antes de importar; el intercambio de la carpeta activa se aplica solo después de confirmar la transacción de base de datos y deja un marcador recuperable (`.fotos-pendientes.json` en `datos/respaldos`) hasta completarlo. Al iniciar una operación de respaldo o cargar `/respaldos` se completa cualquier intercambio pendiente y se limpian carpetas temporales viejas.

### RN-R03 — Importación

- Validación previa sin tocar la base: archivo no vacío, tamaño máximo 300 MB, ZIP legible, `respaldo.json` presente, `formato` y `version` compatibles, y estructura de tablas y secuencias validada con Zod.
- Si el formato no corresponde, la versión es incompatible o el archivo está dañado, se rechaza con un mensaje y no se cambia nada.
- La importación es total: una transacción hace `TRUNCATE` de las 11 tablas con `RESTART IDENTITY CASCADE`, inserta cada tabla en orden de dependencias con `OVERRIDING SYSTEM VALUE` desde JSONB, y restablece las secuencias de identidad (`setval` al máximo `id`, o próximo valor 1 si está vacía) y las secuencias globales con el estado de la copia.
- Si cualquier inserción viola una restricción, la transacción se revierte completa y las fotos activas no se tocan (la carpeta temporal preparada se descarta). Si la base se importa bien pero el intercambio de fotos falla, el marcador permite completarlo al reintentar o al volver a cargar la página de respaldos; el mensaje de error lo indica.
- El archivo importado se guarda como nueva copia interna con nombre `respaldo-AAAA-MM-DD_HH-mm.zip`.
- Tras importar se revalidan todas las rutas.

### RN-R04 — Eliminar datos

- En una transacción: `TRUNCATE` de las 11 tablas con `RESTART IDENTITY CASCADE` y `ALTER SEQUENCE ... RESTART WITH 1` para `ventas_numero_seq` y `separados_numero_seq`.
- Después de confirmar la base, se borran las fotos de `public/uploads/productos` y todos los archivos de la copia interna (`datos/respaldos`).
- No se borran archivos externos que el usuario haya guardado en otras carpetas; la interfaz lo advierte.
- La acción es irreversible y exige escribir `ELIMINAR`.

### RN-R05 — Consecutivos

- Las secuencias globales se restauran tal como estaban en la copia: no se reutilizan números ya emitidos y se conservan los huecos.
- Después de eliminar datos, la siguiente venta o separado vuelve a empezar en `V-0001` / `SEP-0001`.

## 6. Modelo de datos utilizado

- Las 11 tablas: `proveedores`, `categorias_producto`, `productos`, `clientes`, `sesiones_caja`, `gastos`, `ventas`, `detalle_ventas`, `separados`, `detalle_separados`, `abonos_separado`.
- Secuencias: `ventas_numero_seq`, `separados_numero_seq` y las secuencias de identidad de cada tabla.
- Almacenamiento local: `datos/respaldos/` (copia interna) y `public/uploads/productos/` (fotos).

No requiere migraciones.

## 7. Diseño técnico y trazabilidad

- `src/lib/respaldos.ts`: constantes y helpers puros (`FORMATO_RESPALDO`, `VERSION_RESPALDO`, `CONFIRMACION_ELIMINAR`, `TABLAS_RESPALDO`, `nombreRespaldo`).
- `src/lib/respaldos-datos.ts`: lectura de la instantánea, armado y lectura del ZIP con `fflate`, guardado de la copia interna, importación transaccional y limpieza total.
- `src/app/api/respaldos/crear/route.ts`: `POST` genera el ZIP, actualiza la copia interna y devuelve el archivo.
- `src/app/api/respaldos/descargar/route.ts`: `GET` entrega la última copia interna.
- `src/app/api/respaldos/importar/route.ts`: `POST` recibe el ZIP como cuerpo y ejecuta la importación.
- `src/app/respaldos/actions.ts`: Server Action `eliminarDatosSistema` con Zod y revalidación de todas las rutas.
- `src/app/respaldos/page.tsx` y `loading.tsx`: página dinámica (`connection()`) y esqueleto.
- `src/components/respaldos/PanelRespaldos.tsx`: crear/descargar, importar con popup de confirmación y eliminar con confirmación `ELIMINAR`.
- `src/lib/imagenes.ts`: exporta `CARPETA_FOTOS` para compartir la ruta de fotos.
- `src/components/layout/navegacion.tsx` y `modulos.ts`: módulo habilitado en `/respaldos`.

## 8. Errores y mensajes

- Crear: «No se pudo crear la copia de seguridad.»; éxito: «Copia guardada en la carpeta seleccionada.» o «Copia descargada en la carpeta de descargas del navegador.».
- Descargar sin copia: 404 con «No hay ninguna copia de seguridad guardada en el sistema.».
- Importar: «El archivo no es una copia de seguridad de este sistema.», «La copia fue creada con una versión incompatible del sistema.», «La copia de seguridad está incompleta o dañada.», «La copia no se pudo importar: el contenido no es válido para la base de datos. No se modificó nada.», «Los datos se importaron, pero no se pudieron reemplazar las fotos. Vuelve a intentar la importación para completar el cambio.», «El archivo supera el tamaño máximo permitido (300 MB).».
- Eliminar: «Escribe ELIMINAR para confirmar.»; éxito: «Se eliminaron todos los datos del sistema.».

## 9. Criterios de aceptación

- Crear copia abre el diálogo «Guardar como» en Chrome/Edge y guarda el ZIP en la carpeta elegida; cancelar no genera copia.
- La copia interna más reciente se muestra con fecha/hora y se puede descargar; solo existe una copia interna.
- El ZIP contiene `respaldo.json` con las 11 tablas y secuencias, y las fotos referenciadas.
- Importar una copia creada por el sistema reemplaza datos, secuencias y fotos; el siguiente consecutivo continúa sin repetirse.
- Importar un archivo inválido o manipulado que viole restricciones no cambia la base ni las fotos.
- Eliminar datos exige escribir `ELIMINAR`; deja las 11 tablas vacías, las secuencias en 1, sin fotos y sin copia interna; los archivos externos no se tocan.
- Todo funciona en modo claro/oscuro y en móvil/escritorio.

## 10. Limitaciones conocidas y evolución prevista

- El diálogo nativo «Guardar como» depende de Chrome/Edge en `localhost` o HTTPS; sin él, la copia se descarga en la carpeta de descargas.
- La copia no está cifrada; contiene datos personales de clientes.
- No hay respaldos automáticos ni historial de copias internas.
- El límite de importación es de 300 MB; copias más grandes deben reducirse o dividirse manualmente (no previsto).
- Si la copia se importa con productos que apuntan a fotos inexistentes en el ZIP, la referencia queda rota igual que en el sistema de origen.
