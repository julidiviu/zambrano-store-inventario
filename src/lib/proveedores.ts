import { asc } from 'drizzle-orm';
import { db } from '@/db';
import { proveedores } from '@/db/schema';

export type ProveedorOpcion = {
  id: number;
  nombre: string;
  activo: boolean;
};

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
