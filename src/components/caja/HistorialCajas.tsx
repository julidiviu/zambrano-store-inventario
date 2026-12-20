import type { SesionCajaHistorial } from '@/lib/caja';
import {
  claveDiaBogota,
  formatearCOP,
  formatearDiaMesBogota,
  formatearHoraBogota,
} from '@/lib/formato';
import { EstadoVacio } from '@/components/ui/EstadoVacio';
import { TarjetaResumenMedio } from './TarjetaResumenMedio';

const COLUMNAS =
  'xl:grid xl:grid-cols-[32px_minmax(130px,1.3fr)_minmax(128px,1.1fr)_minmax(128px,1.1fr)_minmax(96px,0.9fr)_minmax(96px,0.9fr)] xl:items-center xl:gap-x-3';

const CLASES_FECHA =
  'h-10 w-full rounded-xl border border-borde bg-superficie px-3 text-sm text-tinta outline-none transition-colors focus:border-marca focus:ring-2 focus:ring-marca/15 sm:w-[160px]';

function formatearPeriodo(fechaApertura: Date, fechaCierre: Date) {
  const claveApertura = claveDiaBogota(fechaApertura);
  const claveCierre = claveDiaBogota(fechaCierre);
  const mismoDia = claveApertura === claveCierre;
  const mismoAnio = claveApertura.slice(0, 4) === claveCierre.slice(0, 4);

  const horaApertura = formatearHoraBogota(fechaApertura);
  const horaCierre = formatearHoraBogota(fechaCierre);

  if (mismoDia) {
    return {
      fecha: formatearDiaMesBogota(fechaApertura, true),
      apertura: horaApertura,
      cierre: horaCierre,
    };
  }

  const diaApertura = formatearDiaMesBogota(fechaApertura, !mismoAnio);
  const diaCierre = formatearDiaMesBogota(fechaCierre, true);
  const diaCierreCorto = formatearDiaMesBogota(fechaCierre);

  return {
    fecha: `${diaApertura} – ${diaCierre}`,
    apertura: `${diaApertura} · ${horaApertura}`,
    cierre: `${mismoAnio ? diaCierreCorto : diaCierre} · ${horaCierre}`,
  };
}

export function HistorialCajas({
  desde,
  hasta,
  sesiones,
  errorRango,
}: {
  desde: string;
  hasta: string;
  sesiones: SesionCajaHistorial[] | null;
  errorRango?: string;
}) {
  return (
    <div>
      <form
        method="get"
        action="/caja"
        className="mb-5 flex flex-wrap items-end gap-3"
      >
        <input type="hidden" name="vista" value="historial" />

        <div className="w-full sm:w-auto">
          <label
            htmlFor="historial-desde"
            className="mb-1.5 block text-xs font-medium text-tinta"
          >
            Desde
          </label>
          <input
            id="historial-desde"
            name="desde"
            type="date"
            required
            defaultValue={desde}
            className={CLASES_FECHA}
          />
        </div>

        <div className="w-full sm:w-auto">
          <label
            htmlFor="historial-hasta"
            className="mb-1.5 block text-xs font-medium text-tinta"
          >
            Hasta
          </label>
          <input
            id="historial-hasta"
            name="hasta"
            type="date"
            required
            defaultValue={hasta}
            className={CLASES_FECHA}
          />
        </div>

        <button
          type="submit"
          className="h-10 w-full rounded-xl border border-borde bg-superficie px-4 text-sm font-medium text-tinta transition-colors hover:bg-fondo sm:w-auto"
        >
          Buscar
        </button>
      </form>

      {errorRango ? (
        <p
          role="alert"
          className="mb-5 rounded-xl border border-peligro/25 bg-peligro-suave px-4 py-3 text-sm text-peligro"
        >
          {errorRango}
        </p>
      ) : null}

      {sesiones === null ? null : sesiones.length === 0 ? (
        <div className="rounded-2xl border border-borde bg-superficie p-4 shadow-[var(--sombra-card)]">
          <EstadoVacio>
            No hay cajas cerradas en este rango de fechas.
          </EstadoVacio>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-borde bg-superficie shadow-[var(--sombra-card)]">
          <div
            className={`hidden border-b border-borde/70 bg-fondo/60 px-4 py-2.5 text-xs font-medium text-tinta-suave ${COLUMNAS}`}
          >
            <span aria-hidden="true" />
            <span>Fecha</span>
            <span>Apertura</span>
            <span>Cierre</span>
            <span className="text-right">Ventas</span>
            <span className="text-right">Gastos</span>
          </div>

          <ul className="divide-y divide-borde/70">
            {sesiones.map((sesion) => {
              const periodo = formatearPeriodo(
                sesion.fechaApertura,
                sesion.fechaCierre,
              );

              return (
                <li key={sesion.id}>
                  <details className="group">
                    <summary
                      className={`flex cursor-pointer list-none flex-col gap-2.5 px-4 py-4 outline-none transition-colors hover:bg-fondo/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-marca group-open:bg-fondo/40 xl:gap-y-0 xl:py-3.5 [&::-webkit-details-marker]:hidden ${COLUMNAS}`}
                    >
                      <span className="flex items-center gap-3 xl:contents">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-borde bg-fondo text-tinta-suave transition-colors group-hover:border-marca/30 group-hover:text-marca group-open:border-marca/30 group-open:text-marca">
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="h-3.5 w-3.5 transition-transform duration-200 group-open:rotate-90"
                            aria-hidden="true"
                          >
                            <path d="m9 6 6 6-6 6" />
                          </svg>
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[11px] text-tinta-suave xl:hidden">
                            Fecha
                          </span>
                          <span className="block text-sm font-medium text-tinta">
                            {periodo.fecha}
                          </span>
                        </span>
                      </span>

                      <span className="flex items-baseline justify-between gap-3 xl:block">
                        <span className="text-xs text-tinta-suave xl:hidden">
                          Apertura
                        </span>
                        <span className="text-sm tabular-nums text-tinta">
                          {periodo.apertura}
                        </span>
                      </span>

                      <span className="flex items-baseline justify-between gap-3 xl:block">
                        <span className="text-xs text-tinta-suave xl:hidden">
                          Cierre
                        </span>
                        <span className="text-sm tabular-nums text-tinta">
                          {periodo.cierre}
                        </span>
                      </span>

                      <span className="flex items-baseline justify-between gap-3 xl:block xl:text-right">
                        <span className="text-xs text-tinta-suave xl:hidden">
                          Ventas
                        </span>
                        <span className="text-sm font-medium tabular-nums text-tinta">
                          {formatearCOP(sesion.totalVentas)}
                        </span>
                      </span>

                      <span className="flex items-baseline justify-between gap-3 xl:block xl:text-right">
                        <span className="text-xs text-tinta-suave xl:hidden">
                          Gastos
                        </span>
                        <span className="text-sm tabular-nums text-tinta">
                          {formatearCOP(sesion.totalGastos)}
                        </span>
                      </span>
                    </summary>

                    <div className="border-t border-borde/70 bg-fondo/40 px-4 py-4">
                      <div className="grid gap-4 lg:grid-cols-2">
                        <TarjetaResumenMedio
                          medio="efectivo"
                          resumen={sesion.efectivo}
                          etiquetaEsperado="Esperado al cierre"
                        />
                        <TarjetaResumenMedio
                          medio="digital"
                          resumen={sesion.digital}
                          etiquetaEsperado="Esperado al cierre"
                        />
                      </div>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
