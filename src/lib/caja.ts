import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { sesionesCaja } from '@/db/schema';

export async function obtenerSesionCajaAbierta() {
  const [sesion] = await db
    .select()
    .from(sesionesCaja)
    .where(eq(sesionesCaja.estado, 'ABIERTA'))
    .limit(1);
  return sesion ?? null;
}
