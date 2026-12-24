import type { CursorClientes, OrdenClientes } from '@/lib/clientes';
import { listarClientesTabla } from '@/lib/clientes-datos';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const texto = (params.get('q') ?? '').trim().slice(0, 100);
  const orden: OrdenClientes = params.get('orden') === 'RECIENTES' ? 'RECIENTES' : 'ALFABETICO';
  const cursorIdTexto = params.get('cursorId');
  let cursor: CursorClientes | null = null;

  if (cursorIdTexto !== null || params.get('cursorFecha') !== null || params.get('cursorNombre') !== null) {
    const cursorId = Number(cursorIdTexto);
    if (!Number.isInteger(cursorId) || cursorId <= 0) {
      return Response.json(
        { error: 'El cursor de paginación no es válido.' },
        { status: 400 },
      );
    }

    if (orden === 'RECIENTES') {
      const cursorFecha = params.get('cursorFecha');
      const fecha = cursorFecha ? new Date(cursorFecha) : null;
      if (!fecha || Number.isNaN(fecha.getTime())) {
        return Response.json(
          { error: 'El cursor de paginación no es válido.' },
          { status: 400 },
        );
      }
      cursor = { orden: 'RECIENTES', fecha: fecha.toISOString(), id: cursorId };
    } else {
      const cursorNombre = params.get('cursorNombre');
      cursor = {
        orden: 'ALFABETICO',
        nombre: cursorNombre === null || cursorNombre === '' ? null : cursorNombre,
        id: cursorId,
      };
    }
  }

  try {
    const resultado = await listarClientesTabla({ texto, orden, cursor });
    return Response.json(resultado);
  } catch (error) {
    console.error('Error al consultar clientes:', error);
    return Response.json({ error: 'No se pudieron cargar los clientes.' }, { status: 500 });
  }
}
