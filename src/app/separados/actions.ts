'use server';

import { and, asc, eq, gte, inArray, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/db';
import {
  abonosSeparado,
  clientes,
  detalleSeparados,
  METODOS_PAGO,
  productos,
  separados,
  sesionesCaja,
} from '@/db/schema';
import { calcularVencimientoSeparado } from '@/lib/separados';

const MAX_ENTERO = 2_147_483_647;

export type ItemSeparadoEntrada = {
  productoId: number;
  cantidad: number;
};

export type DatosSeparado = {
  items: ItemSeparadoEntrada[];
  cedula: string;
  nombre: string;
  telefono: string;
  correo: string;
  direccion: string;
  descuento: number;
  metodoPago: (typeof METODOS_PAGO)[number];
  abono: number;
};

export type ResultadoSeparado =
  | {
      ok: true;
      numeroDocumento: string;
      abono: number;
      saldoPendiente: number;
      fechaVencimiento: string;
    }
  | { ok: false; error: string };

const esquemaSeparado = z.object({
  items: z
    .array(
      z.object({
        productoId: z.number().int().positive(),
        cantidad: z.number().int().positive().max(1_000_000),
      }),
    )
    .min(1, 'Agrega al menos un producto al carrito.')
    .max(200, 'El separado tiene demasiados productos distintos.')
    .refine(
      (items) => new Set(items.map((item) => item.productoId)).size === items.length,
      'El separado contiene productos repetidos.',
    ),
  cedula: z.string().trim().max(50, 'La cédula es demasiado larga.'),
  nombre: z.string().trim().max(150, 'El nombre es demasiado largo.'),
  telefono: z.string().trim().max(50, 'El teléfono es demasiado largo.'),
  correo: z.string().trim().max(150, 'El correo es demasiado largo.'),
  direccion: z.string().trim().max(300, 'La dirección es demasiado larga.'),
  descuento: z.number().int().min(0, 'El descuento no puede ser negativo.').max(MAX_ENTERO),
  metodoPago: z.enum(METODOS_PAGO, {
    error: 'Selecciona un método de pago válido.',
  }),
  abono: z
    .number()
    .int()
    .min(1, 'El abono inicial debe ser mayor a 0.')
    .max(MAX_ENTERO, 'El abono inicial es demasiado alto.'),
});

class SeparadoRechazado extends Error {}

function revalidarRutasSeparado() {
  revalidatePath('/separados');
  revalidatePath('/caja');
  revalidatePath('/');
}

// shortcut: sin clave de idempotencia; el botón bloquea el doble clic, pero un reenvío manual crea otro separado. Agregar idempotencia si se usa con más de un equipo o conexión inestable.
export async function registrarSeparado(datos: DatosSeparado): Promise<ResultadoSeparado> {
  const resultado = esquemaSeparado.safeParse(datos);
  if (!resultado.success) {
    return {
      ok: false,
      error:
        resultado.error.issues[0]?.message ??
        'Revisa los datos del separado e intenta de nuevo.',
    };
  }

  const { items, cedula, nombre, telefono, correo, direccion, descuento, metodoPago, abono } =
    resultado.data;

  if (!cedula || !nombre || !telefono || !direccion) {
    return {
      ok: false,
      error: 'Completa cédula, nombre, teléfono y dirección del cliente.',
    };
  }

  try {
    const separado = await db.transaction(async (tx) => {
      const [sesion] = await tx
        .select({ id: sesionesCaja.id })
        .from(sesionesCaja)
        .where(eq(sesionesCaja.estado, 'ABIERTA'))
        .limit(1)
        .for('update');

      if (!sesion) {
        throw new SeparadoRechazado(
          'La caja está cerrada. Ábrela desde el módulo Caja para poder registrar separados.',
        );
      }

      const filas = await tx
        .select({
          id: productos.id,
          nombre: productos.nombre,
          precioVenta: productos.precioVenta,
          costo: productos.costo,
          stock: productos.stock,
          activo: productos.activo,
        })
        .from(productos)
        .where(inArray(productos.id, items.map((item) => item.productoId)))
        .orderBy(asc(productos.id))
        .for('update');

      const productosPorId = new Map(filas.map((fila) => [fila.id, fila]));
      let subtotal = 0;

      const lineas = items.map((item) => {
        const producto = productosPorId.get(item.productoId);
        if (!producto || !producto.activo) {
          throw new SeparadoRechazado(
            'Uno de los productos ya no está disponible. Actualiza el catálogo.',
          );
        }
        if (producto.stock < item.cantidad) {
          throw new SeparadoRechazado(
            `No hay stock suficiente de ${producto.nombre}. Disponible: ${producto.stock}.`,
          );
        }

        const subtotalLinea = producto.precioVenta * item.cantidad;
        subtotal += subtotalLinea;

        return {
          productoId: producto.id,
          nombre: producto.nombre,
          cantidad: item.cantidad,
          precioUnitario: producto.precioVenta,
          costoUnitario: producto.costo,
          subtotal: subtotalLinea,
        };
      });

      if (!Number.isSafeInteger(subtotal) || subtotal > MAX_ENTERO) {
        throw new SeparadoRechazado('El total del separado es demasiado alto.');
      }
      if (descuento > subtotal) {
        throw new SeparadoRechazado('El descuento no puede superar el subtotal.');
      }
      const total = subtotal - descuento;
      if (abono >= total) {
        throw new SeparadoRechazado(
          'El abono inicial debe ser menor que el total. Si el cliente paga todo, usa Nueva venta.',
        );
      }
      const saldoPendiente = total - abono;

      const filasAhora = await tx.execute<{ ahora: Date | string }>(
        sql`select now() as ahora`,
      );
      const fechaCreacion = new Date(filasAhora[0].ahora);
      const fechaVencimiento = calcularVencimientoSeparado(fechaCreacion);

      const correoLimpio = correo || null;
      const [cliente] = await tx
        .insert(clientes)
        .values({ cedula, nombre, telefono, correo: correoLimpio, direccion })
        .onConflictDoUpdate({
          target: clientes.cedula,
          set: { nombre, telefono, correo: correoLimpio, direccion },
        })
        .returning({ id: clientes.id });

      for (const linea of lineas) {
        const actualizados = await tx
          .update(productos)
          .set({ stock: sql`${productos.stock} - ${linea.cantidad}` })
          .where(
            and(
              eq(productos.id, linea.productoId),
              gte(productos.stock, linea.cantidad),
            ),
          )
          .returning({ id: productos.id });

        if (actualizados.length === 0) {
          throw new SeparadoRechazado(
            `No hay stock suficiente de ${linea.nombre}. Actualiza el carrito e intenta de nuevo.`,
          );
        }
      }

      const [separadoCreado] = await tx
        .insert(separados)
        .values({
          clienteId: cliente.id,
          subtotal,
          descuento,
          total,
          saldoPendiente,
          estado: 'PENDIENTE',
          fechaCreacion,
          fechaVencimiento,
        })
        .returning({ id: separados.id, numeroDocumento: separados.numeroDocumento });

      await tx.insert(detalleSeparados).values(
        lineas.map((linea) => ({
          separadoId: separadoCreado.id,
          productoId: linea.productoId,
          cantidad: linea.cantidad,
          precioUnitario: linea.precioUnitario,
          costoUnitario: linea.costoUnitario,
          subtotal: linea.subtotal,
        })),
      );

      await tx.insert(abonosSeparado).values({
        separadoId: separadoCreado.id,
        sesionCajaId: sesion.id,
        numeroAbono: 1,
        monto: abono,
        metodoPago,
        saldoRestante: saldoPendiente,
        fecha: fechaCreacion,
      });

      return {
        numeroDocumento: separadoCreado.numeroDocumento,
        abono,
        saldoPendiente,
        fechaVencimiento: fechaVencimiento.toISOString(),
      };
    });

    revalidarRutasSeparado();
    return { ok: true, ...separado };
  } catch (error) {
    if (error instanceof SeparadoRechazado) {
      return { ok: false, error: error.message };
    }
    console.error('No se pudo registrar el separado:', error);
    return { ok: false, error: 'No se pudo registrar el separado. Intenta de nuevo.' };
  }
}
