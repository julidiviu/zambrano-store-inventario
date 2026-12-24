import { esFechaValida } from '@/lib/formato';
import {
  esEstadoSeparado,
  normalizarBusquedaSeparados,
  type CursorHistorialSeparados,
  type EstadoSeparado,
  type FiltroHistorialSeparados,
} from '@/lib/historial-separados';
import {
  marcarSeparadosVencidos,
  obtenerSeparadosHistorial,
} from '@/lib/historial-separados-datos';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const q = normalizarBusquedaSeparados(params.get('q') ?? '');
  const desde = params.get('desde') ?? '';
  const hasta = params.get('hasta') ?? '';
  const estadoParam = params.get('estado');
  let estado: EstadoSeparado | null = null;

  if (estadoParam && estadoParam !== 'TODOS') {
    if (!esEstadoSeparado(estadoParam)) {
      return Response.json({ error: 'El estado de la consulta no es válido.' }, { status: 400 });
    }
    estado = estadoParam;
  }

  let filtro: FiltroHistorialSeparados;
  if (q) {
    filtro = { modo: 'cliente', q, estado };
  } else if (esFechaValida(desde) && esFechaValida(hasta) && desde <= hasta) {
    filtro = { modo: 'fechas', desde, hasta, estado };
  } else {
    return Response.json({ error: 'Los filtros de la consulta no son válidos.' }, { status: 400 });
  }

  const cursorFecha = params.get('cursorFecha');
  const cursorIdTexto = params.get('cursorId');
  let cursor: CursorHistorialSeparados | null = null;

  if (cursorFecha !== null || cursorIdTexto !== null) {
    const fecha = cursorFecha ? new Date(cursorFecha) : null;
    const cursorId = Number(cursorIdTexto);

    if (
      !fecha ||
      Number.isNaN(fecha.getTime()) ||
      !Number.isInteger(cursorId) ||
      cursorId <= 0
    ) {
      return Response.json(
        { error: 'El cursor de paginación no es válido.' },
        { status: 400 },
      );
    }

    cursor = { fecha: fecha.toISOString(), id: cursorId };
  }

  try {
    if (!cursor) {
      await marcarSeparadosVencidos();
    }
    const resultado = await obtenerSeparadosHistorial(filtro, cursor);
    return Response.json(resultado);
  } catch (error) {
    console.error('Error al consultar historial de separados:', error);
    return Response.json({ error: 'No se pudieron cargar los separados.' }, { status: 500 });
  }
}
