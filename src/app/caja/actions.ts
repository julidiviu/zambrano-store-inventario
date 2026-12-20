'use server';

import { eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/db';
import { sesionesCaja } from '@/db/schema';

export type ErroresApertura = {
  baseEfectivo?: string;
  baseDigital?: string;
};

export type EstadoAbrirCaja = {
  error?: string;
  errores?: ErroresApertura;
};

export type EstadoCerrarCaja = {
  error?: string;
};

const MAX_ENTERO = 2_147_483_647;

function baseRequerida(etiqueta: string) {
  return z
    .string()
    .trim()
    .regex(
      /^\d+$/,
      `Ingresa la base inicial de ${etiqueta} en pesos enteros (puede ser 0).`,
    )
    .transform(Number)
    .refine(
      (valor) => valor <= MAX_ENTERO,
      `La base inicial de ${etiqueta} es demasiado alta.`,
    );
}

const esquemaApertura = z.object({
  baseEfectivo: baseRequerida('caja efectivo'),
  baseDigital: baseRequerida('caja digital'),
});

function textoFormulario(valor: FormDataEntryValue | null) {
  return typeof valor === 'string' ? valor : '';
}

function esConflictoUnico(error: unknown) {
  if (typeof error !== 'object' || error === null) return false;
  const conCodigo = error as { code?: unknown; cause?: unknown };
  if (conCodigo.code === '23505') return true;
  if (typeof conCodigo.cause === 'object' && conCodigo.cause !== null) {
    return (conCodigo.cause as { code?: unknown }).code === '23505';
  }
  return false;
}

function revalidarCaja() {
  revalidatePath('/caja');
  revalidatePath('/');
  revalidatePath('/nueva-venta');
}

export async function abrirCaja(
  _estadoPrevio: EstadoAbrirCaja,
  formData: FormData,
): Promise<EstadoAbrirCaja> {
  const resultado = esquemaApertura.safeParse({
    baseEfectivo: textoFormulario(formData.get('baseEfectivo')),
    baseDigital: textoFormulario(formData.get('baseDigital')),
  });

  if (!resultado.success) {
    const errores: ErroresApertura = {};
    for (const problema of resultado.error.issues) {
      const campo = problema.path[0];
      if (campo === 'baseEfectivo' || campo === 'baseDigital') {
        errores[campo] ??= problema.message;
      }
    }
    return Object.keys(errores).length > 0
      ? { errores }
      : { error: 'Revisa las bases iniciales.' };
  }

  try {
    const abierta = await db.transaction(async (tx) => {
      const [existente] = await tx
        .select({ id: sesionesCaja.id })
        .from(sesionesCaja)
        .where(eq(sesionesCaja.estado, 'ABIERTA'))
        .limit(1);

      if (existente) return false;

      await tx.insert(sesionesCaja).values({
        estado: 'ABIERTA',
        baseEfectivo: resultado.data.baseEfectivo,
        baseDigital: resultado.data.baseDigital,
      });
      return true;
    });

    if (!abierta) {
      return {
        error: 'Ya hay una caja abierta. Actualiza la página para ver el turno actual.',
      };
    }
  } catch (error) {
    if (esConflictoUnico(error)) {
      return {
        error: 'Ya hay una caja abierta. Actualiza la página para ver el turno actual.',
      };
    }
    console.error('No se pudo abrir la caja:', error);
    return { error: 'No se pudo abrir la caja. Intenta de nuevo.' };
  }

  revalidarCaja();
  return {};
}

export async function cerrarCaja(): Promise<EstadoCerrarCaja> {
  try {
    const cerrada = await db.transaction(async (tx) => {
      const [sesion] = await tx
        .select({ id: sesionesCaja.id })
        .from(sesionesCaja)
        .where(eq(sesionesCaja.estado, 'ABIERTA'))
        .limit(1)
        .for('update');

      if (!sesion) return false;

      const actualizadas = await tx
        .update(sesionesCaja)
        .set({ estado: 'CERRADA', fechaCierre: sql`now()` })
        .where(eq(sesionesCaja.id, sesion.id))
        .returning({ id: sesionesCaja.id });

      return actualizadas.length > 0;
    });

    if (!cerrada) {
      return { error: 'No hay una caja abierta para cerrar. Actualiza la página.' };
    }
  } catch (error) {
    console.error('No se pudo cerrar la caja:', error);
    return { error: 'No se pudo cerrar la caja. Intenta de nuevo.' };
  }

  revalidarCaja();
  return {};
}
