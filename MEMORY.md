# MEMORY.md — Sistema POS e Inventario Local
Memoria del proyecto entre sesiones. Máximo ~50 líneas: resume o elimina lo que ya no aporte.

## Estado actual
- Proyecto Next.js inicializado (`create-next-app`).
- Documentación base (`AGENTS.md` y `MEMORY.md`) creada con las reglas de dominio y arquitectura de 11 tablas.
- Diseño de las 11 tablas validado; decisiones de esquema registradas en `AGENTS.md`.
- PostgreSQL 17 configurado en Docker (`docker-compose.yml`, volumen persistente) y corriendo en el puerto 5432.
- Dependencias instaladas: `drizzle-orm`, `postgres`, `zod`; dev: `drizzle-kit`, `tsx`.
- Esquema de las 11 tablas creado en `src/db/schema.ts`, conexión en `src/db/index.ts` y migración inicial aplicada (`drizzle/0000_esquema_inicial.sql`).
- Seed idempotente creado en `src/db/seed.ts` (`npm run seed`): 7 categorías, 2 proveedores ficticios, 24 productos de prueba (13 con proveedor, 11 sin proveedor; algunos en stock 0 o bajo mínimo) y 2 clientes ficticios. Sin caja ni movimientos.
- Shell de la app (`layout.tsx` + `BarraLateral`) con marca Inventario / Zambrano Store, 11 módulos (habilitados Inicio, Nueva venta, Consulta de precios y Caja; resto `disabled`) y sin bloque de usuario admin.
- Módulo Inicio implementado con datos reales y estados vacíos: ventas de hoy, estado de caja, gráfica ventas por hora / últimos 7 días, stock bajo, separados por vencer y top/menos vendidos (últimos 30 días, incluye productos con 0 ventas). Render dinámico con `connection()` + `loading.tsx` por `cacheComponents`.
- Modo oscuro azul noche (tokens semánticos en `globals.css` + `.dark` en `<html>`), toggle en pie del sidebar y barra superior móvil; persiste en `localStorage`, sigue el sistema si no hay preferencia y usa `next/script` beforeInteractive para evitar parpadeo.
- Responsive: sidebar oculta en móvil, barra superior sticky con menú en `<dialog>` nativo (Escape/backdrop/enlace cierran), navegación compartida en `navegacion.tsx`. Probado con Chrome headless vía CDP (33 asserts, capturas en temp).
- Nueva venta (`/nueva-venta`): catálogo/búsqueda/filtros vía `GET /api/productos`, carrito client-side, autocompletado de cliente vía `GET /api/clientes` y aviso de caja cerrada con enlace a Caja. **Cobrar implementado**: el botón abre un popup de resumen con **Volver** / **Confirmar cobro**; la venta y el descuento de stock solo ocurren al confirmar en `registrarVenta` (`src/app/nueva-venta/actions.ts`): Zod + transacción, valida caja abierta y stock con bloqueo, recalcula precios, congela precio/costo, crea/actualiza cliente por cédula conservando correo/dirección, descuenta stock y genera `V-####`. Al confirmar muestra aviso con número/total, limpia el formulario y refresca el catálogo; los errores quedan dentro del popup y conservan el carrito. Probado con E2E en base temporal.
- Especificaciones SDD por módulo en `docs/sdd/` (`README.md`, `nueva-venta.md`, `caja.md`): reglas numeradas, modelo, flujo técnico, criterios de aceptación y limitaciones.
- Consulta de precios: ruta `/consulta-precios` de solo lectura (reutiliza `GET /api/productos?q=`), búsqueda por nombre o código, producto destacado + tabla de coincidencias; responsive y modo oscuro. Sin lector de códigos de barras: si el `codigo` del producto es un código de barras, la búsqueda por texto lo encuentra.
- Caja (`/caja`): Turno actual con aviso cerrado y bases iniciales efectivo/digital (precargadas de la última caja cerrada), resumen de esperados por medio y cierre con confirmación irreversible; Historial de sesiones cerradas con filtro por apertura (últimos 7 días por defecto desde Bogotá), fechas de mismo día o varios días y fila expandible con desglose efectivo/digital. Sin conteo de denominaciones ni diferencias (`real_*_cierre` quedan NULL). Server Actions con Zod y transacción; verificado con lint/build y E2E Chrome (claro/oscuro, escritorio/móvil) sobre base temporal.
- Gastos (`/gastos`): formulario de nuevo gasto (concepto, categoría, monto, método, notas) con caja abierta obligatoria y popup de confirmación (Volver / Confirmar gasto, errores dentro del popup); filtros Desde/Hasta (por defecto día 1 del mes a hoy en Bogotá) y categoría; total y 5 tarjetas dinámicas (Arriendo, Administración, Servicios, Cámara de comercio y Otros agrupando Insumos de aseo, Empaques, Nómina, Devoluciones y Otros); tabla con fecha+hora, notas, columna Caja (Abierta verde/Cerrada roja) y borrado múltiple con confirmación solo para gastos de la caja abierta. Migración `0001` agrega `Otros` al CHECK. Verificado con lint/build y E2E Chrome sobre base temporal.

## Decisiones (y por qué)
- **Arquitectura local-first con Docker:** La app correrá en el PC del negocio y debe iniciar automáticamente al encender el equipo; PostgreSQL y `public/uploads` usarán volúmenes persistentes para no perder datos ni fotos.
- **Sesiones de caja sin cierre forzado por fecha:** Si olvidan cerrar caja y apagan el PC, la sesión sigue `ABIERTA` al reiniciar para evitar bloqueos operativos.
- **Caja sin arqueo ni reapertura:** El cierre solo se confirma (no pide montos contados ni calcula diferencias) y no se reabre una sesión: si se cierra por error se abre otra. El historial se filtra por fecha de apertura en Bogotá y no incluye la sesión abierta.
- **Liberación manual de stock en separados vencidos:** Al cumplir 30 días pasa a `VENCIDO` sin devolver stock automáticamente; el comerciante decide si cobra el saldo tardío o presiona "Anular separado" para liberar la mercancía.
- **Categorías de gastos fijas (9):** Definidas por el negocio sin tabla propia para simplificar consultas y evitar modificaciones accidentales (`Arriendo`, `Administración`, `Servicios`, `Cámara de comercio`, `Insumos de aseo`, `Empaques`, `Nómina`, `Devoluciones`, `Otros`).
- **Borrado de gastos solo en caja abierta:** Protege el historial de sesiones cerradas; Caja suma `gastos` en vivo, así que borrar un gasto de la caja abierta devuelve su monto al esperado sin transacción adicional.
- **Esquema validado:** PK `integer generated always as identity`; fechas `timestamptz` (UTC → `America/Bogota`); consecutivos con secuencias globales `V-0001`/`SEP-0001` (huecos permitidos); FKs `ON DELETE RESTRICT` (solo `gastos` admite borrado físico); `CHECK` estrictos e índices, incluido único parcial de sesión `ABIERTA`; `detalle_separados` congela `costo_unitario`.
- **Clientes y separados:** datos de cliente nullable en BD con obligatoriedad por módulo; separados exigen caja abierta, cédula/nombre/teléfono/dirección y abono inicial obligatorio (#1); máximo 3 abonos y el #3 debe saldar todo; vencen a las 23:59:59 hora Colombia del día 30 con transición perezosa; anular (solo desde `PENDIENTE` o `VENCIDO`) libera stock y conserva abonos en historial.

## Aprendizajes y errores a evitar
- No guardar estados de inventario (`Activo`, `Bajo mínimo`, `Agotado`) en columnas de BD; calcularlos dinámicamente para evitar desincronización.
- No usar `serial` ni `timestamp` sin zona; no crear tablas extra para consecutivos (usar secuencias).
- En Nueva venta, el input de descuento muestra `0` por defecto pero lo limpia al enfocar (deja placeholder `0`) y lo restaura al salir si queda vacío.
- Cobrar evita el doble clic con guardia local, pero no tiene clave de idempotencia en servidor (`shortcut` documentado): un reenvío manual crearía otra venta. Agregar idempotencia si se usa con más de un equipo o conexión inestable.

## Próximos pasos
1. Implementar Historial de ventas (consulta de ventas y detalles ya registrados).
2. Implementar Separados/Inventario/Proveedores; al habilitar cada módulo agregar su `href` en `navegacion.tsx` y conectar botones/paneles de Inicio.
