import { and, desc, eq, lt, or, sql, type SQL } from 'drizzle-orm';
import { db } from '@/db';
import { gastos, sesionesCaja } from '@/db/schema';
import { formatearDiaMesBogota, formatearHoraBogota } from '@/lib/formato';
import { TAMANO_LOTE_HISTORIAL } from '@/lib/historial';

export type GastoFila = {
  id: number;
  fechaTexto: string;
  concepto: string;
  categoria: string;
  metodoPago: string;
  monto: number;
  notas: string | null;
  estadoCaja: 'ABIERTA' | 'CERRADA';
};

export type CursorGastos = { fecha: string; id: number };

export type FiltroGastos = {
  desde: string;
  hasta: string;
  categoria?: string;
};

export type PaginaGastos = {
  gastos: GastoFila[];
  siguienteCursor: CursorGastos | null;
};

export type GrupoResumenGastos = {
  nombre: string;
  monto: number;
  porcentaje: number;
};

export type ResumenGastos = {
  total: number;
  grupos: GrupoResumenGastos[];
};

export const GRUPOS_RESUMEN_GASTOS: { nombre: string; categorias: readonly string[] }[] = [
  { nombre: 'Arriendo', categorias: ['Arriendo'] },
  { nombre: 'Administración', categorias: ['Administración'] },
  { nombre: 'Servicios', categorias: ['Servicios'] },
  { nombre: 'Cámara de comercio', categorias: ['Cámara de comercio'] },
  {
    nombre: 'Otros',
    categorias: ['Insumos de aseo', 'Empaques', 'Nómina', 'Devoluciones', 'Otros'],
  },
];

export function calcularResumenGastos(
  filas: { categoria: string; monto: number }[],
): ResumenGastos {
  const total = filas.reduce((suma, fila) => suma + fila.monto, 0);

  const grupos = GRUPOS_RESUMEN_GASTOS.map((grupo) => {
    const monto = filas.reduce(
      (suma, fila) => (grupo.categorias.includes(fila.categoria) ? suma + fila.monto : suma),
      0,
    );
    return {
      nombre: grupo.nombre,
      monto,
      porcentaje: total > 0 ? Math.round((monto / total) * 100) : 0,
    };
  });

  return { total, grupos };
}

function condicionesGastos(filtro: FiltroGastos): SQL[] {
  const filtros: SQL[] = [
    sql`${gastos.fecha} >= (${filtro.desde}::date::timestamp AT TIME ZONE 'America/Bogota')`,
    sql`${gastos.fecha} < ((${filtro.hasta}::date + 1)::timestamp AT TIME ZONE 'America/Bogota')`,
  ];

  if (filtro.categoria) {
    filtros.push(eq(gastos.categoria, filtro.categoria));
  }

  return filtros;
}

export async function obtenerResumenGastosPorCategoria(
  filtro: FiltroGastos,
): Promise<{ categoria: string; monto: number }[]> {
  const filas = await db
    .select({
      categoria: gastos.categoria,
      monto: sql<string>`coalesce(sum(${gastos.monto}), 0)`,
    })
    .from(gastos)
    .where(and(...condicionesGastos(filtro)))
    .groupBy(gastos.categoria);

  return filas.map((fila) => ({
    categoria: fila.categoria,
    monto: Number(fila.monto),
  }));
}

export async function obtenerGastosPagina(
  filtro: FiltroGastos,
  cursor: CursorGastos | null = null,
): Promise<PaginaGastos> {
  const filtros = condicionesGastos(filtro);

  if (cursor) {
    const fechaCursor = new Date(cursor.fecha);
    const anterioridad = or(
      lt(gastos.fecha, fechaCursor),
      and(eq(gastos.fecha, fechaCursor), lt(gastos.id, cursor.id)),
    );
    if (anterioridad) filtros.push(anterioridad);
  }

  const filas = await db
    .select({
      id: gastos.id,
      fecha: gastos.fecha,
      concepto: gastos.concepto,
      categoria: gastos.categoria,
      metodoPago: gastos.metodoPago,
      monto: gastos.monto,
      notas: gastos.notas,
      estadoCaja: sesionesCaja.estado,
    })
    .from(gastos)
    .innerJoin(sesionesCaja, eq(sesionesCaja.id, gastos.sesionCajaId))
    .where(and(...filtros))
    .orderBy(desc(gastos.fecha), desc(gastos.id))
    .limit(TAMANO_LOTE_HISTORIAL + 1);

  const hayMas = filas.length > TAMANO_LOTE_HISTORIAL;
  const seleccionadas = hayMas ? filas.slice(0, TAMANO_LOTE_HISTORIAL) : filas;
  const ultima = seleccionadas.at(-1);

  return {
    gastos: seleccionadas.map((fila) => ({
      id: fila.id,
      fechaTexto: `${formatearDiaMesBogota(fila.fecha, true)} · ${formatearHoraBogota(fila.fecha)}`,
      concepto: fila.concepto,
      categoria: fila.categoria,
      metodoPago: fila.metodoPago,
      monto: fila.monto,
      notas: fila.notas,
      estadoCaja: fila.estadoCaja === 'ABIERTA' ? 'ABIERTA' : 'CERRADA',
    })),
    siguienteCursor:
      hayMas && ultima ? { fecha: ultima.fecha.toISOString(), id: ultima.id } : null,
  };
}
