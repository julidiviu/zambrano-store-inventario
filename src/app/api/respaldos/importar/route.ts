import { revalidatePath } from 'next/cache';
import { importarRespaldo, MAX_BYTES_RESPALDO } from '@/lib/respaldos-datos';

export async function POST(request: Request) {
  try {
    const longitud = Number(request.headers.get('content-length') ?? '0');
    if (Number.isFinite(longitud) && longitud > MAX_BYTES_RESPALDO) {
      return Response.json(
        { error: 'El archivo supera el tamaño máximo permitido (300 MB).' },
        { status: 413 },
      );
    }

    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.byteLength === 0) {
      return Response.json(
        { error: 'Selecciona un archivo de copia de seguridad.' },
        { status: 400 },
      );
    }

    const resultado = await importarRespaldo(bytes);
    if (!resultado.ok) {
      return Response.json({ error: resultado.error }, { status: 400 });
    }

    revalidatePath('/', 'layout');
    return Response.json({ ok: true, resumen: resultado.resumen });
  } catch (error) {
    console.error('Error al importar la copia de seguridad:', error);
    return Response.json(
      { error: 'No se pudo importar la copia de seguridad.' },
      { status: 500 },
    );
  }
}
