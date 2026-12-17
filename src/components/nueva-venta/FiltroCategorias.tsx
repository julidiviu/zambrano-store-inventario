'use client';

import { useEffect, useRef, useState } from 'react';
import type { CategoriaProducto } from '@/lib/productos';

export function FiltroCategorias({
  categorias,
  seleccionada,
  onSeleccionar,
}: {
  categorias: CategoriaProducto[];
  seleccionada: number | null;
  onSeleccionar: (id: number | null) => void;
}) {
  const contenedorRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [hayDesborde, setHayDesborde] = useState(false);
  const [menuAbierto, setMenuAbierto] = useState(false);

  useEffect(() => {
    const el = contenedorRef.current;
    if (!el) return;

    const medir = () => setHayDesborde(el.scrollWidth > el.clientWidth + 1);
    medir();
    const observer = new ResizeObserver(medir);
    observer.observe(el);
    window.addEventListener('resize', medir);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', medir);
    };
  }, [categorias]);

  useEffect(() => {
    if (!menuAbierto) return;

    function alClicFuera(evento: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(evento.target as Node)) {
        setMenuAbierto(false);
      }
    }
    function alPresionarTecla(evento: KeyboardEvent) {
      if (evento.key === 'Escape') setMenuAbierto(false);
    }

    document.addEventListener('mousedown', alClicFuera);
    document.addEventListener('keydown', alPresionarTecla);
    return () => {
      document.removeEventListener('mousedown', alClicFuera);
      document.removeEventListener('keydown', alPresionarTecla);
    };
  }, [menuAbierto]);

  function seleccionar(id: number | null) {
    onSeleccionar(id);
    setMenuAbierto(false);
  }

  const botonBase =
    'shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm';
  const activo = 'bg-marca-suave text-marca';
  const inactivo = 'text-tinta-suave hover:bg-fondo hover:text-tinta';

  return (
    <div ref={menuRef} className="relative flex min-w-0 flex-1 items-center gap-1.5">
      <div
        ref={contenedorRef}
        className="flex min-w-0 flex-1 flex-nowrap items-center gap-1 overflow-hidden"
      >
        <button
          type="button"
          onClick={() => seleccionar(null)}
          aria-pressed={seleccionada === null}
          className={`${botonBase} ${seleccionada === null ? activo : inactivo}`}
        >
          Todos
        </button>
        {categorias.map((categoria) => (
          <button
            key={categoria.id}
            type="button"
            onClick={() => seleccionar(categoria.id)}
            aria-pressed={seleccionada === categoria.id}
            className={`${botonBase} ${
              seleccionada === categoria.id ? activo : inactivo
            }`}
          >
            {categoria.nombre}
          </button>
        ))}
      </div>

      {hayDesborde ? (
        <>
          <button
            type="button"
            onClick={() => setMenuAbierto((abierto) => !abierto)}
            aria-label="Más categorías"
            aria-haspopup="menu"
            aria-expanded={menuAbierto}
            title="Más categorías"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-borde bg-superficie text-tinta-suave transition-colors hover:text-tinta"
          >
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <circle cx="5" cy="12" r="1.7" />
              <circle cx="12" cy="12" r="1.7" />
              <circle cx="19" cy="12" r="1.7" />
            </svg>
          </button>

          {menuAbierto ? (
            <div
              role="menu"
              aria-label="Categorías"
              className="absolute right-0 top-full z-20 mt-2 w-56 rounded-xl border border-borde bg-superficie p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.14)]"
            >
              {categorias.map((categoria) => {
                const activa = seleccionada === categoria.id;
                return (
                  <button
                    key={categoria.id}
                    type="button"
                    role="menuitem"
                    onClick={() => seleccionar(categoria.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                      activa
                        ? 'bg-marca-suave font-medium text-marca'
                        : 'text-tinta-suave hover:bg-fondo hover:text-tinta'
                    }`}
                  >
                    {categoria.nombre}
                    {activa ? (
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      >
                        <path d="m5 12 5 5L20 7" />
                      </svg>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
