'use server';

import { and, asc, eq, gte, inArray, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/db';
import {
  clientes,
  detalleVentas,
  METODOS_PAGO,
  productos,
  sesionesCaja,
  ventas,
} from '@/db/schema';

const MAX_ENTERO = 2_147_483_647;

export type ItemVentaEntrada = {
  productoId: number;
  cantidad: number;
};

export type DatosVenta = {
  items: ItemVentaEntrada[];
  cedula: string;
  nombre: string;
  telefono: string;
  descuento: number;
  metodoPago: (typeof METODOS_PAGO)[number];
};

export type ResultadoVenta =
  | { ok: true; numeroDocumento: string; total: number }
  | { ok: false; error: string };

const esquemaVenta = z.object({
  items: z
    .array(
      z.object({
        productoId: z.number().int().positive(),
        cantidad: z.number().int().positive().max(1_000_000),
      }),
    )
    .min(1, 'Agrega al menos un producto al carrito.')
    .max(200, 'La venta tiene demasiados productos distintos.')
    .refine(
      (items) => new Set(items.map((item) => item.productoId)).size === items.length,
      'La venta contiene productos repetidos.',
    ),
  cedula: z.string().trim().max(50, 'La cédula es demasiado larga.'),
  nombre: z.string().trim().max(150, 'El nombre es demasiado largo.'),
  telefono: z.string().trim().max(50, 'El teléfono es demasiado largo.'),
  descuento: z
    .number()
    .int()
    .min(0, 'El descuento no puede ser negativo.')
    .max(MAX_ENTERO),
  metodoPago: z.enum(METODOS_PAGO, {
    error: 'Selecciona un método de pago válido.',
  }),
});

class VentaRechazada extends Error {}

function revalidarRutasVenta() {
  revalidatePath('/nueva-venta');
  revalidatePath('/caja');
  revalidatePath('/');
}

// shortcut: sin clave de idempotencia; el botón bloquea el doble clic, pero un reenvío manual crea otra venta. Agregar idempotencia si se usa con más de un equipo o conexión inestable.
export async function registrarVenta(datos: DatosVenta): Promise<ResultadoVenta> {
  const resultado = esquemaVenta.safeParse(datos);
  if (!resultado.success) {
    return {
      ok: false,
      error:
        resultado.error.issues[0]?.message ?? 'Revisa los datos de la venta e intenta de nuevo.',
    };
  }

  const { items, cedula, nombre, telefono, descuento, metodoPago } = resultado.data;
  const sinCliente = !cedula && !nombre && !telefono;
  if (!sinCliente && (!cedula || !nombre || !telefono)) {
    return { ok: false, error: 'Completa cédula, nombre y teléfono del cliente.' };
  }

  try {
    const venta = await db.transaction(async (tx) => {
      const [sesion] = await tx
        .select({ id: sesionesCaja.id })
        .from(sesionesCaja)
        .where(eq(sesionesCaja.estado, 'ABIERTA'))
        .limit(1)
        .for('update');

      if (!sesion) {
        throw new VentaRechazada(
          'La caja está cerrada. Ábrela desde el módulo Caja para poder cobrar.',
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
          throw new VentaRechazada(
            'Uno de los productos ya no está disponible. Actualiza el catálogo.',
          );
        }
        if (producto.stock < item.cantidad) {
          throw new VentaRechazada(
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
        throw new VentaRechazada('El total de la venta es demasiado alto.');
      }
      if (descuento > subtotal) {
        throw new VentaRechazada('El descuento no puede superar el subtotal.');
      }
      const total = subtotal - descuento;

      let clienteId: number | null = null;
      if (cedula) {
        const [cliente] = await tx
          .insert(clientes)
          .values({ cedula, nombre, telefono })
          .onConflictDoUpdate({
            target: clientes.cedula,
            set: { nombre, telefono },
          })
          .returning({ id: clientes.id });
        clienteId = cliente.id;
      }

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
          throw new VentaRechazada(
            `No hay stock suficiente de ${linea.nombre}. Actualiza el carrito e intenta de nuevo.`,
          );
        }
      }

      const [ventaCreada] = await tx
        .insert(ventas)
        .values({
          sesionCajaId: sesion.id,
          clienteId,
          subtotal,
          descuento,
          total,
          metodoPago,
        })
        .returning({ id: ventas.id, numeroDocumento: ventas.numeroDocumento });

      await tx.insert(detalleVentas).values(
        lineas.map((linea) => ({
          ventaId: ventaCreada.id,
          productoId: linea.productoId,
          cantidad: linea.cantidad,
          precioUnitario: linea.precioUnitario,
          costoUnitario: linea.costoUnitario,
          subtotal: linea.subtotal,
        })),
      );

      return { numeroDocumento: ventaCreada.numeroDocumento, total };
    });

    revalidarRutasVenta();
    return { ok: true, ...venta };
  } catch (error) {
    if (error instanceof VentaRechazada) {
      return { ok: false, error: error.message };
    }
    console.error('No se pudo registrar la venta:', error);
    return { ok: false, error: 'No se pudo registrar la venta. Intenta de nuevo.' };
  }
}
