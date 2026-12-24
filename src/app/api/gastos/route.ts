import { CATEGORIAS_GASTO } from '@/db/schema';
import { esFechaValida } from '@/lib/formato';
import {
  obtenerGastosPagina,
  type CursorGastos,
  type FiltroGastos,
} from '@/lib/gastos';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const desde = params.get('desde') ?? '';
  const hasta = params.get('hasta') ?? '';
  const categoriaParam = params.get('categoria');
  const categoria =
    categoriaParam && (CATEGORIAS_GASTO as readonly string[]).includes(categoriaParam)
      ? categoriaParam
      : undefined;

  if (!esFechaValida(desde) || !esFechaValida(hasta) || desde > hasta) {
    return Response.json({ error: 'Los filtros de la consulta no son válidos.' }, { status: 400 });
  }

  const cursorFecha = params.get('cursorFecha');
  const cursorIdTexto = params.get('cursorId');
  let cursor: CursorGastos | null = null;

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
    const filtro: FiltroGastos = { desde, hasta, categoria };
    const resultado = await obtenerGastosPagina(filtro, cursor);
    return Response.json(resultado);
  } catch (error) {
    console.error('Error al consultar gastos:', error);
    return Response.json({ error: 'No se pudieron cargar los gastos.' }, { status: 500 });
  }
}
