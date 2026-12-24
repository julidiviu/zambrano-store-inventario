# Especificaciones SDD — Zambrano Store

Esta carpeta concentra las especificaciones funcionales y de diseño (SDD) de los módulos del sistema. Cada documento describe **qué hace el módulo, qué reglas de negocio aplica, cómo está diseñado y cómo se acepta que funciona**.

El objetivo es que una regla o un comportamiento no quede únicamente dentro del código: antes de cambiar una regla, se consulta y actualiza su especificación.

## Índice

| Documento | Módulo | Estado |
|---|---|---|
| [nueva-venta.md](./nueva-venta.md) | Nueva venta y cobro | Implementado |
| [caja.md](./caja.md) | Caja: turno actual e historial | Implementado |
| [gastos.md](./gastos.md) | Gastos generales del negocio | Implementado |
| [separados.md](./separados.md) | Separados: creación y abono inicial | Implementado |
| [inventario.md](./inventario.md) | Inventario: productos, fotos y existencias | Implementado |
| [proveedores.md](./proveedores.md) | Proveedores: directorio y baja lógica | Implementado |
| [clientes.md](./clientes.md) | Clientes: consulta, búsqueda y edición | Implementado |
| [historial-ventas.md](./historial-ventas.md) | Historial de ventas: consulta, filtros y detalle | Implementado |
| [historial-separados.md](./historial-separados.md) | Historial de separados: abonos, saldos, vencimientos y anulación | Implementado |
| [respaldos.md](./respaldos.md) | Respaldos: copia, importación y eliminación total de datos | Implementado |

## Cómo leer los documentos

- **RF:** requisito funcional.
- **RN:** regla de negocio.
- **CA:** criterio de aceptación.
- Los importes se manejan en **pesos colombianos (COP)** como enteros, sin decimales.
- Las fechas se almacenan con zona horaria y se presentan en **America/Bogota**.
- Las reglas globales del proyecto viven en `AGENTS.md`; la memoria corta de trabajo vive en `MEMORY.md`. Esta carpeta desarrolla el detalle por módulo.

## Plantilla para nuevos módulos

1. **Objetivo y alcance** (incluye lo que queda fuera).
2. **Actores y precondiciones**.
3. **Flujo funcional**.
4. **Requisitos funcionales**.
5. **Reglas de negocio numeradas**.
6. **Modelo de datos utilizado**.
7. **Diseño técnico y trazabilidad** (archivos, consultas, transacciones).
8. **Errores y mensajes**.
9. **Criterios de aceptación**.
10. **Limitaciones conocidas y evolución prevista**.

## Mantenimiento

- Si cambia una regla de negocio, actualizar primero el SDD del módulo y después el código.
- Si la regla es permanente para todo el sistema, proponerla también en `AGENTS.md`.
- Al cerrar una tarea, dejar el estado relevante en `MEMORY.md`.
- No incluir credenciales, variables de entorno ni datos personales reales en estos documentos.
