import { buscarClientePorCedula } from '@/lib/clientes-datos';

export async function GET(request: Request) {
  const cedula = new URL(request.url).searchParams.get('cedula')?.trim() ?? '';

  if (!cedula) {
    return Response.json({ cliente: null });
  }

  try {
    const cliente = await buscarClientePorCedula(cedula);
    return Response.json({ cliente });
  } catch (error) {
    console.error('Error al buscar cliente:', error);
    return Response.json(
      { error: 'No se pudo buscar el cliente.' },
      { status: 500 },
    );
  }
}
