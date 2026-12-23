import type { Metadata } from 'next';
import { connection } from 'next/server';
import { FiltrosSeparados } from '@/components/historial-separados/FiltrosSeparados';
import { ResumenSeparados } from '@/components/historial-separados/ResumenSeparados';
import { TablaSeparados } from '@/components/historial-separados/TablaSeparados';
import { obtenerSesionCajaAbierta } from '@/lib/caja';
import { claveDiaBogota, esFechaValida } from '@/lib/formato';
import {
  esPeriodoHistorial,
  rangoPeriodoHistorial,
  type PeriodoHistorial,
} from '@/lib/historial';
import {
  esEstadoSeparado,
  etiquetaEstadoFiltro,
  normalizarBusquedaSeparados,
  type FiltroHistorialSeparados,
} from '@/lib/historial-separados';
import {
  marcarSeparadosVencidos,
  obtenerResumenHistorialSeparados,
  obtenerSeparadosHistorial,
} from '@/lib/historial-separados-datos';

export const metadata: Metadata = {
  title: 'Historial de separados',
};

type SearchParams = {
  [key: string]: string | string[] | undefined;
};

function primerValor(valor: string | string[] | undefined) {
  return typeof valor === 'string' ? valor : undefined;
}

export default async function HistorialSeparadosPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await connection();

  const params = await searchParams;
  const hoy = claveDiaBogota(new Date());
  const q = normalizarBusquedaSeparados(primerValor(params.q) ?? '');
  const modoCliente = q.length > 0;
  const estadoParam = primerValor(params.estado);
  const estado = esEstadoSeparado(estadoParam) ? estadoParam : null;

  const periodoParam = primerValor(params.periodo);
  const desdeParam = primerValor(params.desde);
  const hastaParam = primerValor(params.hasta);

  let periodoActivo: PeriodoHistorial | undefined;
  let desde: string;
  let hasta: string;
  let errorRango: string | undefined;

  if (esPeriodoHistorial(periodoParam)) {
    periodoActivo = periodoParam;
    ({ desde, hasta } = rangoPeriodoHistorial(periodoParam, hoy));
  } else if (desdeParam === undefined && hastaParam === undefined) {
    periodoActivo = 'mes';
    ({ desde, hasta } = rangoPeriodoHistorial('mes', hoy));
  } else {
    const desdeValido = desdeParam && esFechaValida(desdeParam) ? desdeParam : undefined;
    const hastaValido = hastaParam && esFechaValida(hastaParam) ? hastaParam : undefined;

    if (!desdeValido || !hastaValido) {
      errorRango = 'Ingresa fechas válidas en "Desde" y "Hasta".';
      ({ desde, hasta } = rangoPeriodoHistorial('mes', hoy));
    } else if (desdeValido > hastaValido) {
      errorRango = 'La fecha "Desde" no puede ser posterior a la fecha "Hasta".';
      desde = desdeValido;
      hasta = hastaValido;
    } else {
      desde = desdeValido;
      hasta = hastaValido;
    }
  }

  if (modoCliente && errorRango) {
    errorRango = undefined;
    periodoActivo = 'mes';
    ({ desde, hasta } = rangoPeriodoHistorial('mes', hoy));
  }

  const filtro: FiltroHistorialSeparados | null = errorRango
    ? null
    : modoCliente
      ? { modo: 'cliente', q, estado }
      : { modo: 'fechas', desde, hasta, estado };

  let resumen = null;
  let pagina = null;
  let cajaAbierta = false;

  if (filtro) {
    await marcarSeparadosVencidos();
    const [resumenDatos, paginaDatos, sesion] = await Promise.all([
      obtenerResumenHistorialSeparados(filtro),
      obtenerSeparadosHistorial(filtro),
      obtenerSesionCajaAbierta(),
    ]);
    resumen = resumenDatos;
    pagina = paginaDatos;
    cajaAbierta = Boolean(sesion);
  }

  const claveFecha = periodoActivo
    ? `periodo:${periodoActivo}`
    : `fechas:${desde}:${hasta}`;
  const claveFiltro = modoCliente
    ? `cliente:${q}:${estado ?? 'TODOS'}:${claveFecha}`
    : `fechas:${desde}:${hasta}:${estado ?? 'TODOS'}`;

  const etiquetaEstado = estado ? etiquetaEstadoFiltro(estado).toLowerCase() : null;
  const mensajeVacio = modoCliente
    ? etiquetaEstado
      ? `No hay separados ${etiquetaEstado} para esa búsqueda de cliente.`
      : 'No hay separados registrados para clientes que coincidan con esa búsqueda.'
    : etiquetaEstado
      ? `No hay separados ${etiquetaEstado} en este rango de fechas.`
      : 'No hay separados registrados en este rango de fechas.';

  return (
    <div>
      <header className="mb-5 sm:mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-tinta sm:text-[28px]">
          Historial de separados
        </h1>
        <p className="mt-1 text-sm text-tinta-suave">Abonos, saldos y vencimientos</p>
      </header>

      <FiltrosSeparados
        key={`filtros:${claveFiltro}`}
        modo={modoCliente ? 'cliente' : 'fechas'}
        periodoActivo={periodoActivo}
        desde={desde}
        hasta={hasta}
        q={modoCliente ? q : ''}
        estado={estado}
      />

      {errorRango ? (
        <p
          role="alert"
          className="mt-5 rounded-xl border border-peligro/25 bg-peligro-suave px-4 py-3 text-sm text-peligro"
        >
          {errorRango}
        </p>
      ) : resumen && pagina && filtro ? (
        <>
          <div className="mt-5">
            <ResumenSeparados resumen={resumen} />
          </div>
          <div className="mt-4">
            <TablaSeparados
              key={`tabla:${claveFiltro}`}
              filtro={filtro}
              separadosIniciales={pagina.separados}
              cursorInicial={pagina.siguienteCursor}
              mensajeVacio={mensajeVacio}
              cajaAbierta={cajaAbierta}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}
