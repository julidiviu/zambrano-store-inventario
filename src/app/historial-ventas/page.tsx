import type { Metadata } from 'next';
import { connection } from 'next/server';
import { ResumenHistorial } from '@/components/historial-ventas/ResumenHistorial';
import { TablaHistorial } from '@/components/historial-ventas/TablaHistorial';
import { FiltrosHistorial } from '@/components/historial-ventas/FiltrosHistorial';
import { claveDiaBogota, esFechaValida } from '@/lib/formato';
import {
  esPeriodoHistorial,
  rangoPeriodoHistorial,
  type PeriodoHistorial,
} from '@/lib/historial';
import {
  normalizarCedula,
  type FiltroHistorialVentas,
} from '@/lib/historial-ventas';
import {
  obtenerResumenHistorialVentas,
  obtenerVentasHistorial,
} from '@/lib/historial-ventas-datos';

export const metadata: Metadata = {
  title: 'Historial de ventas',
};

type SearchParams = {
  [key: string]: string | string[] | undefined;
};

function primerValor(valor: string | string[] | undefined) {
  return typeof valor === 'string' ? valor : undefined;
}

export default async function HistorialVentasPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await connection();

  const params = await searchParams;
  const hoy = claveDiaBogota(new Date());
  const periodoParam = primerValor(params.periodo);
  const desdeParam = primerValor(params.desde);
  const hastaParam = primerValor(params.hasta);
  const cedula = normalizarCedula(primerValor(params.cedula) ?? '');
  const modoCedula = cedula.length > 0;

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

  if (modoCedula && errorRango) {
    errorRango = undefined;
    periodoActivo = 'mes';
    ({ desde, hasta } = rangoPeriodoHistorial('mes', hoy));
  }

  const paramsFecha = periodoActivo
    ? `periodo=${periodoActivo}`
    : `desde=${desde}&hasta=${hasta}`;

  const filtro: FiltroHistorialVentas | null = errorRango
    ? null
    : modoCedula
      ? { modo: 'cedula', cedula }
      : { modo: 'fechas', desde, hasta };

  const [resumen, pagina] = filtro
    ? await Promise.all([obtenerResumenHistorialVentas(filtro), obtenerVentasHistorial(filtro)])
    : [null, null];

  const claveFiltro = modoCedula ? `cedula:${cedula}` : `fechas:${desde}:${hasta}`;
  const mensajeVacio = modoCedula
    ? 'No hay ventas registradas para clientes con esa cédula.'
    : 'No hay ventas registradas en este rango de fechas.';

  return (
    <div>
      <header className="mb-5 sm:mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-tinta sm:text-[28px]">
          Historial de ventas
        </h1>
        <p className="mt-1 text-sm text-tinta-suave">
          Ventas registradas desde Nueva venta
        </p>
      </header>

      <FiltrosHistorial
        key={`filtros:${claveFiltro}`}
        modo={modoCedula ? 'cedula' : 'fechas'}
        periodoActivo={periodoActivo}
        desde={desde}
        hasta={hasta}
        cedula={modoCedula ? cedula : ''}
        paramsFecha={paramsFecha}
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
            <ResumenHistorial resumen={resumen} />
          </div>
          <div className="mt-4">
            <TablaHistorial
              key={`tabla:${claveFiltro}`}
              filtro={filtro}
              ventasIniciales={pagina.ventas}
              cursorInicial={pagina.siguienteCursor}
              mensajeVacio={mensajeVacio}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}
