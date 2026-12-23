'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { EstadoVacio } from '@/components/ui/EstadoVacio';
import type { ClienteFila } from '@/lib/clientes';
import { ModalCliente } from './ModalCliente';

const COLUMNAS =
  'xl:grid xl:grid-cols-[minmax(96px,0.8fr)_minmax(140px,1.4fr)_minmax(104px,0.95fr)_minmax(150px,1.4fr)_minmax(160px,1.5fr)_76px] xl:items-center xl:gap-x-3';

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string | null }) {
  return (
    <div className="flex min-w-0 gap-1.5">
      <dt className="shrink-0 font-medium">{etiqueta}</dt>
      <dd className="min-w-0 break-words text-tinta">{valor || '—'}</dd>
    </div>
  );
}

export function TablaClientes({
  filas,
  mensajeVacio,
}: {
  filas: ClienteFila[];
  mensajeVacio: string;
}) {
  const router = useRouter();
  const [clienteEditando, setClienteEditando] = useState<ClienteFila | null>(null);

  if (filas.length === 0) {
    return (
      <div className="rounded-2xl border border-borde bg-superficie p-4 shadow-[var(--sombra-card)]">
        <EstadoVacio>{mensajeVacio}</EstadoVacio>
      </div>
    );
  }

  function botonEditar(cliente: ClienteFila) {
    const etiqueta = cliente.nombre ?? 'cliente';
    return (
      <button
        type="button"
        onClick={() => setClienteEditando(cliente)}
        aria-label={`Editar ${etiqueta}`}
        title="Editar cliente"
        className="flex h-8 w-8 items-center justify-center rounded-lg border border-borde bg-superficie text-tinta-suave transition-colors hover:border-marca/40 hover:text-marca"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4 w-4"
          aria-hidden="true"
        >
          <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z" />
          <path d="m13.5 7.5 3 3" />
        </svg>
      </button>
    );
  }

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-borde bg-superficie shadow-[var(--sombra-card)]">
        <div
          className={`hidden border-b border-borde/70 bg-fondo/60 px-4 py-2.5 text-xs font-medium text-tinta-suave xl:grid ${COLUMNAS}`}
        >
          <span>Cédula</span>
          <span>Nombre</span>
          <span>Teléfono</span>
          <span>Correo</span>
          <span>Dirección</span>
          <span className="text-right">Acciones</span>
        </div>

        <ul className="divide-y divide-borde/70">
          {filas.map((cliente) => (
            <li key={cliente.id} className={`px-4 py-4 xl:py-3 ${COLUMNAS}`}>
              <div className="xl:hidden">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-medium text-tinta">
                      {cliente.nombre || '—'}
                    </p>
                    <p className="mt-0.5 text-xs tabular-nums text-tinta-suave">
                      C.C. {cliente.cedula || '—'}
                    </p>
                  </div>
                  <div className="shrink-0">{botonEditar(cliente)}</div>
                </div>
                <dl className="mt-3 grid gap-x-4 gap-y-1.5 text-xs text-tinta-suave sm:grid-cols-2">
                  <Dato etiqueta="Teléfono" valor={cliente.telefono} />
                  <Dato etiqueta="Correo" valor={cliente.correo} />
                  <Dato etiqueta="Dirección" valor={cliente.direccion} />
                </dl>
              </div>

              <span className="hidden break-words text-sm tabular-nums text-tinta-suave xl:block">
                {cliente.cedula || '—'}
              </span>

              <span className="hidden break-words text-sm font-medium text-tinta xl:block">
                {cliente.nombre || '—'}
              </span>

              <span className="hidden break-words text-sm tabular-nums text-tinta-suave xl:block">
                {cliente.telefono || '—'}
              </span>

              <span className="hidden break-words text-sm text-tinta-suave xl:block">
                {cliente.correo || '—'}
              </span>

              <span className="hidden break-words text-sm text-tinta-suave xl:block">
                {cliente.direccion || '—'}
              </span>

              <span className="hidden items-center justify-end xl:flex">
                {botonEditar(cliente)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {clienteEditando ? (
        <ModalCliente
          cliente={clienteEditando}
          onClose={() => setClienteEditando(null)}
          onGuardado={() => {
            setClienteEditando(null);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}
