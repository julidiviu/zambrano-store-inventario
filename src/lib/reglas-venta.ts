export type ItemVentaEntrada = {
  productoId: number;
  cantidad: number;
};

export type ProductoVentaDatos = {
  id: number;
  nombre: string;
  precioVenta: number;
  costo: number;
  stock: number;
  activo: boolean;
};

export type LineaVentaCalculada = {
  productoId: number;
  nombre: string;
  cantidad: number;
  precioUnitario: number;
  costoUnitario: number;
  subtotal: number;
};

export function construirLineasVenta(
  items: ItemVentaEntrada[],
  productos: ProductoVentaDatos[],
  maxEntero: number,
  mensajeTotalAlto: string,
):
  | { ok: true; lineas: LineaVentaCalculada[]; subtotal: number }
  | { ok: false; error: string } {
  const productosPorId = new Map(productos.map((fila) => [fila.id, fila]));
  let subtotal = 0;
  const lineas: LineaVentaCalculada[] = [];

  for (const item of items) {
    const producto = productosPorId.get(item.productoId);
    if (!producto || !producto.activo) {
      return {
        ok: false,
        error: 'Uno de los productos ya no está disponible. Actualiza el catálogo.',
      };
    }
    if (producto.stock < item.cantidad) {
      return {
        ok: false,
        error: `No hay stock suficiente de ${producto.nombre}. Disponible: ${producto.stock}.`,
      };
    }

    const subtotalLinea = producto.precioVenta * item.cantidad;
    subtotal += subtotalLinea;
    lineas.push({
      productoId: producto.id,
      nombre: producto.nombre,
      cantidad: item.cantidad,
      precioUnitario: producto.precioVenta,
      costoUnitario: producto.costo,
      subtotal: subtotalLinea,
    });
  }

  if (!Number.isSafeInteger(subtotal) || subtotal > maxEntero) {
    return { ok: false, error: mensajeTotalAlto };
  }

  return { ok: true, lineas, subtotal };
}

export function resolverStockEdicion({
  stockEnviado,
  stockOriginal,
  stockActual,
}: {
  stockEnviado: number;
  stockOriginal: number;
  stockActual: number;
}):
  | { ok: true; actualizarStock: boolean }
  | { ok: false; error: string } {
  if (stockEnviado === stockOriginal) {
    return { ok: true, actualizarStock: false };
  }
  if (stockActual !== stockOriginal) {
    return {
      ok: false,
      error:
        'El stock cambió mientras editabas el producto. Actualiza la página e intenta de nuevo.',
    };
  }
  return { ok: true, actualizarStock: true };
}
