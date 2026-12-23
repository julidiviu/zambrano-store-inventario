import { and, asc, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from '@/db';
import { clientes } from '@/db/schema';
import type { ClienteBasico, ClienteFila, OrdenClientes } from '@/lib/clientes';

export async function buscarClientePorCedula(cedula: string): Promise<ClienteBasico | null> {
  const [cliente] = await db
    .select({
      nombre: clientes.nombre,
      telefono: clientes.telefono,
      correo: clientes.correo,
      direccion: clientes.direccion,
    })
    .from(clientes)
    .where(eq(clientes.cedula, cedula))
    .limit(1);

  return cliente ?? null;
}

export async function listarClientesTabla({
  texto = '',
  orden = 'ALFABETICO',
}: {
  texto?: string;
  orden?: OrdenClientes;
} = {}): Promise<ClienteFila[]> {
  const termino = texto.trim();
  const condiciones = [];

  if (termino) {
    const patron = `%${termino.replace(/[\\%_]/g, '\\$&')}%`;
    const digitos = termino.replace(/\D/g, '');
    const coincidencia = or(
      ilike(clientes.nombre, patron),
      ilike(clientes.cedula, patron),
      ilike(clientes.telefono, patron),
      ...(digitos
        ? [
            sql`regexp_replace(coalesce(${clientes.cedula}, ''), '[^0-9]', '', 'g') LIKE ${`%${digitos}%`}`,
            sql`regexp_replace(coalesce(${clientes.telefono}, ''), '[^0-9]', '', 'g') LIKE ${`%${digitos}%`}`,
          ]
        : []),
    );
    if (coincidencia) condiciones.push(coincidencia);
  }

  return db
    .select({
      id: clientes.id,
      cedula: clientes.cedula,
      nombre: clientes.nombre,
      telefono: clientes.telefono,
      correo: clientes.correo,
      direccion: clientes.direccion,
    })
    .from(clientes)
    .where(and(...condiciones))
    .orderBy(
      ...(orden === 'RECIENTES'
        ? [desc(clientes.creadoEn), desc(clientes.id)]
        : [asc(clientes.nombre), asc(clientes.id)]),
    );
}
