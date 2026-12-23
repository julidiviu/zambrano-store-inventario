'use server';

import { and, eq, ne } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/db';
import { clientes } from '@/db/schema';
import { esquemaCliente } from '@/lib/clientes-esquema';

export type ErroresCliente = {
  cedula?: string;
  nombre?: string;
  telefono?: string;
  correo?: string;
  direccion?: string;
};

export type ResultadoCliente =
  | { ok: true }
  | { ok: false; error?: string; errores?: ErroresCliente };

const MAX_ENTERO = 2_147_483_647;

const idCliente = z
  .string()
  .trim()
  .regex(/^\d+$/, 'El cliente no es válido.')
  .transform(Number)
  .refine(
    (valor) => Number.isSafeInteger(valor) && valor > 0 && valor <= MAX_ENTERO,
    'El cliente no es válido.',
  );

const esquemaActualizar = esquemaCliente.extend({ id: idCliente });

const CAMPOS_CLIENTE = ['cedula', 'nombre', 'telefono', 'correo', 'direccion'] as const;

function textoFormulario(valor: FormDataEntryValue | null) {
  return typeof valor === 'string' ? valor : '';
}

function datosCliente(formData: FormData) {
  return {
    cedula: textoFormulario(formData.get('cedula')),
    nombre: textoFormulario(formData.get('nombre')),
    telefono: textoFormulario(formData.get('telefono')),
    correo: textoFormulario(formData.get('correo')),
    direccion: textoFormulario(formData.get('direccion')),
  };
}

function recogerErrores(problemas: z.ZodIssue[]): ErroresCliente {
  const errores: ErroresCliente = {};
  for (const problema of problemas) {
    const campo = problema.path[0];
    if (typeof campo === 'string' && (CAMPOS_CLIENTE as readonly string[]).includes(campo)) {
      errores[campo as keyof ErroresCliente] ??= problema.message;
    }
  }
  return errores;
}

function esCodigoDuplicado(error: unknown) {
  const causa = error as { code?: string; cause?: { code?: string } };
  return causa?.code === '23505' || causa?.cause?.code === '23505';
}

function revalidarClientes() {
  revalidatePath('/clientes');
  revalidatePath('/');
}

export async function actualizarCliente(formData: FormData): Promise<ResultadoCliente> {
  const resultado = esquemaActualizar.safeParse({
    ...datosCliente(formData),
    id: textoFormulario(formData.get('id')),
  });
  if (!resultado.success) {
    const errores = recogerErrores(resultado.error.issues);
    if (Object.keys(errores).length > 0) return { ok: false, errores };
    const idInvalido = resultado.error.issues.some((problema) => problema.path[0] === 'id');
    return {
      ok: false,
      error: idInvalido ? 'El cliente no es válido.' : 'Revisa los datos del cliente.',
    };
  }

  const datos = resultado.data;

  try {
    const [duplicado] = await db
      .select({ id: clientes.id })
      .from(clientes)
      .where(and(eq(clientes.cedula, datos.cedula), ne(clientes.id, datos.id)))
      .limit(1);
    if (duplicado) {
      return {
        ok: false,
        errores: { cedula: 'Ya existe un cliente con esa cédula.' },
      };
    }

    const [actualizado] = await db
      .update(clientes)
      .set({
        cedula: datos.cedula,
        nombre: datos.nombre,
        telefono: datos.telefono,
        correo: datos.correo || null,
        direccion: datos.direccion || null,
      })
      .where(eq(clientes.id, datos.id))
      .returning({ id: clientes.id });

    if (!actualizado) {
      return { ok: false, error: 'El cliente ya no existe.' };
    }
  } catch (error) {
    if (esCodigoDuplicado(error)) {
      return {
        ok: false,
        errores: { cedula: 'Ya existe un cliente con esa cédula.' },
      };
    }
    console.error('No se pudo actualizar el cliente:', error);
    return { ok: false, error: 'No se pudo guardar el cliente. Intenta de nuevo.' };
  }

  revalidarClientes();
  return { ok: true };
}
