import Link from 'next/link';
import { PERIODOS_HISTORIAL, type PeriodoHistorial } from '@/lib/historial';
import {
  ESTADOS_FILTRO_SEPARADOS,
  etiquetaEstadoFiltro,
  type EstadoSeparado,
} from '@/lib/historial-separados';

const CLASES_FECHA =
  'h-10 w-full rounded-xl border border-borde bg-superficie px-3 text-sm text-tinta outline-none transition-colors focus:border-marca focus:ring-2 focus:ring-marca/15 disabled:cursor-not-allowed disabled:opacity-50 sm:w-[140px]';

const CLASES_BOTON =
  'h-10 shrink-0 rounded-xl border border-borde bg-superficie px-4 text-sm font-medium text-tinta transition-colors hover:bg-fondo disabled:cursor-not-allowed disabled:opacity-50';

type FechaParams = { periodo: string } | { desde: string; hasta: string };

type Cambios = {
  fecha?: FechaParams;
  q?: string | null;
  estado?: EstadoSeparado | null;
};

export function FiltrosSeparados({
  modo,
  periodoActivo,
  desde,
  hasta,
  q,
  estado,
}: {
  modo: 'fechas' | 'cliente';
  periodoActivo?: PeriodoHistorial;
  desde: string;
  hasta: string;
  q: string;
  estado: EstadoSeparado | null;
}) {
  const enCliente = modo === 'cliente';
  const fechaActual: FechaParams = periodoActivo
    ? { periodo: periodoActivo }
    : { desde, hasta };

  function urlCon(cambios: Cambios = {}) {
    const parametros = new URLSearchParams();
    const fecha = cambios.fecha ?? fechaActual;

    if ('periodo' in fecha) {
      parametros.set('periodo', fecha.periodo);
    } else {
      parametros.set('desde', fecha.desde);
      parametros.set('hasta', fecha.hasta);
    }

    const qFinal = cambios.q === undefined ? q : cambios.q;
    if (qFinal) parametros.set('q', qFinal);

    const estadoFinal = cambios.estado === undefined ? estado : cambios.estado;
    if (estadoFinal) parametros.set('estado', estadoFinal);

    return `/historial-separados?${parametros.toString()}`;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
        <div role="group" aria-label="Filtro rápido de fechas" className="flex flex-wrap items-center gap-1.5">
          {PERIODOS_HISTORIAL.map((periodo) => {
            if (enCliente) {
              return (
                <span
                  key={periodo.valor}
                  aria-disabled="true"
                  className="rounded-xl border border-borde px-3 py-2 text-sm font-medium text-tinta-suave opacity-50"
                >
                  {periodo.etiqueta}
                </span>
              );
            }

            const activo = periodoActivo === periodo.valor;
            return (
              <Link
                key={periodo.valor}
                href={urlCon({ fecha: { periodo: periodo.valor } })}
                aria-current={activo ? 'true' : undefined}
                className={`rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                  activo
                    ? 'border-borde bg-superficie text-tinta shadow-[var(--sombra-card)]'
                    : 'border-transparent text-tinta-suave hover:text-tinta'
                }`}
              >
                {periodo.etiqueta}
              </Link>
            );
          })}
        </div>

        <form
          method="get"
          action="/historial-separados"
          className={`flex flex-wrap items-end gap-2.5 ${enCliente ? 'opacity-50' : ''}`}
        >
          {estado ? <input type="hidden" name="estado" value={estado} /> : null}
          <input
            name="desde"
            type="date"
            required
            disabled={enCliente}
            defaultValue={desde}
            aria-label="Desde"
            className={CLASES_FECHA}
          />
          <input
            name="hasta"
            type="date"
            required
            disabled={enCliente}
            defaultValue={hasta}
            aria-label="Hasta"
            className={CLASES_FECHA}
          />
          <button type="submit" disabled={enCliente} className={`${CLASES_BOTON} w-full sm:w-auto`}>
            Consultar
          </button>
        </form>
      </div>

      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <form
          method="get"
          action="/historial-separados"
          className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5"
        >
          {periodoActivo ? (
            <input type="hidden" name="periodo" value={periodoActivo} />
          ) : (
            <>
              <input type="hidden" name="desde" value={desde} />
              <input type="hidden" name="hasta" value={hasta} />
            </>
          )}
          {estado ? <input type="hidden" name="estado" value={estado} /> : null}

          <div className="relative min-w-[200px] flex-1">
            <label htmlFor="historial-separados-q" className="sr-only">
              Buscar por cliente, cédula o teléfono
            </label>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.7}
              strokeLinecap="round"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-tinta-suave"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4.5 4.5" />
            </svg>
            <input
              id="historial-separados-q"
              name="q"
              type="search"
              defaultValue={enCliente ? q : ''}
              maxLength={100}
              placeholder="Buscar por cliente, cédula o teléfono"
              aria-label="Buscar por cliente, cédula o teléfono"
              className={`h-10 w-full rounded-xl border bg-superficie pl-9 pr-3 text-sm text-tinta outline-none transition-colors placeholder:text-tinta-suave/70 focus:border-marca focus:ring-2 focus:ring-marca/15 ${
                enCliente ? 'border-marca/50 ring-2 ring-marca/15' : 'border-borde'
              }`}
            />
          </div>
          <button type="submit" className={CLASES_BOTON}>
            Buscar
          </button>
          {enCliente ? (
            <Link
              href={urlCon({ q: null })}
              className="inline-flex h-10 items-center rounded-xl px-2 text-sm font-medium text-marca underline decoration-marca/30 underline-offset-4 transition-colors hover:decoration-marca"
            >
              Quitar búsqueda
            </Link>
          ) : null}
        </form>

        <div
          role="group"
          aria-label="Filtrar por estado"
          className="flex flex-wrap items-center gap-1.5"
        >
          {ESTADOS_FILTRO_SEPARADOS.map((opcion) => {
            const activo = (estado ?? 'TODOS') === opcion.valor;
            return (
              <Link
                key={opcion.valor}
                href={urlCon({
                  estado: opcion.valor === 'TODOS' ? null : opcion.valor,
                })}
                aria-current={activo ? 'true' : undefined}
                className={`rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                  activo
                    ? 'border-borde bg-superficie text-tinta shadow-[var(--sombra-card)]'
                    : 'border-transparent text-tinta-suave hover:text-tinta'
                }`}
              >
                {opcion.etiqueta}
              </Link>
            );
          })}
        </div>
      </div>

      {enCliente ? (
        <p className="rounded-xl border border-marca/20 bg-marca-suave px-3 py-2 text-xs font-medium text-marca">
          Mostrando separados de “{q}” sin filtro de fechas
          {estado ? ` · Estado: ${etiquetaEstadoFiltro(estado)}` : ''}
        </p>
      ) : null}
    </div>
  );
}
