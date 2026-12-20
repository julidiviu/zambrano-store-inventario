'use client';

import { useRef, useState, useTransition } from 'react';
import { cerrarCaja } from '@/app/caja/actions';
import { formatearCOP } from '@/lib/formato';

export function CerrarCaja({
  efectivoEsperado,
  digitalEsperado,
}: {
  efectivoEsperado: number;
  digitalEsperado: number;
}) {
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  function abrirDialogo() {
    setError(null);
    dialogoRef.current?.showModal();
  }

  function cerrarDialogo() {
    if (!pendiente) dialogoRef.current?.close();
  }

  function confirmarCierre() {
    setError(null);
    startTransition(async () => {
      const resultado = await cerrarCaja();
      if (resultado.error) setError(resultado.error);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={abrirDialogo}
        className="inline-flex items-center justify-center rounded-xl border border-peligro/25 bg-superficie px-3.5 py-2 text-sm font-medium text-peligro transition-colors hover:bg-peligro-suave"
      >
        Cerrar caja
      </button>

      <dialog
        ref={dialogoRef}
        aria-labelledby="titulo-cerrar-caja"
        aria-describedby="descripcion-cerrar-caja"
        onClick={(evento) => {
          if (evento.target === dialogoRef.current) cerrarDialogo();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-borde bg-superficie p-0 text-tinta shadow-2xl backdrop:bg-black/50"
      >
        <div className="p-5 sm:p-6">
          <h2 id="titulo-cerrar-caja" className="text-lg font-semibold text-tinta">
            Cerrar caja
          </h2>
          <p id="descripcion-cerrar-caja" className="mt-2 text-sm text-tinta-suave">
            Se cerrará el turno actual y no se podrá reabrir. Si lo cierras por error,
            deberás abrir una caja nueva.
          </p>

          <dl className="mt-4 grid gap-2 rounded-xl border border-borde bg-fondo px-4 py-3 text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-tinta-suave">Esperado en efectivo</dt>
              <dd className="font-semibold tabular-nums text-tinta">
                {formatearCOP(efectivoEsperado)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-tinta-suave">Esperado digital</dt>
              <dd className="font-semibold tabular-nums text-tinta">
                {formatearCOP(digitalEsperado)}
              </dd>
            </div>
          </dl>

          {error ? (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-peligro/25 bg-peligro-suave px-3 py-2 text-sm text-peligro"
            >
              {error}
            </p>
          ) : null}

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={cerrarDialogo}
              disabled={pendiente}
              className="rounded-xl border border-borde bg-superficie px-4 py-2.5 text-sm font-medium text-tinta-suave transition-colors hover:bg-fondo hover:text-tinta disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={confirmarCierre}
              disabled={pendiente}
              className="rounded-xl border border-peligro/30 bg-peligro-suave px-4 py-2.5 text-sm font-medium text-peligro transition-colors hover:bg-peligro/15 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pendiente ? 'Cerrando caja…' : 'Confirmar cierre'}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
