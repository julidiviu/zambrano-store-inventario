import { and, asc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { proveedores } from '@/db/schema';
import type {
  FiltroEstadoProveedor,
  ProveedorFila,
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
    .orderBy(asc(proveedores.nombre));
}

export async function listarProveedoresTabla({
  texto = '',
  estado = 'ACTIVOS',
}: {
  texto?: string;
  estado?: FiltroEstadoProveedor;
} = {}): Promise<ProveedorFila[]> {
  const termino = texto.trim();
  const condiciones = [eq(proveedores.activo, estado !== 'INACTIVOS')];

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

  return db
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
    .orderBy(asc(proveedores.nombre));
}
