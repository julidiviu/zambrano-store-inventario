import { and, asc, eq, ilike, or, sql, type SQL } from 'drizzle-orm';
import { db } from '@/db';
import { proveedores } from '@/db/schema';
import { TAMANO_LOTE_HISTORIAL } from '@/lib/historial';
import type {
  CursorProveedores,
  FiltroEstadoProveedor,
  PaginaProveedores,
  ProveedorOpcion,
} from '@/lib/proveedores';

export async function listarProveedores(): Promise<ProveedorOpcion[]> {
  return db
    .select({
      id: proveedores.id,
      nombre: proveedores.nombre,
      activo: proveedores.activo,
    })
    .from(proveedores)
    .orderBy(asc(proveedores.nombre), asc(proveedores.id));
}

function condicionesBusqueda({
  texto,
  estado,
}: {
  texto: string;
  estado: FiltroEstadoProveedor;
}): SQL[] {
  const termino = texto.trim();
  const condiciones: SQL[] = [eq(proveedores.activo, estado !== 'INACTIVOS')];

  if (termino) {
    const patron = `%${termino.replace(/[\\%_]/g, '\\$&')}%`;
    const digitos = termino.replace(/\D/g, '');
    const coincidencia = or(
      ilike(proveedores.nombre, patron),
      ilike(proveedores.telefono, patron),
      ...(digitos
        ? [
            sql`regexp_replace(coalesce(${proveedores.telefono}, ''), '[^0-9]', '', 'g') LIKE ${`%${digitos}%`}`,
          ]
        : []),
    );
    if (coincidencia) condiciones.push(coincidencia);
  }

  return condiciones;
}

export async function contarProveedores({
  texto = '',
  estado = 'ACTIVOS',
}: {
  texto?: string;
  estado?: FiltroEstadoProveedor;
} = {}): Promise<number> {
  const [fila] = await db
    .select({ total: sql<string>`count(*)` })
    .from(proveedores)
    .where(and(...condicionesBusqueda({ texto, estado })));
  return Number(fila?.total ?? 0);
}

export async function listarProveedoresTabla({
  texto = '',
  estado = 'ACTIVOS',
  cursor = null,
}: {
  texto?: string;
  estado?: FiltroEstadoProveedor;
  cursor?: CursorProveedores | null;
} = {}): Promise<PaginaProveedores> {
  const condiciones = condicionesBusqueda({ texto, estado });

  if (cursor) {
    condiciones.push(
      sql`(${proveedores.nombre}, ${proveedores.id}) > (${cursor.nombre}, ${cursor.id})`,
    );
  }

  const filas = await db
    .select({
      id: proveedores.id,
      nombre: proveedores.nombre,
      telefono: proveedores.telefono,
      correo: proveedores.correo,
      direccion: proveedores.direccion,
      activo: proveedores.activo,
    })
    .from(proveedores)
    .where(and(...condiciones))
    .orderBy(asc(proveedores.nombre), asc(proveedores.id))
    .limit(TAMANO_LOTE_HISTORIAL + 1);

  const hayMas = filas.length > TAMANO_LOTE_HISTORIAL;
  const seleccionados = hayMas ? filas.slice(0, TAMANO_LOTE_HISTORIAL) : filas;
  const ultimo = seleccionados.at(-1);

  return {
    proveedores: seleccionados,
    siguienteCursor:
      hayMas && ultimo ? { nombre: ultimo.nombre, id: ultimo.id } : null,
  };
}
