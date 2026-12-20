'use server';

import { and, asc, eq, inArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/db';
import { CATEGORIAS_GASTO, gastos, METODOS_PAGO, sesionesCaja } from '@/db/schema';

const MAX_ENTERO = 2_147_483_647;

export type ErroresGasto = {
  concepto?: string;
  categoria?: string;
  monto?: string;
  metodoPago?: string;
  notas?: string;
};

export type EstadoRegistrarGasto = {
  ok?: true;
  error?: string;
  errores?: ErroresGasto;
};

export type ResultadoEliminarGastos =
  | { ok: true; eliminados: number }
  | { ok: false; error: string };

const esquemaGasto = z.object({
  concepto: z
    .string()
    .trim()
    .min(1, 'Ingresa el concepto del gasto.')
    .max(150, 'El concepto es demasiado largo.'),
  categoria: z.enum(CATEGORIAS_GASTO, {
    error: 'Selecciona una categoría válida.',
  }),
  monto: z
    .string()
    .trim()
    .regex(/^\d+$/, 'Ingresa el monto en pesos enteros.')
    .transform(Number)
    .refine((valor) => valor > 0, 'El monto debe ser mayor a 0.')
    .refine((valor) => valor <= MAX_ENTERO, 'El monto es demasiado alto.'),
  metodoPago: z.enum(METODOS_PAGO, {
    error: 'Selecciona un método de pago válido.',
  }),
  notas: z.string().trim().max(500, 'Las notas son demasiado largas.'),
});

const esquemaEliminar = z
  .array(z.number().int().positive())
  .min(1, 'Selecciona al menos un gasto para eliminar.')
  .max(500, 'Selecciona como máximo 500 gastos.')
  .refine((ids) => new Set(ids).size === ids.length, 'Hay gastos repetidos.');

function textoFormulario(valor: FormDataEntryValue | null) {
  return typeof valor === 'string' ? valor : '';
}

function revalidarGastos() {
  revalidatePath('/gastos');
  revalidatePath('/caja');
  revalidatePath('/');
}

export async function registrarGasto(
  _estadoPrevio: EstadoRegistrarGasto,
  formData: FormData,
): Promise<EstadoRegistrarGasto> {
  const resultado = esquemaGasto.safeParse({
    concepto: textoFormulario(formData.get('concepto')),
    categoria: textoFormulario(formData.get('categoria')),
    monto: textoFormulario(formData.get('monto')),
    metodoPago: textoFormulario(formData.get('metodoPago')),
    notas: textoFormulario(formData.get('notas')),
  });

  if (!resultado.success) {
    const errores: ErroresGasto = {};
    for (const problema of resultado.error.issues) {
      const campo = problema.path[0];
      if (
        campo === 'concepto' ||
        campo === 'categoria' ||
        campo === 'monto' ||
        campo === 'metodoPago' ||
        campo === 'notas'
      ) {
        errores[campo] ??= problema.message;
      }
    }
    return Object.keys(errores).length > 0
      ? { errores }
      : { error: 'Revisa los datos del gasto.' };
  }

  const { concepto, categoria, monto, metodoPago, notas } = resultado.data;

  try {
    const creado = await db.transaction(async (tx) => {
      const [sesion] = await tx
        .select({ id: sesionesCaja.id })
        .from(sesionesCaja)
        .where(eq(sesionesCaja.estado, 'ABIERTA'))
        .limit(1)
        .for('update');

      if (!sesion) {
        return {
          ok: false as const,
          error: 'La caja está cerrada. Ábrela desde el módulo Caja para poder registrar gastos.',
        };
      }

      await tx.insert(gastos).values({
        sesionCajaId: sesion.id,
        concepto,
        categoria,
        monto,
        metodoPago,
        notas: notas || null,
      });

      return { ok: true as const };
    });

    if (!creado.ok) return { error: creado.error };
  } catch (error) {
    console.error('No se pudo registrar el gasto:', error);
    return { error: 'No se pudo registrar el gasto. Intenta de nuevo.' };
  }

  revalidarGastos();
  return { ok: true };
}

export async function eliminarGastos(ids: number[]): Promise<ResultadoEliminarGastos> {
  const resultado = esquemaEliminar.safeParse(ids);
  if (!resultado.success) {
    return {
      ok: false,
      error: resultado.error.issues[0]?.message ?? 'Revisa los gastos seleccionados.',
    };
  }

  const idsUnicos = resultado.data;

  try {
    const borrado = await db.transaction(async (tx) => {
      const [sesion] = await tx
        .select({ id: sesionesCaja.id })
        .from(sesionesCaja)
        .where(eq(sesionesCaja.estado, 'ABIERTA'))
        .limit(1)
        .for('update');

      if (!sesion) {
        return {
          ok: false as const,
          error: 'La caja está cerrada. Ábrela para poder eliminar gastos.',
        };
      }

      const filas = await tx
        .select({ id: gastos.id, sesionCajaId: gastos.sesionCajaId })
        .from(gastos)
        .where(inArray(gastos.id, idsUnicos))
        .orderBy(asc(gastos.id))
        .for('update');

      if (filas.length !== idsUnicos.length) {
        return {
          ok: false as const,
          error: 'Alguno de los gastos ya no existe. Actualiza la página e intenta de nuevo.',
        };
      }

      if (filas.some((fila) => fila.sesionCajaId !== sesion.id)) {
        return {
          ok: false as const,
          error: 'Solo se pueden eliminar gastos de la caja abierta.',
        };
      }

      const eliminados = await tx
        .delete(gastos)
        .where(and(inArray(gastos.id, idsUnicos), eq(gastos.sesionCajaId, sesion.id)))
        .returning({ id: gastos.id });

      return { ok: true as const, eliminados: eliminados.length };
    });

    if (!borrado.ok) return borrado;

    revalidarGastos();
    return borrado;
  } catch (error) {
    console.error('No se pudieron eliminar los gastos:', error);
    return { ok: false, error: 'No se pudieron eliminar los gastos. Intenta de nuevo.' };
  }
}
