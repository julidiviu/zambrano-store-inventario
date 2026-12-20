import { and, desc, eq, sql, type SQL } from 'drizzle-orm';
import { db } from '@/db';
import { gastos, sesionesCaja } from '@/db/schema';

export type GastoListado = {
  id: number;
  fecha: Date;
  concepto: string;
  categoria: string;
  metodoPago: string;
  monto: number;
  notas: string | null;
  estadoCaja: 'ABIERTA' | 'CERRADA';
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

export async function obtenerGastos(
  desde: string,
  hasta: string,
  categoria?: string,
): Promise<GastoListado[]> {
  const filtros: SQL[] = [
    sql`${gastos.fecha} >= (${desde}::date::timestamp AT TIME ZONE 'America/Bogota')`,
    sql`${gastos.fecha} < ((${hasta}::date + 1)::timestamp AT TIME ZONE 'America/Bogota')`,
  ];

  if (categoria) {
    filtros.push(eq(gastos.categoria, categoria));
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
    .orderBy(desc(gastos.fecha), desc(gastos.id));

  return filas.map((fila) => ({
    ...fila,
    estadoCaja: fila.estadoCaja === 'ABIERTA' ? 'ABIERTA' : 'CERRADA',
  }));
}
