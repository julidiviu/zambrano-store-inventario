'use client';

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/Card';

type Estado = 'verificando' | 'apagada' | 'otro';

async function consultarSalud(): Promise<boolean | null> {
  try {
    const respuesta = await fetch('/api/estado-base-datos', {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!respuesta.ok) return null;
    const datos: unknown = await respuesta.json();
    return (
      typeof datos === 'object' &&
      datos !== null &&
      (datos as { disponible?: unknown }).disponible === true
    );
  } catch {
    return null;
  }
}

function IconoAlerta() {
  return (
    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-alerta-suave text-alerta">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-6 w-6"
        aria-hidden="true"
      >
        <path d="M12 9v4" />
        <path d="M12 17h.01" />
        <path d="M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      </svg>
    </span>
  );
}

export default function PaginaError({ retry }: { retry: () => void }) {
  const [estado, setEstado] = useState<Estado>('verificando');

  useEffect(() => {
    let cancelado = false;
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    let estabaApagada = false;

    async function revisar() {
      const disponible = await consultarSalud();
      if (cancelado) return;

      if (disponible === null) {
        setEstado('otro');
        return;
      }
      if (disponible) {
        if (estabaApagada) {
          retry();
        } else {
          setEstado('otro');
        }
        return;
      }

      estabaApagada = true;
      setEstado('apagada');
      temporizador = setTimeout(revisar, 3000);
    }

    void revisar();
    return () => {
      cancelado = true;
      clearTimeout(temporizador);
    };
  }, [retry]);

  return (
    <div className="flex min-h-[70vh] items-center justify-center py-6">
      <Card className="w-full max-w-lg text-center">
        {estado === 'verificando' ? (
          <div aria-live="polite" className="py-6">
            <span className="mx-auto block h-10 w-10 animate-spin rounded-full border-2 border-borde border-t-marca motion-reduce:animate-none" />
            <h1 className="mt-4 text-lg font-semibold text-tinta">Revisando la conexión…</h1>
            <p className="mt-1 text-sm text-tinta-suave">Comprobando el estado de la base de datos.</p>
          </div>
        ) : (
          <div aria-live="polite">
            <IconoAlerta />
            <h1 className="mt-4 text-xl font-semibold tracking-tight text-tinta">
              {estado === 'apagada' ? 'La base de datos está apagada' : 'Algo salió mal'}
            </h1>
            {estado === 'apagada' ? (
              <>
                <p className="mt-2 text-sm text-tinta-suave">
                  La aplicación no puede conectarse a PostgreSQL. Enciende el contenedor de Docker
                  para poder seguir usando el sistema.
                </p>
                <div className="mt-4 rounded-xl border border-borde bg-fondo p-3 text-left text-xs text-tinta-suave">
                  <p className="font-medium text-tinta">Cómo solucionarlo</p>
                  <ol className="mt-2 list-decimal space-y-1 pl-4">
                    <li>Abre Docker Desktop.</li>
                    <li>
                      Enciende el contenedor <code className="font-mono text-tinta">zambrano-store-db</code>{' '}
                      (o ejecuta <code className="font-mono text-tinta">docker compose up -d postgres</code>).
                    </li>
                    <li>Esta pantalla se actualizará sola cuando la base esté lista.</li>
                  </ol>
                </div>
              </>
            ) : (
              <p className="mt-2 text-sm text-tinta-suave">
                Ocurrió un error inesperado al cargar esta página. Vuelve a intentarlo; si persiste,
                revisa la consola del servidor.
              </p>
            )}
            <button
              type="button"
              onClick={() => retry()}
              className="mt-5 inline-flex items-center justify-center rounded-xl bg-marca-solida px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-marca-oscura"
            >
              Reintentar
            </button>
          </div>
        )}
      </Card>
    </div>
  );
}
