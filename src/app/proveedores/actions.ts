'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/db';
import { proveedores } from '@/db/schema';
import { esquemaProveedor } from '@/lib/proveedores-esquema';

export type ErroresProveedor = {
  nombre?: string;
  telefono?: string;
  correo?: string;
  direccion?: string;
};

export type ResultadoProveedor =
  | { ok: true }
  | { ok: false; error?: string; errores?: ErroresProveedor };

const MAX_ENTERO = 2_147_483_647;

const idProveedor = z
  .string()
  .trim()
  .regex(/^\d+$/, 'El proveedor no es válido.')
  .transform(Number)
  .refine(
    (valor) => Number.isSafeInteger(valor) && valor > 0 && valor <= MAX_ENTERO,
    'El proveedor no es válido.',
  );

const esquemaCrear = esquemaProveedor;
const esquemaActualizar = esquemaProveedor.extend({ id: idProveedor });
const esquemaCambioActivo = z.object({
  id: z.number().int().positive(),
  activo: z.boolean(),
});

const CAMPOS_PROVEEDOR = ['nombre', 'telefono', 'correo', 'direccion'] as const;

function textoFormulario(valor: FormDataEntryValue | null) {
  return typeof valor === 'string' ? valor : '';
}

function datosProveedor(formData: FormData) {
  return {
    nombre: textoFormulario(formData.get('nombre')),
    telefono: textoFormulario(formData.get('telefono')),
    correo: textoFormulario(formData.get('correo')),
    direccion: textoFormulario(formData.get('direccion')),
  };
}

function recogerErrores(problemas: z.ZodIssue[]): ErroresProveedor {
  const errores: ErroresProveedor = {};
  for (const problema of problemas) {
    const campo = problema.path[0];
    if (typeof campo === 'string' && (CAMPOS_PROVEEDOR as readonly string[]).includes(campo)) {
      errores[campo as keyof ErroresProveedor] ??= problema.message;
    }
  }
  return errores;
}

function revalidarProveedores() {
  revalidatePath('/proveedores');
  revalidatePath('/inventario');
}

export async function crearProveedor(formData: FormData): Promise<ResultadoProveedor> {
  const resultado = esquemaCrear.safeParse(datosProveedor(formData));
  if (!resultado.success) {
    const errores = recogerErrores(resultado.error.issues);
    return Object.keys(errores).length > 0
      ? { ok: false, errores }
      : { ok: false, error: 'Revisa los datos del proveedor.' };
  }

  const datos = resultado.data;

  try {
    await db.insert(proveedores).values({
      nombre: datos.nombre,
      telefono: datos.telefono || null,
      correo: datos.correo || null,
      direccion: datos.direccion || null,
    });
  } catch (error) {
    console.error('No se pudo crear el proveedor:', error);
    return { ok: false, error: 'No se pudo guardar el proveedor. Intenta de nuevo.' };
  }

  revalidarProveedores();
  return { ok: true };
}

export async function actualizarProveedor(formData: FormData): Promise<ResultadoProveedor> {
  const resultado = esquemaActualizar.safeParse({
    ...datosProveedor(formData),
    id: textoFormulario(formData.get('id')),
  });
  if (!resultado.success) {
    const errores = recogerErrores(resultado.error.issues);
    if (Object.keys(errores).length > 0) return { ok: false, errores };
    return { ok: false, error: 'Revisa los datos del proveedor.' };
  }

  const datos = resultado.data;

  try {
    const [actualizado] = await db
      .update(proveedores)
      .set({
        nombre: datos.nombre,
        telefono: datos.telefono || null,
        correo: datos.correo || null,
        direccion: datos.direccion || null,
      })
      .where(eq(proveedores.id, datos.id))
      .returning({ id: proveedores.id });

    if (!actualizado) {
      return { ok: false, error: 'El proveedor ya no existe.' };
    }
  } catch (error) {
    console.error('No se pudo actualizar el proveedor:', error);
    return { ok: false, error: 'No se pudo guardar el proveedor. Intenta de nuevo.' };
  }

  revalidarProveedores();
  return { ok: true };
}

export async function cambiarActivoProveedor(entrada: {
  id: number;
  activo: boolean;
}): Promise<ResultadoProveedor> {
  const resultado = esquemaCambioActivo.safeParse(entrada);
  if (!resultado.success) {
    return { ok: false, error: 'El proveedor no es válido.' };
  }

  try {
    const [actualizado] = await db
      .update(proveedores)
      .set({ activo: resultado.data.activo })
      .where(eq(proveedores.id, resultado.data.id))
      .returning({ id: proveedores.id });

    if (!actualizado) {
      return { ok: false, error: 'El proveedor ya no existe.' };
    }
  } catch (error) {
    console.error('No se pudo cambiar el estado del proveedor:', error);
    return { ok: false, error: 'No se pudo actualizar el proveedor. Intenta de nuevo.' };
  }

  revalidarProveedores();
  return { ok: true };
}
