'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { FILTROS_ORDEN_CLIENTES, type OrdenClientes } from '@/lib/clientes';

export function FiltrosClientes({
  textoInicial,
  orden,
}: {
  textoInicial: string;
  orden: OrdenClientes;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [texto, setTexto] = useState(textoInicial);

  function actualizar(
    cambios: {
      q?: string;
      orden?: OrdenClientes;
    } = {},
  ) {
    const params = new URLSearchParams();
    const q = (cambios.q ?? texto).trim();
    if (q) params.set('q', q);

    const ordenFinal = cambios.orden ?? orden;
    if (ordenFinal === 'RECIENTES') params.set('orden', 'RECIENTES');

    const consulta = params.toString();
    router.replace(consulta ? `${pathname}?${consulta}` : pathname, { scroll: false });
  }

  useEffect(() => {
    if (texto.trim() === textoInicial.trim()) return;
    const temporizador = setTimeout(() => {
      actualizar({ q: texto });
    }, 300);
    return () => clearTimeout(temporizador);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- actualizar usa los filtros actuales de los props
  }, [texto, textoInicial, router, pathname, orden]);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="relative min-w-0 flex-1">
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
          type="search"
          value={texto}
          onChange={(evento) => setTexto(evento.target.value)}
          maxLength={100}
          placeholder="Buscar por cédula, nombre o teléfono"
          aria-label="Buscar por cédula, nombre o teléfono"
          className="h-10 w-full rounded-xl border border-borde bg-superficie pl-9 pr-3 text-sm text-tinta outline-none transition-colors placeholder:text-tinta-suave/70 focus:border-marca focus:ring-2 focus:ring-marca/15"
        />
      </div>

      <div className="flex items-center gap-2">
        <label htmlFor="orden-clientes" className="shrink-0 text-sm text-tinta-suave">
          Orden
        </label>
        <select
          id="orden-clientes"
          value={orden}
          onChange={(evento) => actualizar({ orden: evento.target.value as OrdenClientes })}
          className="h-10 min-w-0 flex-1 rounded-xl border border-borde bg-superficie px-3 text-sm text-tinta outline-none transition-colors focus:border-marca focus:ring-2 focus:ring-marca/15 sm:w-[170px] sm:flex-none"
        >
          {FILTROS_ORDEN_CLIENTES.map((filtro) => (
            <option key={filtro.valor} value={filtro.valor}>
              {filtro.etiqueta}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
