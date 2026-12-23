'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  PERIODOS_HISTORIAL,
  type PeriodoHistorial,
} from '@/lib/historial';
import { normalizarCedula } from '@/lib/historial-ventas';

const CLASES_FECHA =
  'h-10 w-full rounded-xl border border-borde bg-superficie px-3 text-sm text-tinta outline-none transition-colors focus:border-marca focus:ring-2 focus:ring-marca/15 disabled:cursor-not-allowed sm:w-[140px]';

const CLASES_BOTON =
  'h-10 shrink-0 rounded-xl border border-borde bg-superficie px-4 text-sm font-medium text-tinta transition-colors hover:bg-fondo disabled:cursor-not-allowed disabled:opacity-50';

export function FiltrosHistorial({
  modo,
  periodoActivo,
  desde,
  hasta,
  cedula,
  paramsFecha,
}: {
  modo: 'fechas' | 'cedula';
  periodoActivo?: PeriodoHistorial;
  desde: string;
  hasta: string;
  cedula: string;
  paramsFecha: string;
}) {
  const router = useRouter();
  const [textoCedula, setTextoCedula] = useState(cedula);
  const [errorCedula, setErrorCedula] = useState<string | null>(null);
  const enCedula = modo === 'cedula';

  function buscarPorCedula(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const digitos = normalizarCedula(textoCedula);
    if (!digitos) {
      setErrorCedula('Ingresa al menos un dígito de la cédula.');
      return;
    }

    setErrorCedula(null);
    const parametros = new URLSearchParams({ cedula: digitos });
    for (const [clave, valor] of new URLSearchParams(paramsFecha)) {
      parametros.set(clave, valor);
    }
    router.push(`/historial-ventas?${parametros.toString()}`);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
        <div role="group" aria-label="Filtro rápido de fechas" className="flex items-center gap-1.5">
          {PERIODOS_HISTORIAL.map((periodo) => {
            if (enCedula) {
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
                href={`/historial-ventas?periodo=${periodo.valor}`}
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
          action="/historial-ventas"
          className={`flex flex-wrap items-end gap-2.5 ${enCedula ? 'opacity-50' : ''}`}
        >
          <input
            name="desde"
            type="date"
            required
            disabled={enCedula}
            defaultValue={desde}
            aria-label="Desde"
            className={CLASES_FECHA}
          />
          <input
            name="hasta"
            type="date"
            required
            disabled={enCedula}
            defaultValue={hasta}
            aria-label="Hasta"
            className={CLASES_FECHA}
          />
          <button type="submit" disabled={enCedula} className={`${CLASES_BOTON} w-full sm:w-auto`}>
            Consultar
          </button>
        </form>

        <form
          onSubmit={buscarPorCedula}
          className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto"
        >
          <div className="relative min-w-[200px] flex-1 sm:w-[210px] sm:flex-none">
            <label htmlFor="historial-cedula" className="sr-only">
              Buscar por cédula del cliente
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
              id="historial-cedula"
              type="search"
              inputMode="numeric"
              value={textoCedula}
              onChange={(evento) => {
                setTextoCedula(evento.target.value);
                if (errorCedula) setErrorCedula(null);
              }}
              maxLength={50}
              placeholder="Cédula del cliente"
              aria-label="Buscar por cédula del cliente"
              aria-invalid={errorCedula ? true : undefined}
              aria-describedby={errorCedula ? 'historial-cedula-error' : undefined}
              className={`h-10 w-full rounded-xl border bg-superficie pl-9 pr-3 text-sm text-tinta outline-none transition-colors placeholder:text-tinta-suave/70 focus:border-marca focus:ring-2 focus:ring-marca/15 ${
                enCedula ? 'border-marca/50 ring-2 ring-marca/15' : 'border-borde'
              }`}
            />
          </div>
          <button type="submit" className={CLASES_BOTON}>
            Buscar
          </button>
          {enCedula ? (
            <Link
              href={`/historial-ventas?${paramsFecha}`}
              className="inline-flex h-10 items-center rounded-xl px-2 text-sm font-medium text-marca underline decoration-marca/30 underline-offset-4 transition-colors hover:decoration-marca"
            >
              Quitar búsqueda
            </Link>
          ) : null}
        </form>
      </div>

      {enCedula ? (
        <p className="rounded-xl border border-marca/20 bg-marca-suave px-3 py-2 text-xs font-medium text-marca">
          Mostrando todas las ventas de la cédula {cedula} · sin filtro de fechas
        </p>
      ) : null}

      {errorCedula ? (
        <p
          id="historial-cedula-error"
          role="alert"
          className="text-sm text-peligro"
        >
          {errorCedula}
        </p>
      ) : null}
    </div>
  );
}
