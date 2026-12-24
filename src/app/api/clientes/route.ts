import { buscarClientePorCedula } from '@/lib/clientes-datos';
import { normalizarCedula } from '@/lib/formato';

export async function GET(request: Request) {
  const cedula = normalizarCedula(new URL(request.url).searchParams.get('cedula') ?? '');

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
