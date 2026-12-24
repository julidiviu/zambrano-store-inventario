import { leerUltimoRespaldo } from '@/lib/respaldos-datos';

export async function GET() {
  try {
    const respaldo = await leerUltimoRespaldo();
    if (!respaldo) {
      return Response.json(
        { error: 'No hay ninguna copia de seguridad guardada en el sistema.' },
        { status: 404 },
      );
    }

    return new Response(new Uint8Array(respaldo.bytes), {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${respaldo.nombre}"`,
        'Content-Length': String(respaldo.bytes.byteLength),
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Error al descargar la copia de seguridad:', error);
    return Response.json(
      { error: 'No se pudo descargar la copia de seguridad.' },
      { status: 500 },
    );
  }
}
