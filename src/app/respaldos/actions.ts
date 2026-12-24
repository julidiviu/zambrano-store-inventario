'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { CONFIRMACION_ELIMINAR } from '@/lib/respaldos';
import { eliminarTodosLosDatos } from '@/lib/respaldos-datos';

const esquemaEliminar = z.object({
  confirmacion: z.literal(CONFIRMACION_ELIMINAR),
});

export type ResultadoEliminarDatos = { ok: true } | { ok: false; error: string };

export async function eliminarDatosSistema(confirmacion: string): Promise<ResultadoEliminarDatos> {
  const resultado = esquemaEliminar.safeParse({ confirmacion: confirmacion.trim() });
  if (!resultado.success) {
    return { ok: false, error: 'Escribe ELIMINAR para confirmar.' };
  }

  try {
    const eliminado = await eliminarTodosLosDatos();
    if (!eliminado.ok) return eliminado;
    revalidatePath('/', 'layout');
    return { ok: true };
  } catch (error) {
    console.error('Error al eliminar todos los datos:', error);
    return { ok: false, error: 'No se pudieron eliminar los datos. Intenta de nuevo.' };
  }
}
