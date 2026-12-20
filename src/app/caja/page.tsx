import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { HistorialCajas } from '@/components/caja/HistorialCajas';
import { TurnoActual } from '@/components/caja/TurnoActual';
import {
  obtenerHistorialCajas,
  obtenerResumenCaja,
  obtenerUltimasBasesCaja,
  type SesionCajaHistorial,
} from '@/lib/caja';
import { claveDiaBogota, esFechaValida, sumarDiasClave } from '@/lib/formato';

export const metadata: Metadata = {
  title: 'Caja',
};

type SearchParams = {
  [key: string]: string | string[] | undefined;
};

function primerValor(valor: string | string[] | undefined) {
  return typeof valor === 'string' ? valor : undefined;
}

export default async function CajaPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await connection();

  const params = await searchParams;
  const vista = primerValor(params.vista) === 'historial' ? 'historial' : 'turno';

  const hoy = claveDiaBogota(new Date());
  const haceSeisDias = sumarDiasClave(hoy, -6);
  const desdeParam = primerValor(params.desde);
  const hastaParam = primerValor(params.hasta);
  const desde = desdeParam && esFechaValida(desdeParam) ? desdeParam : haceSeisDias;
  const hasta = hastaParam && esFechaValida(hastaParam) ? hastaParam : hoy;
  const errorRango =
    vista === 'historial' && desde > hasta
      ? 'La fecha "Desde" no puede ser posterior a la fecha "Hasta".'
      : undefined;

  let contenido: ReactNode;

  if (vista === 'turno') {
    const [resumen, basesIniciales] = await Promise.all([
      obtenerResumenCaja(),
      obtenerUltimasBasesCaja(),
    ]);

    contenido = (
      <TurnoActual resumen={resumen} basesIniciales={basesIniciales} />
    );
  } else {
    let sesiones: SesionCajaHistorial[] | null = null;
    if (!errorRango) {
      sesiones = await obtenerHistorialCajas(desde, hasta);
    }

    contenido = (
      <HistorialCajas
        desde={desde}
        hasta={hasta}
        sesiones={sesiones}
        errorRango={errorRango}
      />
    );
  }

  return (
    <div>
      <header className="mb-5 flex flex-wrap items-start justify-between gap-4 sm:mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-tinta sm:text-[28px]">
            Caja
          </h1>
          <p className="mt-1 text-sm text-tinta-suave">Apertura y cierre de turno</p>
        </div>

        <nav
          aria-label="Vistas de caja"
          className="inline-flex rounded-xl border border-borde bg-barra p-1"
        >
          <Link
            href="/caja"
            aria-current={vista === 'turno' ? 'page' : undefined}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              vista === 'turno'
                ? 'bg-superficie text-tinta shadow-[var(--sombra-card)]'
                : 'text-tinta-suave hover:text-tinta'
            }`}
          >
            Turno actual
          </Link>
          <Link
            href="/caja?vista=historial"
            aria-current={vista === 'historial' ? 'page' : undefined}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              vista === 'historial'
                ? 'bg-superficie text-tinta shadow-[var(--sombra-card)]'
                : 'text-tinta-suave hover:text-tinta'
            }`}
          >
            Historial
          </Link>
        </nav>
      </header>

      {contenido}
    </div>
  );
}
