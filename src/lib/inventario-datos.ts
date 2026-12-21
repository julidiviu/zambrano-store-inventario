import { and, asc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { categoriasProducto, productos } from '@/db/schema';
import type { FiltroEstadoInventario, ProductoInventario } from '@/lib/inventario';

export async function listarInventario({
  texto = '',
  categoriaId,
  estado = '',
}: {
  texto?: string;
  categoriaId?: number;
  estado?: FiltroEstadoInventario;
} = {}): Promise<ProductoInventario[]> {
  const termino = texto.trim();
  const condiciones = [
    estado === 'INACTIVOS' ? eq(productos.activo, false) : eq(productos.activo, true),
  ];

  if (estado === 'AGOTADO') {
    condiciones.push(eq(productos.stock, 0));
  } else if (estado === 'BAJO_MINIMO') {
    condiciones.push(
      sql`${productos.stock} > 0 AND ${productos.stock} <= ${productos.stockMinimo}`,
    );
  } else if (estado === 'ACTIVO') {
    condiciones.push(sql`${productos.stock} > ${productos.stockMinimo}`);
  }

  if (categoriaId !== undefined) {
    condiciones.push(eq(productos.categoriaId, categoriaId));
  }

  if (termino) {
    const patron = `%${termino.replace(/[\\%_]/g, '\\$&')}%`;
    const coincidencia = or(
      ilike(productos.nombre, patron),
      ilike(productos.codigo, patron),
    );
    if (coincidencia) condiciones.push(coincidencia);
  }

  return db
    .select({
      id: productos.id,
      codigo: productos.codigo,
      nombre: productos.nombre,
      fotoUrl: productos.fotoUrl,
      categoriaId: productos.categoriaId,
      categoria: categoriasProducto.nombre,
      proveedorId: productos.proveedorId,
      costo: productos.costo,
      precioVenta: productos.precioVenta,
      stock: productos.stock,
      stockMinimo: productos.stockMinimo,
      activo: productos.activo,
    })
    .from(productos)
    .innerJoin(categoriasProducto, eq(categoriasProducto.id, productos.categoriaId))
    .where(and(...condiciones))
    .orderBy(asc(productos.nombre));
}
