'use client';

import { useActionState, useState } from 'react';
import { abrirCaja, type EstadoAbrirCaja } from '@/app/caja/actions';
import { Card } from '@/components/ui/Card';

const ESTADO_INICIAL: EstadoAbrirCaja = {};

function soloDigitos(valor: string) {
  return valor.replace(/\D/g, '').slice(0, 10);
}

function CampoBase({
  id,
  name,
  etiqueta,
  valor,
  onChange,
  error,
  disabled,
}: {
  id: string;
  name: string;
  etiqueta: string;
  valor: string;
  onChange: (valor: string) => void;
  error?: string;
  disabled: boolean;
}) {
  const idError = `${id}-error`;

  return (
    <div>
      <label htmlFor={id} className="text-[15px] font-semibold text-tinta">
        {etiqueta}
      </label>
      <p className="mt-0.5 text-xs text-tinta-suave">Base inicial</p>
      <div className="relative mt-4">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-tinta-suave"
        >
          $
        </span>
        <input
          id={id}
          name={name}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          required
          value={valor}
          onChange={(evento) => onChange(soloDigitos(evento.target.value))}
          onFocus={(evento) => evento.currentTarget.select()}
          disabled={disabled}
          placeholder="0"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? idError : undefined}
          className={`w-full rounded-xl border bg-fondo py-2.5 pl-7 pr-3 text-right text-lg font-semibold tabular-nums text-tinta outline-none transition-colors placeholder:text-tinta-suave/60 focus:border-marca focus:ring-2 focus:ring-marca/15 disabled:cursor-not-allowed disabled:opacity-60 ${
            error ? 'border-peligro' : 'border-borde'
          }`}
        />
      </div>
      {error ? (
        <p id={idError} role="alert" className="mt-2 text-xs text-peligro">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function AperturaCaja({
  baseEfectivoInicial,
  baseDigitalInicial,
}: {
  baseEfectivoInicial: number;
  baseDigitalInicial: number;
}) {
  const [baseEfectivo, setBaseEfectivo] = useState(String(baseEfectivoInicial));
  const [baseDigital, setBaseDigital] = useState(String(baseDigitalInicial));
  const [estado, accion, pendiente] = useActionState(abrirCaja, ESTADO_INICIAL);

  return (
    <div>
      <div
        role="status"
        className="mb-4 flex items-start gap-3 rounded-2xl border border-alerta/25 bg-alerta-suave px-4 py-3 text-sm text-alerta"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="mt-0.5 h-5 w-5 shrink-0"
          aria-hidden="true"
        >
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
        <p>
          <span className="font-semibold">La caja está cerrada.</span> Ingresa las bases
          iniciales para abrir un nuevo turno.
        </p>
      </div>

      <form action={accion}>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CampoBase
              id="base-inicial-efectivo"
              name="baseEfectivo"
              etiqueta="Caja efectivo"
              valor={baseEfectivo}
              onChange={setBaseEfectivo}
              error={estado.errores?.baseEfectivo}
              disabled={pendiente}
            />
          </Card>
          <Card>
            <CampoBase
              id="base-inicial-digital"
              name="baseDigital"
              etiqueta="Caja digital"
              valor={baseDigital}
              onChange={setBaseDigital}
              error={estado.errores?.baseDigital}
              disabled={pendiente}
            />
          </Card>
        </div>

        {estado.error ? (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-peligro/25 bg-peligro-suave px-4 py-3 text-sm text-peligro"
          >
            {estado.error}
          </p>
        ) : null}

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={pendiente}
            className="w-full rounded-xl bg-marca-solida px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-marca-oscura disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {pendiente ? 'Abriendo caja…' : 'Abrir caja'}
          </button>
        </div>
      </form>
    </div>
  );
}
