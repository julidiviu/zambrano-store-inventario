'use server';

import { and, eq, ne, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/db';
import { categoriasProducto, productos, proveedores } from '@/db/schema';
import { eliminarFotoProducto, guardarFotoProducto } from '@/lib/imagenes';
import { interpretarCategoriaProducto } from '@/lib/inventario';
import { esquemaProveedor } from '@/lib/proveedores-esquema';
import { resolverStockEdicion } from '@/lib/reglas-venta';

const MAX_ENTERO = 2_147_483_647;

export type ErroresProducto = {
  codigo?: string;
  nombre?: string;
  categoriaId?: string;
  categoriaNueva?: string;
  proveedorId?: string;
  costo?: string;
  precioVenta?: string;
  stock?: string;
  stockMinimo?: string;
  foto?: string;
  proveedorNombre?: string;
  proveedorTelefono?: string;
  proveedorCorreo?: string;
  proveedorDireccion?: string;
};

export type ResultadoProducto =
  | { ok: true }
  | { ok: false; error?: string; errores?: ErroresProducto };

const idPositivo = (mensaje: string) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, mensaje)
    .transform(Number)
    .refine((valor) => Number.isSafeInteger(valor) && valor > 0 && valor <= MAX_ENTERO, mensaje);

const enteroNoNegativo = (mensajeRequerido: string) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, mensajeRequerido)
    .transform(Number)
    .refine((valor) => valor <= MAX_ENTERO, 'El valor es demasiado alto.');

const camposProducto = {
  codigo: z
    .string()
    .trim()
    .min(1, 'Ingresa el código del producto.')
    .max(50, 'El código es demasiado largo.')
    .transform((valor) => valor.toUpperCase()),
  nombre: z
    .string()
    .trim()
    .min(1, 'Ingresa el nombre del producto.')
    .max(150, 'El nombre es demasiado largo.'),
  categoriaId: z.string().trim(),
  categoriaNueva: z.string().trim(),
  proveedor: z.string().trim().max(30),
  costo: enteroNoNegativo('Ingresa el costo en pesos enteros.'),
  precioVenta: enteroNoNegativo('Ingresa el precio de venta en pesos enteros.').refine(
    (valor) => valor > 0,
    'El precio de venta debe ser mayor a 0.',
  ),
  stock: enteroNoNegativo('Ingresa el stock en unidades enteras.'),
  stockMinimo: enteroNoNegativo('Ingresa el stock mínimo en unidades enteras.'),
};

const esquemaCrear = z.object(camposProducto);
const esquemaActualizar = z.object(camposProducto).extend({
  id: idPositivo('El producto no es válido.'),
  stockOriginal: enteroNoNegativo('Ingresa el stock original en unidades enteras.'),
});

const esquemaCambioActivo = z.object({
  id: z.number().int().positive(),
  activo: z.boolean(),
});

const CAMPOS_PRODUCTO = [
  'codigo',
  'nombre',
  'categoriaId',
  'proveedorId',
  'costo',
  'precioVenta',
  'stock',
  'stockMinimo',
  'foto',
  'proveedorNombre',
  'proveedorTelefono',
  'proveedorCorreo',
  'proveedorDireccion',
] as const;

type CampoError = (typeof CAMPOS_PRODUCTO)[number];

function textoFormulario(valor: FormDataEntryValue | null) {
  return typeof valor === 'string' ? valor : '';
}

function archivoFoto(formData: FormData): File | null {
  const valor = formData.get('foto');
  return valor instanceof File && valor.size > 0 ? valor : null;
}

function datosProducto(formData: FormData) {
  return {
    codigo: textoFormulario(formData.get('codigo')),
    nombre: textoFormulario(formData.get('nombre')),
    categoriaId: textoFormulario(formData.get('categoriaId')),
    categoriaNueva: textoFormulario(formData.get('categoriaNueva')),
    proveedor: textoFormulario(formData.get('proveedor')),
    costo: textoFormulario(formData.get('costo')),
    precioVenta: textoFormulario(formData.get('precioVenta')),
    stock: textoFormulario(formData.get('stock')),
    stockMinimo: textoFormulario(formData.get('stockMinimo')),
  };
}

function datosProveedorNuevo(formData: FormData) {
  return {
    nombre: textoFormulario(formData.get('proveedorNombre')),
    telefono: textoFormulario(formData.get('proveedorTelefono')),
    correo: textoFormulario(formData.get('proveedorCorreo')),
    direccion: textoFormulario(formData.get('proveedorDireccion')),
  };
}

function recogerErrores(problemas: z.ZodIssue[]): ErroresProducto {
  const errores: ErroresProducto = {};
  for (const problema of problemas) {
    const campo = problema.path[0];
    if (typeof campo === 'string' && (CAMPOS_PRODUCTO as readonly string[]).includes(campo)) {
      errores[campo as CampoError] ??= problema.message;
    }
  }
  return errores;
}

function esCodigoDuplicado(error: unknown) {
  const causa = error as { code?: string; cause?: { code?: string } };
  return causa?.code === '23505' || causa?.cause?.code === '23505';
}

function revalidarInventario() {
  revalidatePath('/inventario');
  revalidatePath('/nueva-venta');
  revalidatePath('/separados');
  revalidatePath('/consulta-precios');
  revalidatePath('/');
}

function proveedorIdValido(valor: string): number | null | 'invalido' {
  if (!valor) return null;
  if (!/^\d+$/.test(valor)) return 'invalido';
  const numero = Number(valor);
  return Number.isSafeInteger(numero) && numero > 0 && numero <= MAX_ENTERO ? numero : 'invalido';
}

type Transaccion = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function categoriaExiste(tx: Transaccion, id: number) {
  const [categoria] = await tx
    .select({ id: categoriasProducto.id })
    .from(categoriasProducto)
    .where(eq(categoriasProducto.id, id))
    .limit(1);
  return Boolean(categoria);
}

async function obtenerOCrearCategoria(tx: Transaccion, nombre: string): Promise<number | null> {
  const busqueda = sql`lower(${categoriasProducto.nombre}) = lower(${nombre})`;
  const [existente] = await tx
    .select({ id: categoriasProducto.id })
    .from(categoriasProducto)
    .where(busqueda)
    .limit(1);
  if (existente) return existente.id;

  const [creada] = await tx
    .insert(categoriasProducto)
    .values({ nombre })
    .onConflictDoNothing({ target: categoriasProducto.nombre })
    .returning({ id: categoriasProducto.id });
  if (creada) return creada.id;

  const [porNombre] = await tx
    .select({ id: categoriasProducto.id })
    .from(categoriasProducto)
    .where(busqueda)
    .limit(1);
  return porNombre?.id ?? null;
}

export async function crearProducto(formData: FormData): Promise<ResultadoProducto> {
  const resultado = esquemaCrear.safeParse(datosProducto(formData));
  if (!resultado.success) {
    const errores = recogerErrores(resultado.error.issues);
    return Object.keys(errores).length > 0
      ? { ok: false, errores }
      : { ok: false, error: 'Revisa los datos del producto.' };
  }

  const datos = resultado.data;
  const categoriaInterpretada = interpretarCategoriaProducto(
    datos.categoriaId,
    datos.categoriaNueva,
  );
  if (!categoriaInterpretada.ok) {
    return { ok: false, errores: categoriaInterpretada.errores };
  }
  const categoriaSolicitada = categoriaInterpretada.categoria;

  const proveedorId = datos.proveedor === 'nuevo' ? null : proveedorIdValido(datos.proveedor);
  if (proveedorId === 'invalido') {
    return { ok: false, errores: { proveedorId: 'Selecciona un proveedor válido.' } };
  }

  let proveedorNuevo: z.infer<typeof esquemaProveedor> | null = null;
  if (datos.proveedor === 'nuevo') {
    const validacion = esquemaProveedor.safeParse(datosProveedorNuevo(formData));
    if (!validacion.success) {
      const errores: ErroresProducto = {};
      for (const problema of validacion.error.issues) {
        const campo = problema.path[0];
        if (campo === 'nombre') errores.proveedorNombre ??= problema.message;
        if (campo === 'telefono') errores.proveedorTelefono ??= problema.message;
        if (campo === 'correo') errores.proveedorCorreo ??= problema.message;
        if (campo === 'direccion') errores.proveedorDireccion ??= problema.message;
      }
      return { ok: false, errores };
    }
    proveedorNuevo = validacion.data;
  }

  let fotoUrl: string | null = null;
  const archivo = archivoFoto(formData);
  if (archivo) {
    const guardada = await guardarFotoProducto(archivo);
    if (!guardada.ok) return { ok: false, errores: { foto: guardada.error } };
    fotoUrl = guardada.url;
  }

  try {
    const creado = await db.transaction(async (tx) => {
      const [duplicado] = await tx
        .select({ id: productos.id })
        .from(productos)
        .where(eq(productos.codigo, datos.codigo))
        .limit(1);
      if (duplicado) {
        return {
          ok: false as const,
          errores: { codigo: 'Ya existe un producto con ese código.' },
        };
      }

      if (
        categoriaSolicitada.tipo === 'existente' &&
        !(await categoriaExiste(tx, categoriaSolicitada.id))
      ) {
        return {
          ok: false as const,
          errores: { categoriaId: 'Selecciona una categoría válida.' },
        };
      }

      let proveedorFinal = proveedorId;
      if (!proveedorNuevo && proveedorFinal !== null) {
        const [proveedor] = await tx
          .select({ id: proveedores.id, activo: proveedores.activo })
          .from(proveedores)
          .where(eq(proveedores.id, proveedorFinal))
          .limit(1);
        if (!proveedor || !proveedor.activo) {
          return {
            ok: false as const,
            errores: { proveedorId: 'Selecciona un proveedor activo.' },
          };
        }
      }

      const categoriaId =
        categoriaSolicitada.tipo === 'existente'
          ? categoriaSolicitada.id
          : await obtenerOCrearCategoria(tx, categoriaSolicitada.nombre);
      if (categoriaId === null) {
        return {
          ok: false as const,
          errores: { categoriaNueva: 'No se pudo crear la categoría. Intenta de nuevo.' },
        };
      }

      if (proveedorNuevo) {
        const [creado] = await tx
          .insert(proveedores)
          .values({
            nombre: proveedorNuevo.nombre,
            telefono: proveedorNuevo.telefono || null,
            correo: proveedorNuevo.correo || null,
            direccion: proveedorNuevo.direccion || null,
          })
          .returning({ id: proveedores.id });
        proveedorFinal = creado.id;
      }

      await tx.insert(productos).values({
        codigo: datos.codigo,
        nombre: datos.nombre,
        fotoUrl,
        categoriaId,
        proveedorId: proveedorFinal,
        costo: datos.costo,
        precioVenta: datos.precioVenta,
        stock: datos.stock,
        stockMinimo: datos.stockMinimo,
      });

      return { ok: true as const };
    });

    if (!creado.ok) {
      if (fotoUrl) await eliminarFotoProducto(fotoUrl);
      return creado;
    }
  } catch (error) {
    if (fotoUrl) await eliminarFotoProducto(fotoUrl);
    if (esCodigoDuplicado(error)) {
      return { ok: false, errores: { codigo: 'Ya existe un producto con ese código.' } };
    }
    console.error('No se pudo crear el producto:', error);
    return { ok: false, error: 'No se pudo guardar el producto. Intenta de nuevo.' };
  }

  revalidarInventario();
  return { ok: true };
}

export async function actualizarProducto(formData: FormData): Promise<ResultadoProducto> {
  const resultado = esquemaActualizar.safeParse({
    ...datosProducto(formData),
    id: textoFormulario(formData.get('id')),
    stockOriginal: textoFormulario(formData.get('stockOriginal')),
  });
  if (!resultado.success) {
    const errores = recogerErrores(resultado.error.issues);
    return Object.keys(errores).length > 0
      ? { ok: false, errores }
      : { ok: false, error: 'Revisa los datos del producto.' };
  }

  const datos = resultado.data;
  const categoriaInterpretada = interpretarCategoriaProducto(
    datos.categoriaId,
    datos.categoriaNueva,
  );
  if (!categoriaInterpretada.ok) {
    return { ok: false, errores: categoriaInterpretada.errores };
  }
  const categoriaSolicitada = categoriaInterpretada.categoria;

  const proveedorId = datos.proveedor === 'nuevo' ? null : proveedorIdValido(datos.proveedor);
  if (proveedorId === 'invalido') {
    return { ok: false, errores: { proveedorId: 'Selecciona un proveedor válido.' } };
  }

  let proveedorNuevo: z.infer<typeof esquemaProveedor> | null = null;
  if (datos.proveedor === 'nuevo') {
    const validacion = esquemaProveedor.safeParse(datosProveedorNuevo(formData));
    if (!validacion.success) {
      const errores: ErroresProducto = {};
      for (const problema of validacion.error.issues) {
        const campo = problema.path[0];
        if (campo === 'nombre') errores.proveedorNombre ??= problema.message;
        if (campo === 'telefono') errores.proveedorTelefono ??= problema.message;
        if (campo === 'correo') errores.proveedorCorreo ??= problema.message;
        if (campo === 'direccion') errores.proveedorDireccion ??= problema.message;
      }
      return { ok: false, errores };
    }
    proveedorNuevo = validacion.data;
  }

  let fotoNuevaUrl: string | null = null;
  const archivo = archivoFoto(formData);
  if (archivo) {
    const guardada = await guardarFotoProducto(archivo);
    if (!guardada.ok) return { ok: false, errores: { foto: guardada.error } };
    fotoNuevaUrl = guardada.url;
  }
  const quitarFoto = textoFormulario(formData.get('quitarFoto')) === '1';

  let fotoAnterior: string | null = null;
  let fotoFinal: string | null = null;

  try {
    const actualizado = await db.transaction(async (tx) => {
      const [existente] = await tx
        .select({
          id: productos.id,
          fotoUrl: productos.fotoUrl,
          proveedorId: productos.proveedorId,
          stock: productos.stock,
        })
        .from(productos)
        .where(eq(productos.id, datos.id))
        .limit(1)
        .for('update');
      if (!existente) {
        return { ok: false as const, error: 'El producto ya no existe.' };
      }

      const [duplicado] = await tx
        .select({ id: productos.id })
        .from(productos)
        .where(and(eq(productos.codigo, datos.codigo), ne(productos.id, datos.id)))
        .limit(1);
      if (duplicado) {
        return {
          ok: false as const,
          errores: { codigo: 'Ya existe un producto con ese código.' },
        };
      }

      if (
        categoriaSolicitada.tipo === 'existente' &&
        !(await categoriaExiste(tx, categoriaSolicitada.id))
      ) {
        return {
          ok: false as const,
          errores: { categoriaId: 'Selecciona una categoría válida.' },
        };
      }

      let proveedorFinal = proveedorId;
      if (!proveedorNuevo && proveedorFinal !== null) {
        const [proveedor] = await tx
          .select({ id: proveedores.id, activo: proveedores.activo })
          .from(proveedores)
          .where(eq(proveedores.id, proveedorFinal))
          .limit(1);
        if (!proveedor || (!proveedor.activo && proveedor.id !== existente.proveedorId)) {
          return {
            ok: false as const,
            errores: { proveedorId: 'Selecciona un proveedor activo.' },
          };
        }
      }

      const resultadoStock = resolverStockEdicion({
        stockEnviado: datos.stock,
        stockOriginal: datos.stockOriginal,
        stockActual: existente.stock,
      });
      if (!resultadoStock.ok) {
        return { ok: false as const, error: resultadoStock.error };
      }

      const categoriaId =
        categoriaSolicitada.tipo === 'existente'
          ? categoriaSolicitada.id
          : await obtenerOCrearCategoria(tx, categoriaSolicitada.nombre);
      if (categoriaId === null) {
        return {
          ok: false as const,
          errores: { categoriaNueva: 'No se pudo crear la categoría. Intenta de nuevo.' },
        };
      }

      if (proveedorNuevo) {
        const [creado] = await tx
          .insert(proveedores)
          .values({
            nombre: proveedorNuevo.nombre,
            telefono: proveedorNuevo.telefono || null,
            correo: proveedorNuevo.correo || null,
            direccion: proveedorNuevo.direccion || null,
          })
          .returning({ id: proveedores.id });
        proveedorFinal = creado.id;
      }

      fotoAnterior = existente.fotoUrl;
      fotoFinal = fotoNuevaUrl ?? (quitarFoto ? null : existente.fotoUrl);

      await tx
        .update(productos)
        .set({
          codigo: datos.codigo,
          nombre: datos.nombre,
          fotoUrl: fotoFinal,
          categoriaId,
          proveedorId: proveedorFinal,
          costo: datos.costo,
          precioVenta: datos.precioVenta,
          ...(resultadoStock.actualizarStock ? { stock: datos.stock } : {}),
          stockMinimo: datos.stockMinimo,
        })
        .where(eq(productos.id, datos.id));

      return { ok: true as const };
    });

    if (!actualizado.ok) {
      if (fotoNuevaUrl) await eliminarFotoProducto(fotoNuevaUrl);
      return actualizado;
    }
  } catch (error) {
    if (fotoNuevaUrl) await eliminarFotoProducto(fotoNuevaUrl);
    if (esCodigoDuplicado(error)) {
      return { ok: false, errores: { codigo: 'Ya existe un producto con ese código.' } };
    }
    console.error('No se pudo actualizar el producto:', error);
    return { ok: false, error: 'No se pudo guardar el producto. Intenta de nuevo.' };
  }

  if (fotoAnterior && fotoAnterior !== fotoFinal) {
    await eliminarFotoProducto(fotoAnterior);
  }

  revalidarInventario();
  return { ok: true };
}

export async function cambiarActivoProducto(entrada: {
  id: number;
  activo: boolean;
}): Promise<ResultadoProducto> {
  const resultado = esquemaCambioActivo.safeParse(entrada);
  if (!resultado.success) {
    return { ok: false, error: 'El producto no es válido.' };
  }

  try {
    const [actualizado] = await db
      .update(productos)
      .set({ activo: resultado.data.activo })
      .where(eq(productos.id, resultado.data.id))
      .returning({ id: productos.id });
    if (!actualizado) {
      return { ok: false, error: 'El producto ya no existe.' };
    }
  } catch (error) {
    console.error('No se pudo cambiar el estado del producto:', error);
    return { ok: false, error: 'No se pudo actualizar el producto. Intenta de nuevo.' };
  }

  revalidarInventario();
  return { ok: true };
}
