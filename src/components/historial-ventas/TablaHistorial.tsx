'use client';

import { useEffect, useRef, useState } from 'react';
import { EstadoVacio } from '@/components/ui/EstadoVacio';
import { formatearCOP } from '@/lib/formato';
import { TAMANO_LOTE_HISTORIAL } from '@/lib/historial';
import {
  type CursorHistorialVentas,
  type FiltroHistorialVentas,
  type RespuestaHistorialVentas,
  type VentaHistorial,
} from '@/lib/historial-ventas';
import { METODOS_PAGO_UI } from '@/lib/pagos';

const COLUMNAS =
  'xl:grid xl:grid-cols-[32px_minmax(112px,1fr)_minmax(72px,0.62fr)_minmax(120px,1.15fr)_minmax(76px,0.65fr)_minmax(88px,0.78fr)_minmax(88px,0.72fr)_minmax(100px,0.8fr)] xl:items-center xl:gap-x-3';

function etiquetaMetodo(valor: string) {
  return METODOS_PAGO_UI.find((metodo) => metodo.valor === valor)?.etiqueta ?? valor;
}

function textoArticulos(cantidad: number) {
  return `${cantidad} ${cantidad === 1 ? 'artículo' : 'artículos'}`;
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

export function TablaHistorial({
  filtro,
  ventasIniciales,
  cursorInicial,
  mensajeVacio,
}: {
  filtro: FiltroHistorialVentas;
  ventasIniciales: VentaHistorial[];
  cursorInicial: CursorHistorialVentas | null;
  mensajeVacio: string;
}) {
  const [ventas, setVentas] = useState(ventasIniciales);
  const [cursor, setCursor] = useState(cursorInicial);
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
      const parametros = new URLSearchParams();
      if (filtro.modo === 'cedula') {
        parametros.set('cedula', filtro.cedula);
      } else {
        parametros.set('desde', filtro.desde);
        parametros.set('hasta', filtro.hasta);
      }
      parametros.set('cursorFecha', cursor.fecha);
      parametros.set('cursorId', String(cursor.id));

      const respuesta = await fetch(`/api/historial-ventas?${parametros.toString()}`);
      const datos = (await respuesta.json()) as RespuestaHistorialVentas | { error?: string };

      if (!respuesta.ok || !('ventas' in datos) || !Array.isArray(datos.ventas)) {
        throw new Error('No se pudieron cargar más ventas.');
      }

      setVentas((previas) => [...previas, ...datos.ventas]);
      setCursor(datos.siguienteCursor);
    } catch {
      setError('No se pudieron cargar más ventas. Intenta de nuevo.');
    } finally {
      cargandoRef.current = false;
      setCargando(false);
    }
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

  if (ventas.length === 0) {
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
          <span>Artículos</span>
          <span>Método</span>
          <span className="text-right">Descuento</span>
          <span className="text-right">Total</span>
        </div>

        <ul className="divide-y divide-borde/70">
          {ventas.map((venta) => {
            const metodo = etiquetaMetodo(venta.metodoPago);

            return (
              <li key={venta.id}>
                <details className="group">
                  <summary
                    className={`flex cursor-pointer list-none flex-col px-4 py-4 outline-none transition-colors hover:bg-fondo/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-marca group-open:bg-fondo/40 xl:py-3.5 [&::-webkit-details-marker]:hidden ${COLUMNAS}`}
                  >
                    <span className="flex items-start gap-3 xl:hidden">
                      <IconoDesplegar />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="text-sm font-medium tabular-nums text-tinta">
                            {venta.fechaTexto}
                          </span>
                          <span className="shrink-0 text-sm font-semibold tabular-nums text-tinta">
                            {formatearCOP(venta.total)}
                          </span>
                        </span>
                        <span className="mt-0.5 block truncate text-sm text-tinta">
                          {venta.clienteNombre ?? 'Sin nombre'}
                        </span>
                        <span className="mt-1 block text-xs text-tinta-suave">
                          {venta.numeroDocumento} · {textoArticulos(venta.articulos)} · {metodo}
                          {venta.descuento > 0 ? ` · Desc. ${formatearCOP(venta.descuento)}` : ''}
                        </span>
                      </span>
                    </span>

                    <span className="hidden xl:flex xl:justify-center">
                      <IconoDesplegar />
                    </span>
                    <span className="hidden whitespace-nowrap text-sm tabular-nums text-tinta xl:block">
                      {venta.fechaTexto}
                    </span>
                    <span className="hidden whitespace-nowrap text-sm font-medium text-tinta xl:block">
                      {venta.numeroDocumento}
                    </span>
                    <span className="hidden min-w-0 break-words text-sm text-tinta xl:block">
                      {venta.clienteNombre ?? 'Sin nombre'}
                    </span>
                    <span className="hidden whitespace-nowrap text-sm tabular-nums text-tinta xl:block">
                      {textoArticulos(venta.articulos)}
                    </span>
                    <span className="hidden text-sm text-tinta xl:block">{metodo}</span>
                    <span className="hidden text-right text-sm tabular-nums text-tinta xl:block">
                      {venta.descuento > 0 ? formatearCOP(venta.descuento) : '—'}
                    </span>
                    <span className="hidden text-right text-sm font-semibold tabular-nums text-tinta xl:block">
                      {formatearCOP(venta.total)}
                    </span>
                  </summary>

                  <div className="border-t border-borde/70 bg-fondo/40 px-4 py-4">
                    {venta.clienteCedula || venta.clienteTelefono ? (
                      <p className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-tinta-suave">
                        {venta.clienteCedula ? (
                          <span>
                            Cédula:{' '}
                            <span className="font-medium text-tinta">{venta.clienteCedula}</span>
                          </span>
                        ) : null}
                        {venta.clienteTelefono ? (
                          <span>
                            Teléfono:{' '}
                            <span className="font-medium text-tinta">
                              {venta.clienteTelefono}
                            </span>
                          </span>
                        ) : null}
                      </p>
                    ) : null}

                    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-start">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-tinta-suave">
                          Productos
                        </p>
                        <ul className="mt-2 divide-y divide-borde/70 rounded-xl border border-borde bg-superficie px-3">
                          {venta.productos.map((producto) => (
                            <li
                              key={producto.productoId}
                              className="flex items-center justify-between gap-3 py-2.5"
                            >
                              <div className="min-w-0">
                                <p className="break-words text-sm font-medium text-tinta">
                                  {producto.nombre}
                                </p>
                                <p className="text-xs text-tinta-suave">
                                  {producto.codigo} · {producto.categoria}
                                </p>
                              </div>
                              <div className="shrink-0 text-right">
                                <p className="text-sm font-medium tabular-nums text-tinta">
                                  {formatearCOP(producto.subtotal)}
                                </p>
                                <p className="text-xs tabular-nums text-tinta-suave">
                                  {producto.cantidad} × {formatearCOP(producto.precioUnitario)}
                                </p>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-tinta-suave">
                          Resumen
                        </p>
                        <dl className="mt-2 rounded-xl border border-borde bg-superficie px-3 text-sm">
                          <div className="flex justify-between gap-3 py-2">
                            <dt className="text-tinta-suave">Subtotal</dt>
                            <dd className="tabular-nums text-tinta">
                              {formatearCOP(venta.subtotal)}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3 border-t border-borde/70 py-2">
                            <dt className="text-tinta-suave">Descuento</dt>
                            <dd className="tabular-nums text-tinta">
                              {venta.descuento > 0 ? formatearCOP(venta.descuento) : '—'}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-3 border-t border-borde/70 py-2">
                            <dt className="text-tinta-suave">Método de pago</dt>
                            <dd className="text-tinta">{metodo}</dd>
                          </div>
                          <div className="flex justify-between gap-3 border-t border-borde/70 py-2 font-semibold">
                            <dt className="text-tinta">Total</dt>
                            <dd className="tabular-nums text-tinta">{formatearCOP(venta.total)}</dd>
                          </div>
                        </dl>
                      </div>
                    </div>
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
              {cargando ? 'Cargando más ventas…' : 'Desplázate para cargar más ventas'}
            </span>
          )}
        </div>
      ) : ventas.length > TAMANO_LOTE_HISTORIAL ? (
        <p className="mt-4 text-center text-xs text-tinta-suave">
          Fin del historial · {ventas.length} ventas
        </p>
      ) : null}
    </>
  );
}
