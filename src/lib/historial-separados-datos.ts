import { and, asc, desc, eq, ilike, inArray, lt, or, sql, type SQL } from 'drizzle-orm';
import { db } from '@/db';
import {
  abonosSeparado,
  categoriasProducto,
  clientes,
  detalleSeparados,
  productos,
  separados,
} from '@/db/schema';
import { claveDiaBogota, formatearDiaMesBogota } from '@/lib/formato';
import { TAMANO_LOTE_HISTORIAL } from '@/lib/historial';
import {
  diferenciaDiasCalendario,
  textoVencimiento,
  type AbonoSeparadoHistorial,
  type CursorHistorialSeparados,
  type EstadoSeparado,
  type FiltroHistorialSeparados,
  type ProductoSeparadoHistorial,
  type RespuestaHistorialSeparados,
  type ResumenHistorialSeparados,
  type SeparadoHistorial,
} from '@/lib/historial-separados';

const seleccionBase = {
  id: separados.id,
  numeroDocumento: separados.numeroDocumento,
  fechaCreacion: separados.fechaCreacion,
  fechaVencimiento: separados.fechaVencimiento,
  estado: separados.estado,
  clienteNombre: clientes.nombre,
  clienteCedula: clientes.cedula,
  clienteTelefono: clientes.telefono,
  clienteCorreo: clientes.correo,
  clienteDireccion: clientes.direccion,
  subtotal: separados.subtotal,
  descuento: separados.descuento,
  total: separados.total,
  saldoPendiente: separados.saldoPendiente,
};

type FilaSeparadoBase = {
  id: number;
  numeroDocumento: string;
  fechaCreacion: Date;
  fechaVencimiento: Date;
  estado: string;
  clienteNombre: string | null;
  clienteCedula: string | null;
  clienteTelefono: string | null;
  clienteCorreo: string | null;
  clienteDireccion: string | null;
  subtotal: number;
  descuento: number;
  total: number;
  saldoPendiente: number;
};

function escaparLike(texto: string) {
  return texto.replace(/[\\%_]/g, '\\$&');
}

function condicionesFiltro(filtro: FiltroHistorialSeparados): SQL[] {
  const condiciones: SQL[] = [];

  if (filtro.modo === 'fechas') {
    condiciones.push(
      sql`${separados.fechaCreacion} >= (${filtro.desde}::date::timestamp AT TIME ZONE 'America/Bogota')`,
      sql`${separados.fechaCreacion} < ((${filtro.hasta}::date + 1)::timestamp AT TIME ZONE 'America/Bogota')`,
    );
  } else {
    const patron = `%${escaparLike(filtro.q)}%`;
    const digitos = filtro.q.replace(/\D/g, '');
    const busquedas: SQL[] = [
      ilike(clientes.nombre, patron),
      ilike(clientes.cedula, patron),
      ilike(clientes.telefono, patron),
    ];

    if (digitos) {
      busquedas.push(
        sql`regexp_replace(coalesce(${clientes.cedula}, ''), '[^0-9]', '', 'g') LIKE ${`%${digitos}%`}`,
        sql`regexp_replace(coalesce(${clientes.telefono}, ''), '[^0-9]', '', 'g') LIKE ${`%${digitos}%`}`,
      );
    }

    const coincidencia = or(...busquedas);
    if (coincidencia) condiciones.push(coincidencia);
  }

  if (filtro.estado) condiciones.push(eq(separados.estado, filtro.estado));
  return condiciones;
}

// Transición perezosa: al consultar o mutar separados, los pendientes vencidos pasan a VENCIDO sin mover stock.
export async function marcarSeparadosVencidos() {
  await db
    .update(separados)
    .set({ estado: 'VENCIDO' })
    .where(
      sql`${separados.estado} = 'PENDIENTE' AND ${separados.fechaVencimiento} < now()`,
    );
}

export async function obtenerResumenHistorialSeparados(
  filtro: FiltroHistorialSeparados,
): Promise<ResumenHistorialSeparados> {
  const condiciones = condicionesFiltro(filtro);

  const [[resumen], [abonos]] = await Promise.all([
    db
      .select({
        registros: sql<string>`count(*)`,
        saldoPorCobrar: sql<string>`coalesce(sum(case when ${separados.estado} <> 'ANULADO' then ${separados.saldoPendiente} else 0 end), 0)`,
        vencidos: sql<string>`count(*) filter (where ${separados.estado} = 'VENCIDO')`,
      })
      .from(separados)
      .leftJoin(clientes, eq(clientes.id, separados.clienteId))
      .where(and(...condiciones)),
    db
      .select({
        total: sql<string>`coalesce(sum(${abonosSeparado.monto}), 0)`,
      })
      .from(abonosSeparado)
      .innerJoin(separados, eq(separados.id, abonosSeparado.separadoId))
      .leftJoin(clientes, eq(clientes.id, separados.clienteId))
      .where(and(...condiciones)),
  ]);

  return {
    registros: Number(resumen?.registros ?? 0),
    saldoPorCobrar: Number(resumen?.saldoPorCobrar ?? 0),
    abonosRecibidos: Number(abonos?.total ?? 0),
    vencidos: Number(resumen?.vencidos ?? 0),
  };
}

async function hidratarSeparados(
  filas: FilaSeparadoBase[],
  ahora = new Date(),
): Promise<SeparadoHistorial[]> {
  if (filas.length === 0) return [];

  const ids = filas.map((fila) => fila.id);
  const [detalles, abonos] = await Promise.all([
    db
      .select({
        separadoId: detalleSeparados.separadoId,
        productoId: detalleSeparados.productoId,
        nombre: productos.nombre,
        codigo: productos.codigo,
        categoria: categoriasProducto.nombre,
        cantidad: detalleSeparados.cantidad,
        precioUnitario: detalleSeparados.precioUnitario,
        subtotal: detalleSeparados.subtotal,
      })
      .from(detalleSeparados)
      .innerJoin(productos, eq(productos.id, detalleSeparados.productoId))
      .innerJoin(categoriasProducto, eq(categoriasProducto.id, productos.categoriaId))
      .where(inArray(detalleSeparados.separadoId, ids))
      .orderBy(asc(detalleSeparados.id)),
    db
      .select({
        id: abonosSeparado.id,
        separadoId: abonosSeparado.separadoId,
        numeroAbono: abonosSeparado.numeroAbono,
        fecha: abonosSeparado.fecha,
        metodoPago: abonosSeparado.metodoPago,
        monto: abonosSeparado.monto,
        saldoRestante: abonosSeparado.saldoRestante,
      })
      .from(abonosSeparado)
      .where(inArray(abonosSeparado.separadoId, ids))
      .orderBy(asc(abonosSeparado.separadoId), asc(abonosSeparado.numeroAbono)),
  ]);

  const productosPorSeparado = new Map<number, ProductoSeparadoHistorial[]>();
  for (const detalle of detalles) {
    const lista = productosPorSeparado.get(detalle.separadoId) ?? [];
    lista.push({
      productoId: detalle.productoId,
      nombre: detalle.nombre,
      codigo: detalle.codigo,
      categoria: detalle.categoria,
      cantidad: detalle.cantidad,
      precioUnitario: detalle.precioUnitario,
      subtotal: detalle.subtotal,
    });
    productosPorSeparado.set(detalle.separadoId, lista);
  }

  const abonosPorSeparado = new Map<number, AbonoSeparadoHistorial[]>();
  for (const abono of abonos) {
    const lista = abonosPorSeparado.get(abono.separadoId) ?? [];
    lista.push({
      id: abono.id,
      numeroAbono: abono.numeroAbono,
      fechaTexto: formatearDiaMesBogota(abono.fecha, true),
      metodoPago: abono.metodoPago,
      monto: abono.monto,
      saldoRestante: abono.saldoRestante,
    });
    abonosPorSeparado.set(abono.separadoId, lista);
  }

  const hoyClave = claveDiaBogota(ahora);

  return filas.map((fila) => {
    const productosSeparado = productosPorSeparado.get(fila.id) ?? [];
    const abonosSeparadoLista = abonosPorSeparado.get(fila.id) ?? [];
    const estado = fila.estado as EstadoSeparado;
    const diasRestantes = diferenciaDiasCalendario(
      hoyClave,
      claveDiaBogota(fila.fechaVencimiento),
    );

    return {
      id: fila.id,
      numeroDocumento: fila.numeroDocumento,
      fechaCreacionTexto: formatearDiaMesBogota(fila.fechaCreacion, true),
      fechaVencimientoTexto: formatearDiaMesBogota(fila.fechaVencimiento, true),
      vencimientoDetalle: textoVencimiento(estado, diasRestantes),
      estado,
      clienteNombre: fila.clienteNombre,
      clienteCedula: fila.clienteCedula,
      clienteTelefono: fila.clienteTelefono,
      clienteCorreo: fila.clienteCorreo,
      clienteDireccion: fila.clienteDireccion,
      subtotal: fila.subtotal,
      descuento: fila.descuento,
      total: fila.total,
      abonado: abonosSeparadoLista.reduce((suma, abono) => suma + abono.monto, 0),
      saldoPendiente: fila.saldoPendiente,
      abonosCount: abonosSeparadoLista.length,
      articulos: productosSeparado.reduce((suma, producto) => suma + producto.cantidad, 0),
      productos: productosSeparado,
      abonos: abonosSeparadoLista,
    };
  });
}

export async function obtenerSeparadosHistorial(
  filtro: FiltroHistorialSeparados,
  cursor: CursorHistorialSeparados | null = null,
): Promise<RespuestaHistorialSeparados> {
  const condiciones = condicionesFiltro(filtro);

  if (cursor) {
    const fechaCursor = new Date(cursor.fecha);
    const anterioridad = or(
      lt(separados.fechaCreacion, fechaCursor),
      and(eq(separados.fechaCreacion, fechaCursor), lt(separados.id, cursor.id)),
    );
    if (anterioridad) condiciones.push(anterioridad);
  }

  const filas = await db
    .select(seleccionBase)
    .from(separados)
    .leftJoin(clientes, eq(clientes.id, separados.clienteId))
    .where(and(...condiciones))
    .orderBy(desc(separados.fechaCreacion), desc(separados.id))
    .limit(TAMANO_LOTE_HISTORIAL + 1);

  const hayMas = filas.length > TAMANO_LOTE_HISTORIAL;
  const seleccionadas = hayMas ? filas.slice(0, TAMANO_LOTE_HISTORIAL) : filas;
  const separadosMapeados = await hidratarSeparados(seleccionadas);
  const ultima = seleccionadas.at(-1);

  return {
    separados: separadosMapeados,
    siguienteCursor:
      hayMas && ultima ? { fecha: ultima.fechaCreacion.toISOString(), id: ultima.id } : null,
  };
}

export async function obtenerSeparadoHistorial(id: number): Promise<SeparadoHistorial | null> {
  const [fila] = await db
    .select(seleccionBase)
    .from(separados)
    .leftJoin(clientes, eq(clientes.id, separados.clienteId))
    .where(eq(separados.id, id))
    .limit(1);

  if (!fila) return null;
  const [separado] = await hidratarSeparados([fila]);
  return separado ?? null;
}
