import { and, asc, eq, ilike, or, sql, type SQL } from 'drizzle-orm';
import { db } from '@/db';
import { categoriasProducto, productos } from '@/db/schema';
import { TAMANO_LOTE_HISTORIAL } from '@/lib/historial';
import type {
  CursorInventario,
  FiltroEstadoInventario,
  PaginaInventario,
  ProductoInventario,
  ResumenInventario,
} from '@/lib/inventario';

type FiltroInventario = {
  texto?: string;
  categoriaId?: number;
  estado?: FiltroEstadoInventario;
};

function condicionesInventario({
  texto = '',
  categoriaId,
  estado = '',
}: FiltroInventario): SQL[] {
  const termino = texto.trim();
  const condiciones: SQL[] = [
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

  return condiciones;
}

export async function obtenerResumenInventario(
  filtro: FiltroInventario,
): Promise<ResumenInventario> {
  const [fila] = await db
    .select({
      cantidad: sql<string>`count(*)`,
      valorCosto: sql<string>`coalesce(sum(${productos.costo} * ${productos.stock}), 0)`,
      valorVenta: sql<string>`coalesce(sum(${productos.precioVenta} * ${productos.stock}), 0)`,
    })
    .from(productos)
    .where(and(...condicionesInventario(filtro)));

  return {
    cantidad: Number(fila?.cantidad ?? 0),
    valorCosto: Number(fila?.valorCosto ?? 0),
    valorVenta: Number(fila?.valorVenta ?? 0),
  };
}

export async function listarInventario({
  texto = '',
  categoriaId,
  estado = '',
  cursor = null,
}: FiltroInventario & { cursor?: CursorInventario | null } = {}): Promise<PaginaInventario> {
  const condiciones = condicionesInventario({ texto, categoriaId, estado });

  if (cursor) {
    condiciones.push(
      sql`(${productos.nombre}, ${productos.id}) > (${cursor.nombre}, ${cursor.id})`,
    );
  }

  const filas = await db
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
    .orderBy(asc(productos.nombre), asc(productos.id))
    .limit(TAMANO_LOTE_HISTORIAL + 1);

  const hayMas = filas.length > TAMANO_LOTE_HISTORIAL;
  const seleccionados = hayMas ? filas.slice(0, TAMANO_LOTE_HISTORIAL) : filas;
  const ultimo = seleccionados.at(-1);
  const productosPagina: ProductoInventario[] = seleccionados;

  return {
    productos: productosPagina,
    siguienteCursor:
      hayMas && ultimo ? { nombre: ultimo.nombre, id: ultimo.id } : null,
  };
}
