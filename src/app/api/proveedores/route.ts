import type { CursorProveedores, FiltroEstadoProveedor } from '@/lib/proveedores';
import { listarProveedoresTabla } from '@/lib/proveedores-datos';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const texto = (params.get('q') ?? '').trim().slice(0, 100);
  const estado: FiltroEstadoProveedor =
    params.get('estado') === 'INACTIVOS' ? 'INACTIVOS' : 'ACTIVOS';
  const cursorNombre = params.get('cursorNombre');
  const cursorIdTexto = params.get('cursorId');
  let cursor: CursorProveedores | null = null;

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
    const resultado = await listarProveedoresTabla({ texto, estado, cursor });
    return Response.json(resultado);
  } catch (error) {
    console.error('Error al consultar proveedores:', error);
    return Response.json({ error: 'No se pudieron cargar los proveedores.' }, { status: 500 });
  }
}
