'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { eliminarGastos } from '@/app/gastos/actions';
import { Badge } from '@/components/ui/Badge';
import { EstadoVacio } from '@/components/ui/EstadoVacio';
import { formatearCOP } from '@/lib/formato';
import type { CursorGastos, FiltroGastos, GastoFila, PaginaGastos } from '@/lib/gastos';
import { METODOS_PAGO_UI } from '@/lib/pagos';

function parametrosPagina(filtro: FiltroGastos, cursor: CursorGastos | null) {
  const params = new URLSearchParams({ desde: filtro.desde, hasta: filtro.hasta });
  if (filtro.categoria) params.set('categoria', filtro.categoria);
  if (cursor) {
    params.set('cursorFecha', cursor.fecha);
    params.set('cursorId', String(cursor.id));
  }
  return params;
}

async function solicitarPagina(filtro: FiltroGastos, cursor: CursorGastos | null) {
  const respuesta = await fetch(`/api/gastos?${parametrosPagina(filtro, cursor).toString()}`);
  const datos = (await respuesta.json()) as PaginaGastos | { error?: string };
  if (!respuesta.ok || !('gastos' in datos) || !Array.isArray(datos.gastos)) {
    throw new Error('No se pudieron cargar los gastos.');
  }
  return datos;
}

const COLUMNAS =
  '2xl:grid 2xl:grid-cols-[32px_minmax(130px,1.15fr)_minmax(180px,1.8fr)_minmax(120px,1fr)_minmax(96px,0.8fr)_minmax(84px,0.7fr)_minmax(104px,0.8fr)] 2xl:items-center 2xl:gap-x-3';

function etiquetaMetodo(valor: string) {
  return METODOS_PAGO_UI.find((metodo) => metodo.valor === valor)?.etiqueta ?? valor;
}

export function TablaGastos({
  filtro,
  gastosIniciales,
  cursorInicial,
}: {
  filtro: FiltroGastos;
  gastosIniciales: GastoFila[];
  cursorInicial: CursorGastos | null;
}) {
  const [gastos, setGastos] = useState(gastosIniciales);
  const [cursor, setCursor] = useState(cursorInicial);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [seleccionados, setSeleccionados] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const checkboxTodosRef = useRef<HTMLInputElement>(null);
  const cargandoRef = useRef(false);
  const centinelaRef = useRef<HTMLDivElement>(null);

  const [inicialesPrevias, setInicialesPrevias] = useState(gastosIniciales);
  if (inicialesPrevias !== gastosIniciales) {
    setInicialesPrevias(gastosIniciales);
    setGastos(gastosIniciales);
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
      setGastos((previos) => [...previos, ...datos.gastos]);
      setCursor(datos.siguienteCursor);
    } catch {
      setErrorCarga('No se pudieron cargar más gastos. Intenta de nuevo.');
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

  const abiertos = gastos.filter((gasto) => gasto.estadoCaja === 'ABIERTA');
  const idsAbiertos = abiertos.map((gasto) => gasto.id);
  const seleccionadosAbiertos = seleccionados.filter((id) => idsAbiertos.includes(id));
  const todosSeleccionados =
    idsAbiertos.length > 0 && idsAbiertos.every((id) => seleccionados.includes(id));
  const algunosSeleccionados = seleccionadosAbiertos.length > 0 && !todosSeleccionados;
  const montoSeleccionado = gastos
    .filter((gasto) => seleccionados.includes(gasto.id))
    .reduce((suma, gasto) => suma + gasto.monto, 0);

  useEffect(() => {
    if (checkboxTodosRef.current) {
      checkboxTodosRef.current.indeterminate = algunosSeleccionados;
    }
  }, [algunosSeleccionados]);

  function alternarGasto(id: number) {
    setError(null);
    setSeleccionados((previos) =>
      previos.includes(id) ? previos.filter((actual) => actual !== id) : [...previos, id],
    );
  }

  function alternarTodos() {
    setError(null);
    setSeleccionados(todosSeleccionados ? [] : idsAbiertos);
  }

  function abrirConfirmacion() {
    if (seleccionadosAbiertos.length === 0) return;
    setError(null);
    dialogoRef.current?.showModal();
  }

  function cerrarDialogo() {
    if (!pendiente) dialogoRef.current?.close();
  }

  function confirmarEliminacion() {
    setError(null);
    startTransition(async () => {
      const resultado = await eliminarGastos(seleccionadosAbiertos);
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      setGastos((previos) =>
        previos.filter((gasto) => !seleccionadosAbiertos.includes(gasto.id)),
      );
      setSeleccionados([]);
      dialogoRef.current?.close();
    });
  }

  if (gastos.length === 0) {
    return (
      <div className="rounded-2xl border border-borde bg-superficie p-4 shadow-[var(--sombra-card)]">
        <EstadoVacio>No hay gastos registrados en este rango de fechas.</EstadoVacio>
      </div>
    );
  }

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-borde bg-superficie shadow-[var(--sombra-card)]">
        <div
          className={`hidden border-b border-borde/70 bg-fondo/60 px-4 py-2.5 text-xs font-medium text-tinta-suave 2xl:grid ${COLUMNAS}`}
        >
          <span className="flex justify-center">
            <input
              ref={checkboxTodosRef}
              type="checkbox"
              checked={todosSeleccionados}
              onChange={alternarTodos}
              disabled={idsAbiertos.length === 0}
              aria-label="Seleccionar todos los gastos de la caja abierta"
              title={
                idsAbiertos.length === 0
                  ? 'No hay gastos de la caja abierta'
                  : 'Seleccionar todos los gastos de la caja abierta'
              }
              className="h-4 w-4 cursor-pointer accent-marca disabled:cursor-not-allowed disabled:opacity-40"
            />
          </span>
          <span>Fecha</span>
          <span>Concepto</span>
          <span>Categoría</span>
          <span>Método</span>
          <span>Caja</span>
          <span className="text-right">Monto</span>
        </div>

        <ul className="divide-y divide-borde/70">
          {gastos.map((gasto) => {
            const esAbierto = gasto.estadoCaja === 'ABIERTA';
            const seleccionado = seleccionados.includes(gasto.id);
            const metodo = etiquetaMetodo(gasto.metodoPago);

            return (
              <li
                key={gasto.id}
                className={`px-4 py-4 transition-colors 2xl:py-3.5 ${COLUMNAS} ${
                  seleccionado ? 'bg-marca-suave/50' : ''
                }`}
              >
                <div className="flex items-start gap-3 2xl:hidden">
                  <input
                    type="checkbox"
                    checked={seleccionado}
                    onChange={() => alternarGasto(gasto.id)}
                    disabled={!esAbierto}
                    aria-label={
                      esAbierto
                        ? `Seleccionar gasto ${gasto.concepto}`
                        : `Gasto ${gasto.concepto} de caja cerrada, no se puede eliminar`
                    }
                    title={
                      esAbierto
                        ? 'Seleccionar gasto'
                        : 'No se puede eliminar: la caja está cerrada'
                    }
                    className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-marca disabled:cursor-not-allowed disabled:opacity-40"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="break-words text-sm font-medium text-tinta">{gasto.concepto}</p>
                      <p className="shrink-0 text-sm font-semibold tabular-nums text-tinta">
                        {formatearCOP(gasto.monto)}
                      </p>
                    </div>
                    {gasto.notas ? (
                      <p className="mt-0.5 break-words text-xs text-tinta-suave">{gasto.notas}</p>
                    ) : null}
                  </div>
                </div>

                <div className="hidden justify-center 2xl:flex">
                  <input
                    type="checkbox"
                    checked={seleccionado}
                    onChange={() => alternarGasto(gasto.id)}
                    disabled={!esAbierto}
                    aria-label={
                      esAbierto
                        ? `Seleccionar gasto ${gasto.concepto}`
                        : `Gasto ${gasto.concepto} de caja cerrada, no se puede eliminar`
                    }
                    title={
                      esAbierto
                        ? 'Seleccionar gasto'
                        : 'No se puede eliminar: la caja está cerrada'
                    }
                    className="h-4 w-4 cursor-pointer accent-marca disabled:cursor-not-allowed disabled:opacity-40"
                  />
                </div>

                <span className="hidden text-sm tabular-nums text-tinta 2xl:block">
                  {gasto.fechaTexto}
                </span>

                <div className="hidden min-w-0 2xl:block">
                  <p className="break-words text-sm font-medium text-tinta">{gasto.concepto}</p>
                  {gasto.notas ? (
                    <p className="mt-0.5 break-words text-xs text-tinta-suave">{gasto.notas}</p>
                  ) : null}
                </div>

                <span className="hidden 2xl:block">
                  <Badge variante="neutro" className="whitespace-nowrap">
                    {gasto.categoria}
                  </Badge>
                </span>

                <span className="hidden text-sm text-tinta 2xl:block">{metodo}</span>

                <span className="hidden 2xl:block">
                  <Badge variante={esAbierto ? 'exito' : 'peligro'}>
                    {esAbierto ? 'Abierta' : 'Cerrada'}
                  </Badge>
                </span>

                <span className="hidden text-right text-sm font-medium tabular-nums text-tinta 2xl:block">
                  {formatearCOP(gasto.monto)}
                </span>

                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 pl-7 text-xs text-tinta-suave 2xl:hidden">
                  <span className="tabular-nums">{gasto.fechaTexto}</span>
                  <Badge variante="neutro">{gasto.categoria}</Badge>
                  <span>{metodo}</span>
                  <Badge variante={esAbierto ? 'exito' : 'peligro'}>
                    {esAbierto ? 'Abierta' : 'Cerrada'}
                  </Badge>
                </div>
              </li>
            );
          })}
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
              {cargandoMas ? 'Cargando más gastos…' : 'Desplázate para cargar más gastos'}
            </span>
          )}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-tinta-suave">
          {seleccionadosAbiertos.length > 0
            ? `${seleccionadosAbiertos.length} ${
                seleccionadosAbiertos.length === 1 ? 'gasto seleccionado' : 'gastos seleccionados'
              } · ${formatearCOP(montoSeleccionado)}`
            : 'Solo se pueden eliminar gastos de la caja abierta.'}
        </p>
        <button
          type="button"
          onClick={abrirConfirmacion}
          disabled={seleccionadosAbiertos.length === 0}
          className="rounded-xl border border-peligro/25 bg-superficie px-3.5 py-2 text-sm font-medium text-peligro transition-colors hover:bg-peligro-suave disabled:cursor-not-allowed disabled:opacity-50"
        >
          Eliminar seleccionado
        </button>
      </div>

      <dialog
        ref={dialogoRef}
        aria-labelledby="titulo-eliminar-gastos"
        aria-describedby="descripcion-eliminar-gastos"
        onClick={(evento) => {
          if (evento.target === dialogoRef.current) cerrarDialogo();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-borde bg-superficie p-0 text-tinta shadow-2xl backdrop:bg-black/50"
      >
        <div className="p-5 sm:p-6">
          <h2 id="titulo-eliminar-gastos" className="text-lg font-semibold text-tinta">
            Eliminar gastos
          </h2>
          <p id="descripcion-eliminar-gastos" className="mt-2 text-sm text-tinta-suave">
            Se eliminarán{' '}
            <span className="font-semibold text-tinta">
              {seleccionadosAbiertos.length}{' '}
              {seleccionadosAbiertos.length === 1 ? 'gasto' : 'gastos'}
            </span>{' '}
            por{' '}
            <span className="font-semibold tabular-nums text-tinta">
              {formatearCOP(montoSeleccionado)}
            </span>
            . El dinero se sumará de nuevo al esperado de la caja abierta. Esta acción no se puede
            deshacer.
          </p>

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
              onClick={confirmarEliminacion}
              disabled={pendiente}
              className="rounded-xl border border-peligro/30 bg-peligro-suave px-4 py-2.5 text-sm font-medium text-peligro transition-colors hover:bg-peligro/15 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pendiente ? 'Eliminando…' : 'Eliminar gastos'}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
