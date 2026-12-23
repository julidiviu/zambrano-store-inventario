import { and, asc, desc, eq, inArray, lt, or, sql, type SQL } from 'drizzle-orm';
import { db } from '@/db';
import {
  categoriasProducto,
  clientes,
  detalleVentas,
  productos,
  ventas,
} from '@/db/schema';
import { TAMANO_LOTE_HISTORIAL } from '@/lib/historial';
import {
  calcularTicketPromedio,
  formatearFechaVenta,
  type CursorHistorialVentas,
  type FiltroHistorialVentas,
  type ProductoVentaHistorial,
  type RespuestaHistorialVentas,
  type ResumenHistorialVentas,
  type VentaHistorial,
} from '@/lib/historial-ventas';

function condicionesFiltro(filtro: FiltroHistorialVentas): SQL[] {
  if (filtro.modo === 'cedula') {
    return [
      sql`regexp_replace(coalesce(${clientes.cedula}, ''), '[^0-9]', '', 'g') LIKE ${`%${filtro.cedula}%`}`,
    ];
  }

  return [
    sql`${ventas.fecha} >= (${filtro.desde}::date::timestamp AT TIME ZONE 'America/Bogota')`,
    sql`${ventas.fecha} < ((${filtro.hasta}::date + 1)::timestamp AT TIME ZONE 'America/Bogota')`,
  ];
}

export async function obtenerResumenHistorialVentas(
  filtro: FiltroHistorialVentas,
): Promise<ResumenHistorialVentas> {
  const [fila] = await db
    .select({
      registros: sql<string>`count(*)`,
      totalVendido: sql<string>`coalesce(sum(${ventas.total}), 0)`,
      descuentos: sql<string>`coalesce(sum(${ventas.descuento}), 0)`,
    })
    .from(ventas)
    .leftJoin(clientes, eq(clientes.id, ventas.clienteId))
    .where(and(...condicionesFiltro(filtro)));

  const registros = Number(fila?.registros ?? 0);
  const totalVendido = Number(fila?.totalVendido ?? 0);
  const descuentos = Number(fila?.descuentos ?? 0);

  return {
    registros,
    totalVendido,
    ticketPromedio: calcularTicketPromedio(totalVendido, registros),
    descuentos,
  };
}

export async function obtenerVentasHistorial(
  filtro: FiltroHistorialVentas,
  cursor: CursorHistorialVentas | null = null,
): Promise<RespuestaHistorialVentas> {
  const condiciones = condicionesFiltro(filtro);

  if (cursor) {
    const fechaCursor = new Date(cursor.fecha);
    const anterioridad = or(
      lt(ventas.fecha, fechaCursor),
      and(eq(ventas.fecha, fechaCursor), lt(ventas.id, cursor.id)),
    );
    if (anterioridad) condiciones.push(anterioridad);
  }

  const filas = await db
    .select({
      id: ventas.id,
      numeroDocumento: ventas.numeroDocumento,
      fecha: ventas.fecha,
      clienteNombre: clientes.nombre,
      clienteCedula: clientes.cedula,
      clienteTelefono: clientes.telefono,
      metodoPago: ventas.metodoPago,
      subtotal: ventas.subtotal,
      descuento: ventas.descuento,
      total: ventas.total,
    })
    .from(ventas)
    .leftJoin(clientes, eq(clientes.id, ventas.clienteId))
    .where(and(...condiciones))
    .orderBy(desc(ventas.fecha), desc(ventas.id))
    .limit(TAMANO_LOTE_HISTORIAL + 1);

  const hayMas = filas.length > TAMANO_LOTE_HISTORIAL;
  const seleccionadas = hayMas ? filas.slice(0, TAMANO_LOTE_HISTORIAL) : filas;
  const ids = seleccionadas.map((fila) => fila.id);

  const detalles =
    ids.length === 0
      ? []
      : await db
          .select({
            ventaId: detalleVentas.ventaId,
            productoId: detalleVentas.productoId,
            nombre: productos.nombre,
            codigo: productos.codigo,
            categoria: categoriasProducto.nombre,
            cantidad: detalleVentas.cantidad,
            precioUnitario: detalleVentas.precioUnitario,
            subtotal: detalleVentas.subtotal,
          })
          .from(detalleVentas)
          .innerJoin(productos, eq(productos.id, detalleVentas.productoId))
          .innerJoin(categoriasProducto, eq(categoriasProducto.id, productos.categoriaId))
          .where(inArray(detalleVentas.ventaId, ids))
          .orderBy(asc(detalleVentas.id));

  const productosPorVenta = new Map<number, ProductoVentaHistorial[]>();
  for (const detalle of detalles) {
    const lista = productosPorVenta.get(detalle.ventaId) ?? [];
    lista.push({
      productoId: detalle.productoId,
      nombre: detalle.nombre,
      codigo: detalle.codigo,
      categoria: detalle.categoria,
      cantidad: detalle.cantidad,
      precioUnitario: detalle.precioUnitario,
      subtotal: detalle.subtotal,
    });
    productosPorVenta.set(detalle.ventaId, lista);
  }

  const ventasMapeadas: VentaHistorial[] = seleccionadas.map((fila) => {
    const productosVenta = productosPorVenta.get(fila.id) ?? [];
    return {
      id: fila.id,
      numeroDocumento: fila.numeroDocumento,
      fechaTexto: formatearFechaVenta(fila.fecha),
      clienteNombre: fila.clienteNombre,
      clienteCedula: fila.clienteCedula,
      clienteTelefono: fila.clienteTelefono,
      articulos: productosVenta.reduce((suma, producto) => suma + producto.cantidad, 0),
      metodoPago: fila.metodoPago,
      subtotal: fila.subtotal,
      descuento: fila.descuento,
      total: fila.total,
      productos: productosVenta,
    };
  });

  const ultima = seleccionadas.at(-1);
  return {
    ventas: ventasMapeadas,
    siguienteCursor:
      hayMas && ultima ? { fecha: ultima.fecha.toISOString(), id: ultima.id } : null,
  };
}
