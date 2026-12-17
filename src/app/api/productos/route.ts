import { buscarProductos } from '@/lib/productos';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const texto = searchParams.get('q') ?? '';
  const categoriaParam = searchParams.get('categoria');
  const categoriaId =
    categoriaParam && /^\d+$/.test(categoriaParam) ? Number(categoriaParam) : undefined;

  try {
    const productos = await buscarProductos({ texto, categoriaId });
    return Response.json({ productos });
  } catch (error) {
    console.error('Error al buscar productos:', error);
    return Response.json(
      { error: 'No se pudieron buscar los productos.' },
      { status: 500 },
    );
  }
}
