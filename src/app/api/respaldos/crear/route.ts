import { crearRespaldo } from '@/lib/respaldos-datos';

export async function POST() {
  try {
    const { nombre, bytes } = await crearRespaldo();
    return new Response(new Uint8Array(bytes), {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${nombre}"`,
        'X-Nombre-Archivo': nombre,
        'Content-Length': String(bytes.byteLength),
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Error al crear la copia de seguridad:', error);
    return Response.json(
      { error: 'No se pudo crear la copia de seguridad.' },
      { status: 500 },
    );
  }
}
