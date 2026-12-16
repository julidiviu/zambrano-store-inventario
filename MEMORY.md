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
- Shell de la app (`layout.tsx` + `BarraLateral`) con marca Inventario / Zambrano Store, 11 módulos (solo Inicio activo; resto `disabled`) y sin bloque de usuario admin.
- Módulo Inicio implementado con datos reales y estados vacíos: ventas de hoy, estado de caja, gráfica ventas por hora / últimos 7 días, stock bajo, separados por vencer y top/menos vendidos (últimos 30 días, incluye productos con 0 ventas). Render dinámico con `connection()` + `loading.tsx` por `cacheComponents`.

## Decisiones (y por qué)
- **Arquitectura local-first con Docker:** La app correrá en el PC del negocio y debe iniciar automáticamente al encender el equipo; PostgreSQL y `public/uploads` usarán volúmenes persistentes para no perder datos ni fotos.
- **Sesiones de caja sin cierre forzado por fecha:** Si olvidan cerrar caja y apagan el PC, la sesión sigue `ABIERTA` al reiniciar para evitar bloqueos operativos.
- **Liberación manual de stock en separados vencidos:** Al cumplir 30 días pasa a `VENCIDO` sin devolver stock automáticamente; el comerciante decide si cobra el saldo tardío o presiona "Anular separado" para liberar la mercancía.
- **Categorías de gastos fijas (8):** Definidas por el negocio sin tabla propia para simplificar consultas y evitar modificaciones accidentales (`Arriendo`, `Administración`, `Servicios`, `Cámara de comercio`, `Insumos de aseo`, `Empaques`, `Nómina`, `Devoluciones`).
- **Esquema validado:** PK `integer generated always as identity`; fechas `timestamptz` (UTC → `America/Bogota`); consecutivos con secuencias globales `V-0001`/`SEP-0001` (huecos permitidos); FKs `ON DELETE RESTRICT` (solo `gastos` admite borrado físico); `CHECK` estrictos e índices, incluido único parcial de sesión `ABIERTA`; `detalle_separados` congela `costo_unitario`.
- **Clientes y separados:** datos de cliente nullable en BD con obligatoriedad por módulo; separados exigen caja abierta, cédula/nombre/teléfono/dirección y abono inicial obligatorio (#1); máximo 3 abonos y el #3 debe saldar todo; vencen a las 23:59:59 hora Colombia del día 30 con transición perezosa; anular (solo desde `PENDIENTE` o `VENCIDO`) libera stock y conserva abonos en historial.

## Aprendizajes y errores a evitar
- No guardar estados de inventario (`Activo`, `Bajo mínimo`, `Agotado`) en columnas de BD; calcularlos dinámicamente para evitar desincronización.
- No usar `serial` ni `timestamp` sin zona; no crear tablas extra para consecutivos (usar secuencias).

## Próximos pasos
1. Recibir mocks del siguiente módulo y construirlo por bloques: Caja (primero, porque todo exige caja abierta), Inventario/Proveedores, Nueva venta, Separados, Gastos.
2. Al habilitar cada módulo, cambiar su ítem del menú de `disabled` a `Link` y conectar botones/paneles de Inicio.
