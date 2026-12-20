import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { clientes } from '@/db/schema';

export type ClienteBasico = {
  nombre: string | null;
  telefono: string | null;
  correo: string | null;
  direccion: string | null;
};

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
