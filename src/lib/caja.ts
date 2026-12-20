import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/db';
import { abonosSeparado, gastos, sesionesCaja, ventas } from '@/db/schema';

export type ResumenMedio = {
  inicial: number;
  ventas: number;
  abonos: number;
  gastos: number;
  total: number;
};

export type ResumenCaja =
  | { abierta: false }
  | {
      abierta: true;
      id: number;
      fechaApertura: Date;
      efectivo: ResumenMedio;
      digital: ResumenMedio;
    };

export type SesionCajaHistorial = {
  id: number;
  fechaApertura: Date;
  fechaCierre: Date;
  efectivo: ResumenMedio;
  digital: ResumenMedio;
  totalVentas: number;
  totalGastos: number;
};

type TotalesMedio = {
  efectivo: number;
  digital: number;
};

type FlujosSesion = {
  ventas: TotalesMedio;
  abonos: TotalesMedio;
  gastos: TotalesMedio;
};

const SIN_MOVIMIENTOS: TotalesMedio = { efectivo: 0, digital: 0 };

export async function obtenerSesionCajaAbierta() {
  const [sesion] = await db
    .select()
    .from(sesionesCaja)
    .where(eq(sesionesCaja.estado, 'ABIERTA'))
    .limit(1);
  return sesion ?? null;
}

function crearResumen(
  inicial: number,
  ventas: number,
  abonos: number,
  gastos: number,
): ResumenMedio {
  return {
    inicial,
    ventas,
    abonos,
    gastos,
    total: inicial + ventas + abonos - gastos,
  };
}

function construirResumenes(
  baseEfectivo: number,
  baseDigital: number,
  flujos: FlujosSesion,
) {
  return {
    efectivo: crearResumen(
      baseEfectivo,
      flujos.ventas.efectivo,
      flujos.abonos.efectivo,
      flujos.gastos.efectivo,
    ),
    digital: crearResumen(
      baseDigital,
      flujos.ventas.digital,
      flujos.abonos.digital,
      flujos.gastos.digital,
    ),
  };
}

async function obtenerFlujosSesion(sesionId: number): Promise<FlujosSesion> {
  const [ventasFilas, gastosFilas, abonosFilas] = await Promise.all([
    db
      .select({
        efectivo: sql<number>`coalesce(sum(case when ${ventas.metodoPago} = 'EFECTIVO' then ${ventas.total} else 0 end), 0)::int`,
        digital: sql<number>`coalesce(sum(case when ${ventas.metodoPago} <> 'EFECTIVO' then ${ventas.total} else 0 end), 0)::int`,
      })
      .from(ventas)
      .where(eq(ventas.sesionCajaId, sesionId)),
    db
      .select({
        efectivo: sql<number>`coalesce(sum(case when ${gastos.metodoPago} = 'EFECTIVO' then ${gastos.monto} else 0 end), 0)::int`,
        digital: sql<number>`coalesce(sum(case when ${gastos.metodoPago} <> 'EFECTIVO' then ${gastos.monto} else 0 end), 0)::int`,
      })
      .from(gastos)
      .where(eq(gastos.sesionCajaId, sesionId)),
    db
      .select({
        efectivo: sql<number>`coalesce(sum(case when ${abonosSeparado.metodoPago} = 'EFECTIVO' then ${abonosSeparado.monto} else 0 end), 0)::int`,
        digital: sql<number>`coalesce(sum(case when ${abonosSeparado.metodoPago} <> 'EFECTIVO' then ${abonosSeparado.monto} else 0 end), 0)::int`,
      })
      .from(abonosSeparado)
      .where(eq(abonosSeparado.sesionCajaId, sesionId)),
  ]);

  return {
    ventas: {
      efectivo: Number(ventasFilas[0]?.efectivo ?? 0),
      digital: Number(ventasFilas[0]?.digital ?? 0),
    },
    gastos: {
      efectivo: Number(gastosFilas[0]?.efectivo ?? 0),
      digital: Number(gastosFilas[0]?.digital ?? 0),
    },
    abonos: {
      efectivo: Number(abonosFilas[0]?.efectivo ?? 0),
      digital: Number(abonosFilas[0]?.digital ?? 0),
    },
  };
}

export async function obtenerResumenCaja(): Promise<ResumenCaja> {
  const sesion = await obtenerSesionCajaAbierta();
  if (!sesion) return { abierta: false };

  const flujos = await obtenerFlujosSesion(sesion.id);
  const { efectivo, digital } = construirResumenes(
    sesion.baseEfectivo,
    sesion.baseDigital,
    flujos,
  );

  return {
    abierta: true,
    id: sesion.id,
    fechaApertura: sesion.fechaApertura,
    efectivo,
    digital,
  };
}

export async function obtenerUltimasBasesCaja() {
  const [ultima] = await db
    .select({
      baseEfectivo: sesionesCaja.baseEfectivo,
      baseDigital: sesionesCaja.baseDigital,
    })
    .from(sesionesCaja)
    .where(eq(sesionesCaja.estado, 'CERRADA'))
    .orderBy(desc(sesionesCaja.fechaCierre), desc(sesionesCaja.id))
    .limit(1);

  return ultima ?? { baseEfectivo: 0, baseDigital: 0 };
}

type FilaAgrupada = {
  sesionCajaId: number;
  efectivo: number;
  digital: number;
};

function agruparPorSesion(filas: FilaAgrupada[]) {
  return new Map(
    filas.map((fila) => [
      fila.sesionCajaId,
      { efectivo: Number(fila.efectivo), digital: Number(fila.digital) },
    ]),
  );
}

export async function obtenerHistorialCajas(
  desde: string,
  hasta: string,
): Promise<SesionCajaHistorial[]> {
  const filas = await db
    .select({
      id: sesionesCaja.id,
      fechaApertura: sesionesCaja.fechaApertura,
      fechaCierre: sesionesCaja.fechaCierre,
      baseEfectivo: sesionesCaja.baseEfectivo,
      baseDigital: sesionesCaja.baseDigital,
    })
    .from(sesionesCaja)
    .where(
      and(
        eq(sesionesCaja.estado, 'CERRADA'),
        sql`${sesionesCaja.fechaApertura} >= (${desde}::date::timestamp AT TIME ZONE 'America/Bogota')`,
        sql`${sesionesCaja.fechaApertura} < ((${hasta}::date + 1)::timestamp AT TIME ZONE 'America/Bogota')`,
      ),
    )
    .orderBy(desc(sesionesCaja.fechaApertura), desc(sesionesCaja.id));

  if (filas.length === 0) return [];

  const ids = filas.map((fila) => fila.id);

  const [ventasFilas, gastosFilas, abonosFilas] = await Promise.all([
    db
      .select({
        sesionCajaId: ventas.sesionCajaId,
        efectivo: sql<number>`coalesce(sum(case when ${ventas.metodoPago} = 'EFECTIVO' then ${ventas.total} else 0 end), 0)::int`,
        digital: sql<number>`coalesce(sum(case when ${ventas.metodoPago} <> 'EFECTIVO' then ${ventas.total} else 0 end), 0)::int`,
      })
      .from(ventas)
      .where(inArray(ventas.sesionCajaId, ids))
      .groupBy(ventas.sesionCajaId),
    db
      .select({
        sesionCajaId: gastos.sesionCajaId,
        efectivo: sql<number>`coalesce(sum(case when ${gastos.metodoPago} = 'EFECTIVO' then ${gastos.monto} else 0 end), 0)::int`,
        digital: sql<number>`coalesce(sum(case when ${gastos.metodoPago} <> 'EFECTIVO' then ${gastos.monto} else 0 end), 0)::int`,
      })
      .from(gastos)
      .where(inArray(gastos.sesionCajaId, ids))
      .groupBy(gastos.sesionCajaId),
    db
      .select({
        sesionCajaId: abonosSeparado.sesionCajaId,
        efectivo: sql<number>`coalesce(sum(case when ${abonosSeparado.metodoPago} = 'EFECTIVO' then ${abonosSeparado.monto} else 0 end), 0)::int`,
        digital: sql<number>`coalesce(sum(case when ${abonosSeparado.metodoPago} <> 'EFECTIVO' then ${abonosSeparado.monto} else 0 end), 0)::int`,
      })
      .from(abonosSeparado)
      .where(inArray(abonosSeparado.sesionCajaId, ids))
      .groupBy(abonosSeparado.sesionCajaId),
  ]);

  const ventasPorSesion = agruparPorSesion(ventasFilas);
  const gastosPorSesion = agruparPorSesion(gastosFilas);
  const abonosPorSesion = agruparPorSesion(abonosFilas);

  const resultado: SesionCajaHistorial[] = [];

  for (const fila of filas) {
    if (!fila.fechaCierre) continue;

    const { efectivo, digital } = construirResumenes(
      fila.baseEfectivo,
      fila.baseDigital,
      {
        ventas: ventasPorSesion.get(fila.id) ?? SIN_MOVIMIENTOS,
        gastos: gastosPorSesion.get(fila.id) ?? SIN_MOVIMIENTOS,
        abonos: abonosPorSesion.get(fila.id) ?? SIN_MOVIMIENTOS,
      },
    );

    resultado.push({
      id: fila.id,
      fechaApertura: fila.fechaApertura,
      fechaCierre: fila.fechaCierre,
      efectivo,
      digital,
      totalVentas: efectivo.ventas + digital.ventas,
      totalGastos: efectivo.gastos + digital.gastos,
    });
  }

  return resultado;
}
