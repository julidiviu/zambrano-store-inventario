import {
  esFiltroEstadoInventario,
  type CursorInventario,
  type FiltroEstadoInventario,
} from '@/lib/inventario';
import { listarInventario } from '@/lib/inventario-datos';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const texto = (params.get('q') ?? '').trim().slice(0, 100);
  const categoriaParam = params.get('categoria');
  const categoriaId =
    categoriaParam && /^\d+$/.test(categoriaParam) ? Number(categoriaParam) : undefined;
  const estadoParam = params.get('estado');
  const estado: FiltroEstadoInventario = esFiltroEstadoInventario(estadoParam ?? undefined)
    ? (estadoParam as FiltroEstadoInventario)
    : '';
  const cursorNombre = params.get('cursorNombre');
  const cursorIdTexto = params.get('cursorId');
  let cursor: CursorInventario | null = null;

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
    const resultado = await listarInventario({ texto, categoriaId, estado, cursor });
    return Response.json(resultado);
  } catch (error) {
    console.error('Error al consultar inventario:', error);
    return Response.json({ error: 'No se pudieron cargar los productos.' }, { status: 500 });
  }
}
