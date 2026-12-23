'use server';

import { asc, eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/db';
import { abonosSeparado, METODOS_PAGO, separados, sesionesCaja } from '@/db/schema';
import { formatearCOP } from '@/lib/formato';
import type { SeparadoHistorial } from '@/lib/historial-separados';
import { obtenerSeparadoHistorial } from '@/lib/historial-separados-datos';

const MAX_ENTERO = 2_147_483_647;

export type ResultadoGestionSeparado =
  | { ok: true; separado: SeparadoHistorial }
  | { ok: false; error: string };

export type DatosAbonoSeparado = {
  separadoId: number;
  monto: number;
  metodoPago: (typeof METODOS_PAGO)[number];
  abonoEsperado: number;
  saldoEsperado: number;
};

export type DatosPagoTotalSeparado = {
  separadoId: number;
  metodoPago: (typeof METODOS_PAGO)[number];
  abonoEsperado: number;
  saldoEsperado: number;
};

export type DatosAnulacionSeparado = {
  separadoId: number;
  abonoEsperado: number;
  saldoEsperado: number;
};

const esquemaBase = z.object({
  separadoId: z.number().int().positive('El separado no es válido.'),
  metodoPago: z.enum(METODOS_PAGO, {
    error: 'Selecciona un método de pago válido.',
  }),
  abonoEsperado: z.number().int().min(0).max(10),
  saldoEsperado: z.number().int().min(0).max(MAX_ENTERO),
});

const esquemaAbono = esquemaBase.extend({
  monto: z
    .number()
    .int()
    .min(1, 'El abono debe ser mayor a 0.')
    .max(MAX_ENTERO, 'El abono es demasiado alto.'),
});

const esquemaPagoTotal = esquemaBase;

const esquemaAnulacion = z.object({
  separadoId: z.number().int().positive('El separado no es válido.'),
  abonoEsperado: z.number().int().min(0).max(10),
  saldoEsperado: z.number().int().min(0).max(MAX_ENTERO),
});

class SeparadoRechazado extends Error {}

function revalidarRutasSeparado() {
  revalidatePath('/historial-separados');
  revalidatePath('/separados');
  revalidatePath('/caja');
  revalidatePath('/inventario');
  revalidatePath('/consulta-precios');
  revalidatePath('/');
}

function mensajeInvalido(resultado: {
  success: false;
  error: { issues: { message?: string }[] };
}) {
  return (
    resultado.error.issues[0]?.message ??
    'Revisa los datos del separado e intenta de nuevo.'
  );
}

async function leerSeparadoActualizado(
  separadoId: number,
): Promise<ResultadoGestionSeparado> {
  try {
    const separado = await obtenerSeparadoHistorial(separadoId);
    if (!separado) {
      return {
        ok: false,
        error: 'El movimiento se registró, pero no se encontró el separado. Recarga la página.',
      };
    }
    return { ok: true, separado };
  } catch (error) {
    console.error('No se pudo leer el separado actualizado:', error);
    return {
      ok: false,
      error: 'El movimiento se registró, pero no se pudo actualizar la vista. Recarga la página.',
    };
  }
}

async function aplicarAbono(
  datos: DatosAbonoSeparado | DatosPagoTotalSeparado,
  tipo: 'parcial' | 'total',
): Promise<ResultadoGestionSeparado> {
  try {
    await db.transaction(async (tx) => {
      const [sesion] = await tx
        .select({ id: sesionesCaja.id })
        .from(sesionesCaja)
        .where(eq(sesionesCaja.estado, 'ABIERTA'))
        .limit(1)
        .for('update');

      if (!sesion) {
        throw new SeparadoRechazado(
          'La caja está cerrada. Ábrela desde Caja para registrar abonos.',
        );
      }

      const [fila] = await tx
        .select({
          id: separados.id,
          estado: separados.estado,
          saldoPendiente: separados.saldoPendiente,
          fechaVencimiento: separados.fechaVencimiento,
        })
        .from(separados)
        .where(eq(separados.id, datos.separadoId))
        .limit(1)
        .for('update');

      if (!fila) {
        throw new SeparadoRechazado('El separado ya no existe. Actualiza la página.');
      }
      if (fila.estado === 'ANULADO') {
        throw new SeparadoRechazado('Este separado está anulado y no admite abonos.');
      }
      if (fila.estado === 'PAGADO' || fila.saldoPendiente === 0) {
        throw new SeparadoRechazado('Este separado ya está pagado.');
      }
      if (fila.estado !== 'PENDIENTE' && fila.estado !== 'VENCIDO') {
        throw new SeparadoRechazado('El estado del separado no permite registrar abonos.');
      }

      const abonos = await tx
        .select({ numeroAbono: abonosSeparado.numeroAbono })
        .from(abonosSeparado)
        .where(eq(abonosSeparado.separadoId, datos.separadoId))
        .orderBy(asc(abonosSeparado.numeroAbono));

      const siguienteAbono = (abonos.at(-1)?.numeroAbono ?? 0) + 1;
      if (abonos.length >= 3 || siguienteAbono > 3) {
        throw new SeparadoRechazado(
          'Ya se registraron los 3 abonos permitidos para este separado.',
        );
      }

      const saldoActual = fila.saldoPendiente;
      if (
        datos.abonoEsperado !== siguienteAbono ||
        datos.saldoEsperado !== saldoActual
      ) {
        throw new SeparadoRechazado(
          'El separado cambió desde que abriste el detalle. Recarga la página e intenta de nuevo.',
        );
      }

      const monto =
        tipo === 'total' ? saldoActual : (datos as DatosAbonoSeparado).monto;

      if (siguienteAbono === 3 && monto !== saldoActual) {
        throw new SeparadoRechazado(
          'El tercer abono debe saldar la totalidad del saldo pendiente.',
        );
      }
      if (monto > saldoActual) {
        throw new SeparadoRechazado(
          `El abono no puede superar el saldo pendiente de ${formatearCOP(saldoActual)}.`,
        );
      }

      const vencido =
        fila.estado === 'VENCIDO' ||
        (fila.estado === 'PENDIENTE' && fila.fechaVencimiento.getTime() < Date.now());
      const nuevoSaldo = saldoActual - monto;
      const nuevoEstado = nuevoSaldo === 0 ? 'PAGADO' : vencido ? 'VENCIDO' : 'PENDIENTE';

      await tx.insert(abonosSeparado).values({
        separadoId: datos.separadoId,
        sesionCajaId: sesion.id,
        numeroAbono: siguienteAbono,
        monto,
        metodoPago: datos.metodoPago,
        saldoRestante: nuevoSaldo,
      });

      await tx
        .update(separados)
        .set({ saldoPendiente: nuevoSaldo, estado: nuevoEstado })
        .where(eq(separados.id, datos.separadoId));
    });
  } catch (error) {
    if (error instanceof SeparadoRechazado) {
      return { ok: false, error: error.message };
    }
    console.error('No se pudo registrar el abono del separado:', error);
    return { ok: false, error: 'No se pudo registrar el abono. Intenta de nuevo.' };
  }

  revalidarRutasSeparado();
  return leerSeparadoActualizado(datos.separadoId);
}

// shortcut: sin clave de idempotencia; el botón bloquea el doble envío y el servidor valida abonoEsperado/saldoEsperado contra el estado bloqueado.
export async function registrarAbonoSeparado(
  datos: DatosAbonoSeparado,
): Promise<ResultadoGestionSeparado> {
  const resultado = esquemaAbono.safeParse(datos);
  if (!resultado.success) {
    return { ok: false, error: mensajeInvalido(resultado) };
  }
  return aplicarAbono(resultado.data, 'parcial');
}

export async function pagarSaldoSeparado(
  datos: DatosPagoTotalSeparado,
): Promise<ResultadoGestionSeparado> {
  const resultado = esquemaPagoTotal.safeParse(datos);
  if (!resultado.success) {
    return { ok: false, error: mensajeInvalido(resultado) };
  }
  return aplicarAbono(resultado.data, 'total');
}

export async function anularSeparado(
  datos: DatosAnulacionSeparado,
): Promise<ResultadoGestionSeparado> {
  const resultado = esquemaAnulacion.safeParse(datos);
  if (!resultado.success) {
    return { ok: false, error: mensajeInvalido(resultado) };
  }

  const { separadoId } = resultado.data;

  try {
    await db.transaction(async (tx) => {
      const [sesion] = await tx
        .select({ id: sesionesCaja.id })
        .from(sesionesCaja)
        .where(eq(sesionesCaja.estado, 'ABIERTA'))
        .limit(1)
        .for('update');

      if (!sesion) {
        throw new SeparadoRechazado(
          'La caja está cerrada. Ábrela desde Caja para poder anular separados.',
        );
      }

      const [fila] = await tx
        .select({
          id: separados.id,
          estado: separados.estado,
          saldoPendiente: separados.saldoPendiente,
        })
        .from(separados)
        .where(eq(separados.id, separadoId))
        .limit(1)
        .for('update');

      if (!fila) {
        throw new SeparadoRechazado('El separado ya no existe. Actualiza la página.');
      }
      if (fila.estado === 'ANULADO') {
        throw new SeparadoRechazado('Este separado ya está anulado.');
      }
      if (fila.estado === 'PAGADO') {
        throw new SeparadoRechazado('Un separado pagado no se puede anular.');
      }
      if (fila.estado !== 'PENDIENTE' && fila.estado !== 'VENCIDO') {
        throw new SeparadoRechazado('El estado del separado no permite anularlo.');
      }

      const abonos = await tx
        .select({ numeroAbono: abonosSeparado.numeroAbono })
        .from(abonosSeparado)
        .where(eq(abonosSeparado.separadoId, separadoId))
        .orderBy(asc(abonosSeparado.numeroAbono));

      const siguienteAbono = (abonos.at(-1)?.numeroAbono ?? 0) + 1;
      if (
        resultado.data.abonoEsperado !== siguienteAbono ||
        resultado.data.saldoEsperado !== fila.saldoPendiente
      ) {
        throw new SeparadoRechazado(
          'El separado cambió desde que abriste el detalle. Recarga la página e intenta de nuevo.',
        );
      }

      // Sin reembolso automático: si el usuario decide devolver dinero, lo registra como gasto de Devoluciones.
      await tx
        .update(separados)
        .set({ estado: 'ANULADO', saldoPendiente: 0 })
        .where(eq(separados.id, separadoId));

      await tx.execute(sql`
        UPDATE productos p
        SET stock = p.stock + d.cantidad
        FROM (
          SELECT producto_id, SUM(cantidad)::int AS cantidad
          FROM detalle_separados
          WHERE separado_id = ${separadoId}
          GROUP BY producto_id
        ) d
        WHERE p.id = d.producto_id
      `);
    });
  } catch (error) {
    if (error instanceof SeparadoRechazado) {
      return { ok: false, error: error.message };
    }
    console.error('No se pudo anular el separado:', error);
    return { ok: false, error: 'No se pudo anular el separado. Intenta de nuevo.' };
  }

  revalidarRutasSeparado();
  return leerSeparadoActualizado(separadoId);
}
