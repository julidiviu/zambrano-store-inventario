'use client';

import { useEffect, useRef, useState } from 'react';
import type { CursorCatalogo, PaginaCatalogo, ProductoCatalogo } from '@/lib/productos';
import { formatearCOP } from '@/lib/formato';
import { ETIQUETA_ESTADO_STOCK, estadoStock } from '@/lib/inventario';
import { Badge } from '@/components/ui/Badge';
import { EstadoVacio } from '@/components/ui/EstadoVacio';

function TarjetaDestacada({ producto }: { producto: ProductoCatalogo }) {
  const estado = estadoStock(producto.stock, producto.stockMinimo);

  return (
    <section
      aria-label="Producto seleccionado"
      className="rounded-2xl border border-borde bg-superficie p-4 shadow-[var(--sombra-card)] sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-fondo text-tinta-suave sm:h-20 sm:w-20">
            {producto.fotoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- fotos locales en public/uploads sin optimización remota
              <img
                src={producto.fotoUrl}
                alt={producto.nombre}
                className="h-full w-full object-cover"
              />
            ) : (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-7 w-7 opacity-60"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <circle cx="9" cy="10" r="1.5" />
                <path d="m4 18 5-4 4 3 3-2 4 4" />
              </svg>
            )}
          </div>
          <div className="min-w-0">
            <Badge variante="neutro">{producto.categoria}</Badge>
            <h2 className="mt-1.5 text-lg font-semibold leading-snug text-tinta sm:text-xl">
              {producto.nombre}
            </h2>
            <p className="mt-1 text-xs text-tinta-suave">Código: {producto.codigo}</p>
          </div>
        </div>

        <div className="flex shrink-0 flex-row items-center justify-between gap-3 sm:flex-col sm:items-end">
          <p className="text-3xl font-semibold tracking-tight tabular-nums text-marca sm:text-4xl">
            {formatearCOP(producto.precioVenta)}
          </p>
          <Badge
            variante={
              estado === 'AGOTADO' ? 'peligro' : estado === 'BAJO_MINIMO' ? 'alerta' : 'exito'
            }
          >
            {estado === 'AGOTADO'
              ? ETIQUETA_ESTADO_STOCK[estado]
              : estado === 'BAJO_MINIMO'
                ? `Stock bajo: ${producto.stock} (mín. ${producto.stockMinimo})`
                : `Stock: ${producto.stock}`}
          </Badge>
        </div>
      </div>
    </section>
  );
}

export function ConsultaPrecios() {
  const [textoBusqueda, setTextoBusqueda] = useState('');
  const [productos, setProductos] = useState<ProductoCatalogo[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cursor, setCursor] = useState<CursorCatalogo | null>(null);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [errorMas, setErrorMas] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [seleccionadoId, setSeleccionadoId] = useState<number | null>(null);
  const controlMasRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const termino = textoBusqueda.trim();
    if (!termino) return;

    const control = new AbortController();
    controlMasRef.current?.abort();
    const timer = setTimeout(() => {
      setCargando(true);
      setError(null);
      setErrorMas(null);

      fetch(`/api/productos?q=${encodeURIComponent(termino)}`, {
        signal: control.signal,
      })
        .then(async (respuesta) => {
          if (!respuesta.ok) throw new Error('Error al buscar productos');
          return (await respuesta.json()) as PaginaCatalogo;
        })
        .then((datos) => {
          if (!control.signal.aborted) {
            setProductos(datos.productos);
            setCursor(datos.siguienteCursor);
          }
        })
        .catch(() => {
          if (!control.signal.aborted) {
            setError('No se pudieron buscar los productos.');
          }
        })
        .finally(() => {
          if (!control.signal.aborted) setCargando(false);
        });
    }, 250);

    return () => {
      clearTimeout(timer);
      control.abort();
      controlMasRef.current?.abort();
    };
  }, [textoBusqueda, recarga]);

  async function cargarMas() {
    if (!cursor || cargandoMas) return;
    const termino = textoBusqueda.trim();
    if (!termino) return;

    controlMasRef.current?.abort();
    const control = new AbortController();
    controlMasRef.current = control;
    setCargandoMas(true);
    setErrorMas(null);

    try {
      const params = new URLSearchParams({
        q: termino,
        cursorNombre: cursor.nombre,
        cursorId: String(cursor.id),
      });
      const respuesta = await fetch(`/api/productos?${params.toString()}`, {
        signal: control.signal,
      });
      if (!respuesta.ok) throw new Error('Error al buscar productos');
      const datos = (await respuesta.json()) as PaginaCatalogo;
      if (control.signal.aborted) return;
      setProductos((previos) => [...previos, ...datos.productos]);
      setCursor(datos.siguienteCursor);
    } catch (error) {
      if ((error as { name?: string } | null)?.name !== 'AbortError') {
        setErrorMas('No se pudieron cargar más productos.');
      }
    } finally {
      if (controlMasRef.current === control) {
        controlMasRef.current = null;
        setCargandoMas(false);
      }
    }
  }

  function cambiarBusqueda(valor: string) {
    setTextoBusqueda(valor);
    setCursor(null);
    setErrorMas(null);
    if (!valor.trim()) {
      setProductos([]);
      setError(null);
      setCargando(false);
      setSeleccionadoId(null);
    } else {
      setCargando(true);
      setError(null);
    }
  }

  const seleccionado =
    productos.find((producto) => producto.id === seleccionadoId) ?? productos[0] ?? null;
  const hayBusqueda = textoBusqueda.trim() !== '';

  return (
    <div>
      <div className="relative">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-tinta-suave"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="search"
          value={textoBusqueda}
          onChange={(evento) => cambiarBusqueda(evento.target.value)}
          placeholder="Buscar producto o código..."
          aria-label="Buscar producto o código"
          autoComplete="off"
          className="w-full rounded-2xl border border-borde bg-superficie py-3.5 pl-11 pr-4 text-base text-tinta shadow-[var(--sombra-card)] outline-none transition-colors placeholder:text-tinta-suave/70 focus:border-marca"
        />
      </div>

      <div className="mt-5" aria-live="polite">
        {!hayBusqueda ? (
          <EstadoVacio>
            Escribe el nombre o el código de un producto para consultar su precio.
          </EstadoVacio>
        ) : error ? (
          <EstadoVacio>
            <p>{error}</p>
            <button
              type="button"
              onClick={() => setRecarga((valor) => valor + 1)}
              className="mt-2 rounded-lg border border-borde bg-superficie px-3 py-1.5 text-xs font-medium text-tinta transition-colors hover:bg-fondo"
            >
              Reintentar
            </button>
          </EstadoVacio>
        ) : (
          <>
            {cargando ? (
              <p role="status" className="mb-3 text-xs text-tinta-suave">
                Buscando productos...
              </p>
            ) : null}

            {!cargando && productos.length === 0 ? (
              <EstadoVacio>
                No se encontraron productos que coincidan con “{textoBusqueda.trim()}”.
              </EstadoVacio>
            ) : null}

            {productos.length > 0 ? (
              <div className={cargando ? 'opacity-60 transition-opacity' : ''}>
                {seleccionado ? <TarjetaDestacada producto={seleccionado} /> : null}

                <div className="mt-5 overflow-hidden rounded-2xl border border-borde bg-superficie shadow-[var(--sombra-card)]">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] border-collapse text-left">
                      <thead>
                        <tr className="border-b border-borde bg-fondo/60 text-[11px] font-medium uppercase tracking-wide text-tinta-suave">
                          <th scope="col" className="px-4 py-3">
                            Coincidencias ({productos.length})
                          </th>
                          <th scope="col" className="px-4 py-3">
                            Categoría
                          </th>
                          <th scope="col" className="px-4 py-3">
                            Código
                          </th>
                          <th scope="col" className="px-4 py-3 text-right">
                            Precio
                          </th>
                          <th scope="col" className="px-4 py-3 text-center">
                            Stock
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-borde/70">
                        {productos.map((producto) => {
                          const esSeleccionado = seleccionado?.id === producto.id;
                          const estado = estadoStock(producto.stock, producto.stockMinimo);
                          return (
                            <tr
                              key={producto.id}
                              onClick={() => setSeleccionadoId(producto.id)}
                              className={`cursor-pointer transition-colors ${
                                esSeleccionado ? 'bg-marca-suave/60' : 'hover:bg-fondo/70'
                              }`}
                            >
                              <th scope="row" className="px-4 py-3 text-left font-normal">
                                <button
                                  type="button"
                                  onClick={(evento) => {
                                    evento.stopPropagation();
                                    setSeleccionadoId(producto.id);
                                  }}
                                  aria-pressed={esSeleccionado}
                                  className="text-left text-sm font-medium text-tinta transition-colors hover:text-marca"
                                >
                                  {producto.nombre}
                                </button>
                              </th>
                              <td className="px-4 py-3 text-xs text-tinta-suave">
                                {producto.categoria}
                              </td>
                              <td className="px-4 py-3 text-xs tabular-nums text-tinta-suave">
                                {producto.codigo}
                              </td>
                              <td className="px-4 py-3 text-right text-sm tabular-nums text-tinta">
                                {formatearCOP(producto.precioVenta)}
                              </td>
                              <td className="px-4 py-3 text-center">
                                <Badge
                                  variante={
                                    estado === 'AGOTADO'
                                      ? 'peligro'
                                      : estado === 'BAJO_MINIMO'
                                        ? 'alerta'
                                        : 'exito'
                                  }
                                >
                                  {estado === 'AGOTADO'
                                    ? ETIQUETA_ESTADO_STOCK[estado]
                                    : producto.stock}
                                </Badge>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {cursor ? (
                  <div className="mt-4 flex flex-col items-center gap-2">
                    {errorMas ? (
                      <p role="alert" className="text-sm text-peligro">
                        {errorMas}
                      </p>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void cargarMas()}
                      disabled={cargandoMas}
                      className="rounded-xl border border-borde bg-superficie px-4 py-2 text-sm font-medium text-tinta transition-colors hover:bg-fondo disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {cargandoMas
                        ? 'Cargando más productos…'
                        : errorMas
                          ? 'Reintentar'
                          : 'Cargar más productos'}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
