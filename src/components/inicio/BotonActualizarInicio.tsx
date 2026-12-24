'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

export function BotonActualizarInicio() {
  const router = useRouter();
  const [actualizando, startTransition] = useTransition();

  return (
    <button
      type="button"
      onClick={() => startTransition(() => router.refresh())}
      disabled={actualizando}
      aria-busy={actualizando}
      title="Actualizar los datos del inicio"
      className="inline-flex min-w-[140px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-borde bg-superficie px-3.5 py-2 text-sm font-medium text-tinta transition-colors hover:bg-fondo disabled:cursor-wait disabled:opacity-70"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`h-4 w-4 ${actualizando ? 'animate-spin motion-reduce:animate-none' : ''}`}
        aria-hidden="true"
      >
        <path d="M20 11a8 8 0 1 0-2.3 5.7" />
        <path d="M20 4v7h-7" />
      </svg>
      {actualizando ? 'Actualizando…' : 'Actualizar'}
    </button>
  );
}
