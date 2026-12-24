'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { cambiarActivoProveedor } from '@/app/proveedores/actions';
import { Badge } from '@/components/ui/Badge';
import { EstadoVacio } from '@/components/ui/EstadoVacio';
import type {
  CursorProveedores,
  FiltroEstadoProveedor,
  PaginaProveedores,
  ProveedorFila,
} from '@/lib/proveedores';
import { ModalProveedor } from './ModalProveedor';

function parametrosPagina(
  filtro: { texto: string; estado: FiltroEstadoProveedor },
  cursor: CursorProveedores | null,
) {
  const params = new URLSearchParams();
  if (filtro.texto) params.set('q', filtro.texto);
  if (filtro.estado === 'INACTIVOS') params.set('estado', 'INACTIVOS');
  if (cursor) {
    params.set('cursorNombre', cursor.nombre);
    params.set('cursorId', String(cursor.id));
  }
  return params;
}

async function solicitarPagina(
  filtro: { texto: string; estado: FiltroEstadoProveedor },
  cursor: CursorProveedores | null,
) {
  const respuesta = await fetch(
    `/api/proveedores?${parametrosPagina(filtro, cursor).toString()}`,
  );
  const datos = (await respuesta.json()) as PaginaProveedores | { error?: string };
  if (!respuesta.ok || !('proveedores' in datos) || !Array.isArray(datos.proveedores)) {
    throw new Error('No se pudieron cargar los proveedores.');
  }
  return datos;
}

const COLUMNAS =
  'xl:grid xl:grid-cols-[minmax(150px,1.5fr)_minmax(110px,1fr)_minmax(160px,1.5fr)_minmax(180px,1.6fr)_112px] xl:items-center xl:gap-x-3';

function IconoEditar() {
  return (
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
  );
}

function IconoEliminar() {
  return (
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
      <path d="M4 7h16" />
      <path d="M9 7V4h6v3" />
      <path d="M6 7l1 13h10l1-13" />
      <path d="M10 11v5M14 11v5" />
    </svg>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string | null }) {
  return (
    <div className="flex min-w-0 gap-1.5">
      <dt className="shrink-0 font-medium">{etiqueta}</dt>
      <dd className="min-w-0 break-words text-tinta">{valor || '—'}</dd>
    </div>
  );
}

export function TablaProveedores({
  filtro,
  filasIniciales,
  cursorInicial,
  mensajeVacio,
}: {
  filtro: { texto: string; estado: FiltroEstadoProveedor };
  filasIniciales: ProveedorFila[];
  cursorInicial: CursorProveedores | null;
  mensajeVacio: string;
}) {
  const router = useRouter();
  const [proveedores, setProveedores] = useState(filasIniciales);
  const [cursor, setCursor] = useState(cursorInicial);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [proveedorEditando, setProveedorEditando] = useState<ProveedorFila | null>(null);
  const [proveedorEliminar, setProveedorEliminar] = useState<ProveedorFila | null>(null);
  const [errorGlobal, setErrorGlobal] = useState<string | null>(null);
  const [errorDialogo, setErrorDialogo] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const cargandoRef = useRef(false);
  const centinelaRef = useRef<HTMLDivElement>(null);

  const [inicialesPrevias, setInicialesPrevias] = useState(filasIniciales);
  if (inicialesPrevias !== filasIniciales) {
    setInicialesPrevias(filasIniciales);
    setProveedores(filasIniciales);
    setCursor(cursorInicial);
    setErrorCarga(null);
  }

  async function cargarMas() {
    if (!cursor || cargandoRef.current) return;

    cargandoRef.current = true;
    setCargandoMas(true);
    setErrorCarga(null);

    try {
      const datos = await solicitarPagina(filtro, cursor);
      setProveedores((previos) => [...previos, ...datos.proveedores]);
      setCursor(datos.siguienteCursor);
    } catch {
      setErrorCarga('No se pudieron cargar más proveedores. Intenta de nuevo.');
    } finally {
      cargandoRef.current = false;
      setCargandoMas(false);
    }
  }

  useEffect(() => {
    if (!cursor || errorCarga) return;
    const nodo = centinelaRef.current;
    if (!nodo) return;

    const observador = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((entrada) => entrada.isIntersecting)) {
          void cargarMas();
        }
      },
      { rootMargin: '300px 0px' },
    );

    observador.observe(nodo);
    return () => observador.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cargarMas usa el cursor y el filtro actuales
  }, [cursor, errorCarga, filtro]);

  useEffect(() => {
    const dialogo = dialogoRef.current;
    if (proveedorEliminar && dialogo && !dialogo.open) dialogo.showModal();
  }, [proveedorEliminar]);

  function abrirEliminar(proveedor: ProveedorFila) {
    setErrorGlobal(null);
    setErrorDialogo(null);
    setProveedorEliminar(proveedor);
  }

  function cerrarDialogo() {
    if (!pendiente) {
      dialogoRef.current?.close();
      setProveedorEliminar(null);
      setErrorDialogo(null);
    }
  }

  function confirmarEliminar() {
    if (!proveedorEliminar || pendiente) return;
    const proveedor = proveedorEliminar;
    setErrorDialogo(null);
    startTransition(async () => {
      const resultado = await cambiarActivoProveedor({ id: proveedor.id, activo: false });
      if (!resultado.ok) {
        setErrorDialogo(resultado.error ?? 'No se pudo eliminar el proveedor.');
        return;
      }
      dialogoRef.current?.close();
      setProveedorEliminar(null);
      router.refresh();
    });
  }

  function reactivar(proveedor: ProveedorFila) {
    if (pendiente) return;
    setErrorGlobal(null);
    startTransition(async () => {
      const resultado = await cambiarActivoProveedor({ id: proveedor.id, activo: true });
      if (!resultado.ok) {
        setErrorGlobal(resultado.error ?? 'No se pudo reactivar el proveedor.');
        return;
      }
      router.refresh();
    });
  }

  if (proveedores.length === 0) {
    return (
      <div className="rounded-2xl border border-borde bg-superficie p-4 shadow-[var(--sombra-card)]">
        <EstadoVacio>{mensajeVacio}</EstadoVacio>
      </div>
    );
  }

  function acciones(proveedor: ProveedorFila) {
    return (
      <>
        <button
          type="button"
          onClick={() => setProveedorEditando(proveedor)}
          aria-label={`Editar ${proveedor.nombre}`}
          title="Editar proveedor"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-borde bg-superficie text-tinta-suave transition-colors hover:border-marca/40 hover:text-marca"
        >
          <IconoEditar />
        </button>
        {proveedor.activo ? (
          <button
            type="button"
            onClick={() => abrirEliminar(proveedor)}
            disabled={pendiente}
            aria-label={`Eliminar ${proveedor.nombre}`}
            title="Eliminar proveedor"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-borde bg-superficie text-tinta-suave transition-colors hover:border-peligro/30 hover:bg-peligro-suave hover:text-peligro disabled:cursor-not-allowed disabled:opacity-60"
          >
            <IconoEliminar />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => reactivar(proveedor)}
            disabled={pendiente}
            className="whitespace-nowrap rounded-lg border border-marca/30 bg-marca-suave px-2.5 py-1.5 text-xs font-medium text-marca transition-colors hover:border-marca/50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Reactivar
          </button>
        )}
      </>
    );
  }

  return (
    <>
      {errorGlobal ? (
        <p
          role="alert"
          className="mb-3 rounded-xl border border-peligro/25 bg-peligro-suave px-3 py-2 text-sm text-peligro"
        >
          {errorGlobal}
        </p>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-borde bg-superficie shadow-[var(--sombra-card)]">
        <div
          className={`hidden border-b border-borde/70 bg-fondo/60 px-4 py-2.5 text-xs font-medium text-tinta-suave xl:grid ${COLUMNAS}`}
        >
          <span>Nombre</span>
          <span>Teléfono</span>
          <span>Correo</span>
          <span>Dirección</span>
          <span className="text-right">Acciones</span>
        </div>

        <ul className="divide-y divide-borde/70">
          {proveedores.map((proveedor) => (
            <li key={proveedor.id} className={`px-4 py-4 xl:py-3 ${COLUMNAS}`}>
              <div className="xl:hidden">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                    <p className="break-words text-sm font-medium text-tinta">
                      {proveedor.nombre}
                    </p>
                    {!proveedor.activo ? (
                      <Badge variante="neutro" className="shrink-0">
                        Inactivo
                      </Badge>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {acciones(proveedor)}
                  </div>
                </div>
                <dl className="mt-3 grid gap-x-4 gap-y-1.5 text-xs text-tinta-suave sm:grid-cols-2">
                  <Dato etiqueta="Teléfono" valor={proveedor.telefono} />
                  <Dato etiqueta="Correo" valor={proveedor.correo} />
                  <Dato etiqueta="Dirección" valor={proveedor.direccion} />
                </dl>
              </div>

              <span className="hidden min-w-0 items-center gap-2 xl:flex">
                <span className="break-words text-sm font-medium text-tinta">
                  {proveedor.nombre}
                </span>
                {!proveedor.activo ? (
                  <Badge variante="neutro" className="shrink-0">
                    Inactivo
                  </Badge>
                ) : null}
              </span>

              <span className="hidden break-words text-sm tabular-nums text-tinta-suave xl:block">
                {proveedor.telefono || '—'}
              </span>

              <span className="hidden break-words text-sm text-tinta-suave xl:block">
                {proveedor.correo || '—'}
              </span>

              <span className="hidden break-words text-sm text-tinta-suave xl:block">
                {proveedor.direccion || '—'}
              </span>

              <span className="hidden items-center justify-end gap-1.5 xl:flex">
                {acciones(proveedor)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {cursor ? (
        <div ref={centinelaRef} className="mt-4 flex min-h-10 items-center justify-center">
          {errorCarga ? (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <p role="alert" className="text-sm text-peligro">
                {errorCarga}
              </p>
              <button
                type="button"
                onClick={() => void cargarMas()}
                className="rounded-xl border border-borde bg-superficie px-3.5 py-2 text-sm font-medium text-tinta transition-colors hover:bg-fondo"
              >
                Reintentar
              </button>
            </div>
          ) : (
            <span className="text-xs text-tinta-suave">
              {cargandoMas
                ? 'Cargando más proveedores…'
                : 'Desplázate para cargar más proveedores'}
            </span>
          )}
        </div>
      ) : null}

      <dialog
        ref={dialogoRef}
        aria-labelledby="titulo-eliminar-proveedor"
        aria-describedby="descripcion-eliminar-proveedor"
        onCancel={(evento) => {
          evento.preventDefault();
          cerrarDialogo();
        }}
        onClick={(evento) => {
          if (evento.target === dialogoRef.current) cerrarDialogo();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-borde bg-superficie p-0 text-tinta shadow-2xl backdrop:bg-black/50"
      >
        <div className="p-5 sm:p-6">
          <h2 id="titulo-eliminar-proveedor" className="text-lg font-semibold text-tinta">
            Eliminar proveedor
          </h2>
          <p id="descripcion-eliminar-proveedor" className="mt-2 text-sm text-tinta-suave">
            <span className="font-semibold text-tinta">{proveedorEliminar?.nombre}</span> quedará
            inactivo y dejará de aparecer en las opciones para crear productos. Sus productos
            asociados lo conservan y podrás recuperarlo desde el filtro «Inactivos».
          </p>

          {errorDialogo ? (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-peligro/25 bg-peligro-suave px-3 py-2 text-sm text-peligro"
            >
              {errorDialogo}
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
              onClick={confirmarEliminar}
              disabled={pendiente}
              className="rounded-xl border border-peligro/30 bg-peligro-suave px-4 py-2.5 text-sm font-medium text-peligro transition-colors hover:bg-peligro/15 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pendiente ? 'Eliminando…' : 'Eliminar proveedor'}
            </button>
          </div>
        </div>
      </dialog>

      {proveedorEditando ? (
        <ModalProveedor
          modo="editar"
          proveedor={proveedorEditando}
          onClose={() => setProveedorEditando(null)}
          onGuardado={() => {
            setProveedorEditando(null);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}
