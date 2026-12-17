import { and, asc, eq, ilike, or } from 'drizzle-orm';
import { db } from '@/db';
import { categoriasProducto, productos } from '@/db/schema';

export type CategoriaProducto = {
  id: number;
  nombre: string;
};

export type ProductoCatalogo = {
  id: number;
  codigo: string;
  nombre: string;
  categoriaId: number;
  categoria: string;
  precioVenta: number;
  stock: number;
  stockMinimo: number;
  fotoUrl: string | null;
};

export async function listarCategorias(): Promise<CategoriaProducto[]> {
  return db
    .select({
      id: categoriasProducto.id,
      nombre: categoriasProducto.nombre,
    })
    .from(categoriasProducto)
    .orderBy(asc(categoriasProducto.id));
}

export async function buscarProductos({
  texto = '',
  categoriaId,
  limite = 60,
}: {
  texto?: string;
  categoriaId?: number;
  limite?: number;
} = {}): Promise<ProductoCatalogo[]> {
  const termino = texto.trim();
  const condiciones = [eq(productos.activo, true)];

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
      categoriaId: productos.categoriaId,
      categoria: categoriasProducto.nombre,
      precioVenta: productos.precioVenta,
      stock: productos.stock,
      stockMinimo: productos.stockMinimo,
      fotoUrl: productos.fotoUrl,
    })
    .from(productos)
    .innerJoin(categoriasProducto, eq(categoriasProducto.id, productos.categoriaId))
    .where(and(...condiciones))
    .orderBy(asc(productos.nombre))
    .limit(limite);
}
