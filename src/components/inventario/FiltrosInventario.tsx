'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  FILTROS_ESTADO_INVENTARIO,
  type FiltroEstadoInventario,
} from '@/lib/inventario';
import type { CategoriaProducto } from '@/lib/productos';

export function FiltrosInventario({
  categorias,
  textoInicial,
  categoriaId,
  estado,
}: {
  categorias: CategoriaProducto[];
  textoInicial: string;
  categoriaId?: number;
  estado: FiltroEstadoInventario;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [texto, setTexto] = useState(textoInicial);

  function actualizar(
    cambios: {
      q?: string;
      categoriaId?: number | null;
      estado?: FiltroEstadoInventario;
    } = {},
  ) {
    const params = new URLSearchParams();
    const q = (cambios.q ?? texto).trim();
    if (q) params.set('q', q);

    const categoria =
      cambios.categoriaId !== undefined ? cambios.categoriaId : (categoriaId ?? null);
    if (categoria !== null) params.set('categoria', String(categoria));

    const estadoFinal = cambios.estado !== undefined ? cambios.estado : estado;
    if (estadoFinal) params.set('estado', estadoFinal);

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
  }, [texto, textoInicial, router, pathname, categoriaId, estado]);

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
      <div
        role="group"
        aria-label="Filtrar por categoría"
        className="-mx-1 flex max-w-full items-center gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none] lg:pb-0 [&::-webkit-scrollbar]:hidden"
      >
        <button
          type="button"
          onClick={() => actualizar({ categoriaId: null })}
          aria-pressed={categoriaId === undefined}
          className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
            categoriaId === undefined
              ? 'border-borde bg-superficie text-tinta shadow-[var(--sombra-card)]'
              : 'border-transparent text-tinta-suave hover:text-tinta'
          }`}
        >
          Todos
        </button>
        {categorias.map((categoria) => {
          const activa = categoriaId === categoria.id;
          return (
            <button
              key={categoria.id}
              type="button"
              onClick={() => actualizar({ categoriaId: categoria.id })}
              aria-pressed={activa}
              className={`shrink-0 whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                activa
                  ? 'border-borde bg-superficie text-tinta shadow-[var(--sombra-card)]'
                  : 'border-transparent text-tinta-suave hover:text-tinta'
              }`}
            >
              {categoria.nombre}
            </button>
          );
        })}
      </div>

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
          placeholder="Buscar por nombre o código"
          aria-label="Buscar por nombre o código"
          className="h-10 w-full rounded-xl border border-borde bg-superficie pl-9 pr-3 text-sm text-tinta outline-none transition-colors placeholder:text-tinta-suave/70 focus:border-marca focus:ring-2 focus:ring-marca/15"
        />
      </div>

      <select
        value={estado}
        onChange={(evento) =>
          actualizar({ estado: evento.target.value as FiltroEstadoInventario })
        }
        aria-label="Filtrar por estado"
        className="h-10 w-full rounded-xl border border-borde bg-superficie px-3 text-sm text-tinta outline-none transition-colors focus:border-marca focus:ring-2 focus:ring-marca/15 lg:w-[150px]"
      >
        {FILTROS_ESTADO_INVENTARIO.map((filtro) => (
          <option key={filtro.valor} value={filtro.valor}>
            {filtro.etiqueta}
          </option>
        ))}
      </select>
    </div>
  );
}
