'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { EstadoVacio } from '@/components/ui/EstadoVacio';
import { formatearCOP } from '@/lib/formato';
import { TAMANO_LOTE_HISTORIAL } from '@/lib/historial';
import type {
  CursorHistorialSeparados,
  FiltroHistorialSeparados,
  RespuestaHistorialSeparados,
  SeparadoHistorial,
} from '@/lib/historial-separados';
import { DetalleSeparado } from './DetalleSeparado';
import { EstadoSeparadoBadge } from './EstadoSeparadoBadge';

const COLUMNAS =
  'xl:grid xl:grid-cols-[32px_minmax(86px,0.9fr)_minmax(74px,0.68fr)_minmax(100px,1.02fr)_minmax(104px,1.05fr)_minmax(74px,0.72fr)_minmax(74px,0.72fr)_minmax(74px,0.72fr)_minmax(86px,0.82fr)_minmax(78px,0.74fr)] 2xl:grid-cols-[32px_minmax(112px,1fr)_minmax(92px,0.7fr)_minmax(132px,1.1fr)_minmax(144px,1.2fr)_minmax(90px,0.74fr)_minmax(90px,0.74fr)_minmax(90px,0.74fr)_minmax(108px,0.86fr)_minmax(96px,0.76fr)] xl:items-center xl:gap-x-3';

function textoArticulos(cantidad: number) {
  return `${cantidad} ${cantidad === 1 ? 'artículo' : 'artículos'}`;
}

function resumenProductos(separado: SeparadoHistorial) {
  if (separado.productos.length === 0) return 'Sin productos';
  const primero = separado.productos[0].nombre;
  const restantes = separado.productos.length - 1;
  return restantes > 0 ? `${primero} +${restantes}` : primero;
}

function nombresProductos(separado: SeparadoHistorial) {
  return separado.productos.map((producto) => producto.nombre).join(', ');
}

function IconoDesplegar() {
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-borde bg-fondo text-tinta-suave transition-colors group-hover:border-marca/30 group-hover:text-marca group-open:border-marca/30 group-open:text-marca">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-3.5 w-3.5 transition-transform duration-200 group-open:rotate-90"
        aria-hidden="true"
      >
        <path d="m9 6 6 6-6 6" />
      </svg>
    </span>
  );
}

function parametrosPagina(
  filtro: FiltroHistorialSeparados,
  cursor: CursorHistorialSeparados | null,
) {
  const parametros = new URLSearchParams();
  if (filtro.modo === 'cliente') {
    parametros.set('q', filtro.q);
  } else {
    parametros.set('desde', filtro.desde);
    parametros.set('hasta', filtro.hasta);
  }
  if (filtro.estado) parametros.set('estado', filtro.estado);
  if (cursor) {
    parametros.set('cursorFecha', cursor.fecha);
    parametros.set('cursorId', String(cursor.id));
  }
  return parametros;
}

async function solicitarPagina(
  filtro: FiltroHistorialSeparados,
  cursor: CursorHistorialSeparados | null,
) {
  const parametros = parametrosPagina(filtro, cursor);
  const respuesta = await fetch(`/api/historial-separados?${parametros.toString()}`);
  const datos = (await respuesta.json()) as RespuestaHistorialSeparados | { error?: string };

  if (!respuesta.ok || !('separados' in datos) || !Array.isArray(datos.separados)) {
    throw new Error('No se pudieron cargar los separados.');
  }
  return datos;
}

export function TablaSeparados({
  filtro,
  separadosIniciales,
  cursorInicial,
  mensajeVacio,
  cajaAbierta,
}: {
  filtro: FiltroHistorialSeparados;
  separadosIniciales: SeparadoHistorial[];
  cursorInicial: CursorHistorialSeparados | null;
  mensajeVacio: string;
  cajaAbierta: boolean;
}) {
  const router = useRouter();
  const [separados, setSeparados] = useState(separadosIniciales);
  const [cursor, setCursor] = useState(cursorInicial);
  const [exitos, setExitos] = useState<Record<number, string>>({});
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cargandoRef = useRef(false);
  const centinelaRef = useRef<HTMLDivElement>(null);

  async function cargarMas() {
    if (!cursor || cargandoRef.current) return;

    cargandoRef.current = true;
    setCargando(true);
    setError(null);

    try {
      const datos = await solicitarPagina(filtro, cursor);
      setSeparados((previos) => [...previos, ...datos.separados]);
      setCursor(datos.siguienteCursor);
    } catch {
      setError('No se pudieron cargar más separados. Intenta de nuevo.');
    } finally {
      cargandoRef.current = false;
      setCargando(false);
    }
  }

  async function recargarPaginaInicial() {
    if (cargandoRef.current) return;

    cargandoRef.current = true;
    try {
      const datos = await solicitarPagina(filtro, null);
      setSeparados(datos.separados);
      setCursor(datos.siguienteCursor);
      setError(null);
    } catch {
      // La fila ya se actualizó localmente; la lista se corrige al recargar la página.
    } finally {
      cargandoRef.current = false;
    }
  }

  function alActualizar(actualizado: SeparadoHistorial, mensaje: string) {
    setExitos((previos) => ({ ...previos, [actualizado.id]: mensaje }));
    const dejaDeCumplirFiltro =
      filtro.estado !== null && actualizado.estado !== filtro.estado;

    if (dejaDeCumplirFiltro) {
      setSeparados((previos) => previos.filter((separado) => separado.id !== actualizado.id));
      void recargarPaginaInicial();
    } else {
      setSeparados((previos) =>
        previos.map((separado) => (separado.id === actualizado.id ? actualizado : separado)),
      );
    }

    router.refresh();
  }

  useEffect(() => {
    if (!cursor || error) return;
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
  }, [cursor, error, filtro]);

  if (separados.length === 0) {
    return (
      <div className="rounded-2xl border border-borde bg-superficie p-4 shadow-[var(--sombra-card)]">
        <EstadoVacio>{mensajeVacio}</EstadoVacio>
      </div>
    );
  }

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-borde bg-superficie shadow-[var(--sombra-card)]">
        <div
          className={`hidden border-b border-borde/70 bg-fondo/60 px-4 py-2.5 text-xs font-medium text-tinta-suave ${COLUMNAS}`}
        >
          <span aria-hidden="true" />
          <span>Fecha</span>
          <span>Factura</span>
          <span>Cliente</span>
          <span>Productos</span>
          <span className="text-right">Total</span>
          <span className="text-right">Abonado</span>
          <span className="text-right">Saldo</span>
          <span>Vence</span>
          <span>Estado</span>
        </div>

        <ul className="divide-y divide-borde/70">
          {separados.map((separado) => {
            const anulado = separado.estado === 'ANULADO';
            const saldoTexto = anulado ? '—' : formatearCOP(separado.saldoPendiente);

            return (
              <li key={separado.id}>
                <details className="group">
                  <summary
                    className={`flex cursor-pointer list-none flex-col px-4 py-4 outline-none transition-colors hover:bg-fondo/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-marca group-open:bg-fondo/40 xl:py-3.5 [&::-webkit-details-marker]:hidden ${COLUMNAS}`}
                  >
                    <span className="flex items-start gap-3 xl:hidden">
                      <IconoDesplegar />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-3">
                          <span className="min-w-0">
                            <span className="block break-words text-sm font-medium text-tinta">
                              {separado.clienteNombre ?? 'Sin nombre'}
                            </span>
                            <span className="mt-0.5 block text-xs text-tinta-suave">
                              {separado.numeroDocumento} · {separado.fechaCreacionTexto} ·{' '}
                              {textoArticulos(separado.articulos)}
                            </span>
                          </span>
                          <span className="flex shrink-0 flex-col items-end gap-1">
                            <EstadoSeparadoBadge estado={separado.estado} />
                            <span
                              className={`text-sm font-semibold tabular-nums ${
                                anulado
                                  ? 'text-tinta-suave'
                                  : separado.saldoPendiente > 0
                                    ? 'text-alerta'
                                    : 'text-tinta'
                              }`}
                            >
                              {saldoTexto}
                            </span>
                          </span>
                        </span>
                        <span className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-tinta-suave">
                          <span>
                            Total:{' '}
                            <span className="tabular-nums text-tinta">
                              {formatearCOP(separado.total)}
                            </span>
                          </span>
                          <span>
                            Abonado:{' '}
                            <span className="tabular-nums text-tinta">
                              {formatearCOP(separado.abonado)}
                            </span>
                          </span>
                          {anulado ? (
                            <span>Vence: — · anulado</span>
                          ) : (
                            <span>
                              Vence: {separado.fechaVencimientoTexto} ·{' '}
                              {separado.vencimientoDetalle}
                            </span>
                          )}
                        </span>
                      </span>
                    </span>

                    <span className="hidden xl:flex xl:justify-center">
                      <IconoDesplegar />
                    </span>
                    <span className="hidden whitespace-nowrap text-xs tabular-nums text-tinta xl:block 2xl:text-sm">
                      {separado.fechaCreacionTexto}
                    </span>
                    <span className="hidden whitespace-nowrap text-xs font-medium text-tinta xl:block 2xl:text-sm">
                      {separado.numeroDocumento}
                    </span>
                    <span className="hidden min-w-0 break-words text-xs text-tinta xl:block 2xl:text-sm">
                      {separado.clienteNombre ?? 'Sin nombre'}
                    </span>
                    <span
                      className="hidden min-w-0 text-xs text-tinta xl:block 2xl:text-sm"
                      title={nombresProductos(separado)}
                    >
                      <span className="line-clamp-2">{resumenProductos(separado)}</span>
                    </span>
                    <span className="hidden whitespace-nowrap text-right text-xs tabular-nums text-tinta xl:block 2xl:text-sm">
                      {formatearCOP(separado.total)}
                    </span>
                    <span className="hidden whitespace-nowrap text-right text-xs tabular-nums text-tinta xl:block 2xl:text-sm">
                      {formatearCOP(separado.abonado)}
                    </span>
                    <span
                      className={`hidden whitespace-nowrap text-right text-xs font-semibold tabular-nums xl:block 2xl:text-sm ${
                        anulado
                          ? 'text-tinta-suave'
                          : separado.saldoPendiente > 0
                            ? 'text-alerta'
                            : 'text-tinta'
                      }`}
                    >
                      {saldoTexto}
                    </span>
                    <span className="hidden text-xs xl:block 2xl:text-sm">
                      <span className="block whitespace-nowrap tabular-nums text-tinta">
                        {anulado ? '—' : separado.fechaVencimientoTexto}
                      </span>
                      <span className="block text-[11px] text-tinta-suave">
                        {separado.vencimientoDetalle}
                      </span>
                    </span>
                    <span className="hidden xl:block">
                      <EstadoSeparadoBadge estado={separado.estado} />
                    </span>
                  </summary>

                  <div className="border-t border-borde/70 bg-fondo/40 px-4 py-4">
                    <DetalleSeparado
                      separado={separado}
                      cajaAbierta={cajaAbierta}
                      mensajeExito={exitos[separado.id]}
                      onActualizado={alActualizar}
                    />
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      </div>

      {cursor ? (
        <div ref={centinelaRef} className="mt-4 flex min-h-10 items-center justify-center">
          {error ? (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <p role="alert" className="text-sm text-peligro">
                {error}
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
              {cargando
                ? 'Cargando más separados…'
                : 'Desplázate para cargar más separados'}
            </span>
          )}
        </div>
      ) : separados.length > TAMANO_LOTE_HISTORIAL ? (
        <p className="mt-4 text-center text-xs text-tinta-suave">
          Fin del historial · {separados.length}{' '}
          {separados.length === 1 ? 'separado' : 'separados'}
        </p>
      ) : null}
    </>
  );
}
