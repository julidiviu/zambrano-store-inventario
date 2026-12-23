import { esFechaValida } from '@/lib/formato';
import {
  normalizarCedula,
  type CursorHistorialVentas,
  type FiltroHistorialVentas,
} from '@/lib/historial-ventas';
import { obtenerVentasHistorial } from '@/lib/historial-ventas-datos';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const cedula = normalizarCedula(params.get('cedula') ?? '');
  const desde = params.get('desde') ?? '';
  const hasta = params.get('hasta') ?? '';

  let filtro: FiltroHistorialVentas;
  if (cedula) {
    filtro = { modo: 'cedula', cedula };
  } else if (esFechaValida(desde) && esFechaValida(hasta) && desde <= hasta) {
    filtro = { modo: 'fechas', desde, hasta };
  } else {
    return Response.json({ error: 'Los filtros de la consulta no son válidos.' }, { status: 400 });
  }

  const cursorFecha = params.get('cursorFecha');
  const cursorIdTexto = params.get('cursorId');
  let cursor: CursorHistorialVentas | null = null;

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
    const resultado = await obtenerVentasHistorial(filtro, cursor);
    return Response.json(resultado);
  } catch (error) {
    console.error('Error al consultar historial de ventas:', error);
    return Response.json({ error: 'No se pudieron cargar las ventas.' }, { status: 500 });
  }
}
