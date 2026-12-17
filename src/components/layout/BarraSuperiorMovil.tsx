'use client';

import { useRef } from 'react';
import { ListaNavegacion } from './navegacion';
import { BotonTema } from './BotonTema';

export function BarraSuperiorMovil() {
  const dialogoRef = useRef<HTMLDialogElement>(null);

  function cerrarMenu() {
    dialogoRef.current?.close();
  }

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-borde bg-barra/95 px-4 py-3 backdrop-blur md:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-marca-solida text-sm font-semibold text-white">
            I
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold text-tinta">Inventario</p>
            <p className="text-[11px] text-tinta-suave">Zambrano Store</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <BotonTema />
          <button
            type="button"
            onClick={() => dialogoRef.current?.showModal()}
            aria-label="Abrir menú"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-borde bg-superficie text-tinta-suave transition-colors hover:text-tinta"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.7}
              strokeLinecap="round"
              className="h-[18px] w-[18px]"
              aria-hidden="true"
            >
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
        </div>
      </header>

      <dialog
        ref={dialogoRef}
        aria-label="Menú de navegación"
        onClick={(evento) => {
          if (evento.target === dialogoRef.current) cerrarMenu();
        }}
        className="m-0 h-dvh max-h-none w-72 max-w-[85vw] overflow-y-auto border-0 border-r border-borde bg-barra p-0 text-tinta backdrop:bg-black/50 md:hidden"
      >
        <div className="flex min-h-full flex-col gap-5 px-4 py-5">
          <div className="flex items-center justify-between gap-3 px-2">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-marca-solida text-lg font-semibold text-white">
                I
              </div>
              <div className="leading-tight">
                <p className="text-[15px] font-semibold text-tinta">Inventario</p>
                <p className="text-xs text-tinta-suave">Zambrano Store</p>
              </div>
            </div>
            <button
              type="button"
              onClick={cerrarMenu}
              aria-label="Cerrar menú"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-borde bg-superficie text-tinta-suave transition-colors hover:text-tinta"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.7}
                strokeLinecap="round"
                className="h-[18px] w-[18px]"
                aria-hidden="true"
              >
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>

          <ListaNavegacion onNavegar={cerrarMenu} />
        </div>
      </dialog>
    </>
  );
}
