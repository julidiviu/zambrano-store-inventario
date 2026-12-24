import { buscarProductos, type CursorCatalogo } from '@/lib/productos';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const texto = searchParams.get('q') ?? '';
  const categoriaParam = searchParams.get('categoria');
  const categoriaId =
    categoriaParam && /^\d+$/.test(categoriaParam) ? Number(categoriaParam) : undefined;
  const cursorNombre = searchParams.get('cursorNombre');
  const cursorIdTexto = searchParams.get('cursorId');
  let cursor: CursorCatalogo | null = null;

  if (cursorNombre !== null || cursorIdTexto !== null) {
    const cursorId = Number(cursorIdTexto);
    if (!cursorNombre || !Number.isInteger(cursorId) || cursorId <= 0) {
      return Response.json(
        { error: 'El cursor de paginación no es válido.' },
        { status: 400 },
      );
    }
    cursor = { nombre: cursorNombre, id: cursorId };
  }

  try {
    const pagina = await buscarProductos({ texto, categoriaId, cursor });
    return Response.json(pagina);
  } catch (error) {
    console.error('Error al buscar productos:', error);
    return Response.json(
      { error: 'No se pudieron buscar los productos.' },
      { status: 500 },
    );
  }
}
