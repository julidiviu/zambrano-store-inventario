import { connection } from 'next/server';
import { baseDatosDisponible } from '@/db/salud';

export async function GET() {
  await connection();
  const disponible = await baseDatosDisponible();
  return Response.json({ disponible }, { headers: { 'Cache-Control': 'no-store' } });
}
