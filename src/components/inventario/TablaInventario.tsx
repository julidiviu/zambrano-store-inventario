'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { cambiarActivoProducto } from '@/app/inventario/actions';
import { Badge } from '@/components/ui/Badge';
import { EstadoVacio } from '@/components/ui/EstadoVacio';
import {
  ETIQUETA_ESTADO_STOCK,
  estadoStock,
  type CursorInventario,
  type FiltroEstadoInventario,
  type PaginaInventario,
  type ProductoInventario,
} from '@/lib/inventario';
import { formatearCOP } from '@/lib/formato';
import type { CategoriaProducto } from '@/lib/productos';
import type { ProveedorOpcion } from '@/lib/proveedores';
import { ModalProducto } from './ModalProducto';

function parametrosPagina(
  filtro: { texto: string; categoriaId?: number; estado: FiltroEstadoInventario },
  cursor: CursorInventario | null,
) {
  const params = new URLSearchParams();
  if (filtro.texto) params.set('q', filtro.texto);
  if (filtro.categoriaId !== undefined) params.set('categoria', String(filtro.categoriaId));
  if (filtro.estado) params.set('estado', filtro.estado);
  if (cursor) {
    params.set('cursorNombre', cursor.nombre);
    params.set('cursorId', String(cursor.id));
  }
  return params;
}

async function solicitarPagina(
  filtro: { texto: string; categoriaId?: number; estado: FiltroEstadoInventario },
  cursor: CursorInventario | null,
) {
  const respuesta = await fetch(`/api/inventario?${parametrosPagina(filtro, cursor).toString()}`);
  const datos = (await respuesta.json()) as PaginaInventario | { error?: string };
  if (!respuesta.ok || !('productos' in datos) || !Array.isArray(datos.productos)) {
    throw new Error('No se pudieron cargar los productos.');
  }
  return datos;
}

const COLUMNAS =
  'xl:grid xl:grid-cols-[44px_minmax(74px,0.65fr)_minmax(130px,1.8fr)_minmax(96px,1fr)_minmax(80px,0.75fr)_minmax(92px,0.85fr)_44px_40px_minmax(86px,0.9fr)_112px] xl:items-center xl:gap-x-3';

function IconoFoto() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 opacity-60"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="9" cy="10" r="1.5" />
      <path d="m4 18 5-4 4 3 3-2 4 4" />
    </svg>
  );
}

export function TablaInventario({
  filtro,
  filasIniciales,
  cursorInicial,
  categorias,
  proveedores,
}: {
  filtro: { texto: string; categoriaId?: number; estado: FiltroEstadoInventario };
  filasIniciales: ProductoInventario[];
  cursorInicial: CursorInventario | null;
  categorias: CategoriaProducto[];
  proveedores: ProveedorOpcion[];
}) {
  const router = useRouter();
  const [productos, setProductos] = useState(filasIniciales);
  const [cursor, setCursor] = useState(cursorInicial);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [productoEditando, setProductoEditando] = useState<ProductoInventario | null>(null);
  const [productoDesactivar, setProductoDesactivar] = useState<ProductoInventario | null>(null);
  const [errorGlobal, setErrorGlobal] = useState<string | null>(null);
  const [errorDialogo, setErrorDialogo] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const cargandoRef = useRef(false);
  const centinelaRef = useRef<HTMLDivElement>(null);

  const [inicialesPrevias, setInicialesPrevias] = useState(filasIniciales);
  if (inicialesPrevias !== filasIniciales) {
    setInicialesPrevias(filasIniciales);
    setProductos(filasIniciales);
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
      setProductos((previos) => [...previos, ...datos.productos]);
      setCursor(datos.siguienteCursor);
    } catch {
      setErrorCarga('No se pudieron cargar más productos. Intenta de nuevo.');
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
    if (productoDesactivar && dialogo && !dialogo.open) dialogo.showModal();
  }, [productoDesactivar]);

  function abrirDesactivar(producto: ProductoInventario) {
    setErrorGlobal(null);
    setErrorDialogo(null);
    setProductoDesactivar(producto);
  }

  function cerrarDialogo() {
    if (!pendiente) {
      dialogoRef.current?.close();
      setProductoDesactivar(null);
      setErrorDialogo(null);
    }
  }

  function confirmarDesactivar() {
    if (!productoDesactivar || pendiente) return;
    const producto = productoDesactivar;
    setErrorDialogo(null);
    startTransition(async () => {
      const resultado = await cambiarActivoProducto({ id: producto.id, activo: false });
      if (!resultado.ok) {
        setErrorDialogo(resultado.error ?? 'No se pudo desactivar el producto.');
        return;
      }
      dialogoRef.current?.close();
      setProductoDesactivar(null);
      router.refresh();
    });
  }

  function reactivar(producto: ProductoInventario) {
    if (pendiente) return;
    setErrorGlobal(null);
    startTransition(async () => {
      const resultado = await cambiarActivoProducto({ id: producto.id, activo: true });
      if (!resultado.ok) {
        setErrorGlobal(resultado.error ?? 'No se pudo reactivar el producto.');
        return;
      }
      router.refresh();
    });
  }

  if (productos.length === 0) {
    return (
      <div className="rounded-2xl border border-borde bg-superficie p-4 shadow-[var(--sombra-card)]">
        <EstadoVacio>No hay productos que coincidan con los filtros seleccionados.</EstadoVacio>
      </div>
    );
  }

  function acciones(producto: ProductoInventario) {
    return (
      <>
        <button
          type="button"
          onClick={() => setProductoEditando(producto)}
          aria-label={`Editar ${producto.nombre}`}
          title="Editar producto"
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
        {producto.activo ? (
          <button
            type="button"
            onClick={() => abrirDesactivar(producto)}
            disabled={pendiente}
            aria-label={`Desactivar ${producto.nombre}`}
            title="Desactivar producto"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-borde bg-superficie text-tinta-suave transition-colors hover:border-peligro/30 hover:bg-peligro-suave hover:text-peligro disabled:cursor-not-allowed disabled:opacity-60"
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
              <path d="M4 7h16" />
              <path d="M9 7V4h6v3" />
              <path d="M6 7l1 13h10l1-13" />
              <path d="M10 11v5M14 11v5" />
            </svg>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => reactivar(producto)}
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
          <span>Foto</span>
          <span>Código</span>
          <span>Nombre</span>
          <span>Categoría</span>
          <span className="text-right">Costo</span>
          <span className="text-right">Precio venta</span>
          <span className="text-right">Stock</span>
          <span className="text-right">Mín.</span>
          <span className="text-center">Estado</span>
          <span className="text-right">Acciones</span>
        </div>

        <ul className="divide-y divide-borde/70">
          {productos.map((producto) => {
            const estado = estadoStock(producto.stock, producto.stockMinimo);
            const varianteEstado = !producto.activo
              ? 'neutro'
              : estado === 'AGOTADO'
                ? 'peligro'
                : estado === 'BAJO_MINIMO'
                  ? 'alerta'
                  : 'exito';
            const etiquetaEstado = producto.activo ? ETIQUETA_ESTADO_STOCK[estado] : 'Inactivo';

            return (
              <li
                key={producto.id}
                className={`px-4 py-4 transition-colors xl:py-3 ${COLUMNAS} ${
                  producto.activo ? '' : 'opacity-80'
                }`}
              >
                <div className="flex gap-3 xl:hidden">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-fondo text-tinta-suave">
                    {producto.fotoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- fotos locales en public/uploads sin optimización remota
                      <img
                        src={producto.fotoUrl}
                        alt={producto.nombre}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <IconoFoto />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="break-words text-sm font-medium text-tinta">
                          {producto.nombre}
                        </p>
                        <p className="mt-0.5 text-xs text-tinta-suave">
                          {producto.codigo} · {producto.categoria}
                        </p>
                      </div>
                      <Badge variante={varianteEstado} className="shrink-0 whitespace-nowrap">
                        {etiquetaEstado}
                      </Badge>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-tinta-suave">
                      <span>
                        Costo <span className="tabular-nums text-tinta">{formatearCOP(producto.costo)}</span>
                      </span>
                      <span>
                        Precio{' '}
                        <span className="font-medium tabular-nums text-tinta">
                          {formatearCOP(producto.precioVenta)}
                        </span>
                      </span>
                      <span>
                        Stock <span className="tabular-nums text-tinta">{producto.stock}</span>
                      </span>
                      <span>
                        Mín. <span className="tabular-nums text-tinta">{producto.stockMinimo}</span>
                      </span>
                    </div>
                    <div className="mt-2.5 flex items-center justify-end gap-1.5">
                      {acciones(producto)}
                    </div>
                  </div>
                </div>

                <span className="hidden xl:flex">
                  <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg bg-fondo text-tinta-suave">
                    {producto.fotoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- fotos locales en public/uploads sin optimización remota
                      <img
                        src={producto.fotoUrl}
                        alt={producto.nombre}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <IconoFoto />
                    )}
                  </span>
                </span>

                <span className="hidden break-words text-xs tabular-nums text-tinta-suave xl:block">
                  {producto.codigo}
                </span>

                <span className="hidden break-words text-sm font-medium text-tinta xl:block">
                  {producto.nombre}
                </span>

                <span className="hidden break-words text-sm text-tinta-suave xl:block">
                  {producto.categoria}
                </span>

                <span className="hidden text-right text-sm tabular-nums text-tinta-suave xl:block">
                  {formatearCOP(producto.costo)}
                </span>

                <span className="hidden text-right text-sm font-medium tabular-nums text-tinta xl:block">
                  {formatearCOP(producto.precioVenta)}
                </span>

                <span className="hidden text-right text-sm font-medium tabular-nums text-tinta xl:block">
                  {producto.stock}
                </span>

                <span className="hidden text-right text-sm tabular-nums text-tinta-suave xl:block">
                  {producto.stockMinimo}
                </span>

                <span className="hidden justify-center xl:flex">
                  <Badge variante={varianteEstado} className="whitespace-nowrap">
                    {etiquetaEstado}
                  </Badge>
                </span>

                <span className="hidden items-center justify-end gap-1.5 xl:flex">
                  {acciones(producto)}
                </span>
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
              {cargandoMas
                ? 'Cargando más productos…'
                : 'Desplázate para cargar más productos'}
            </span>
          )}
        </div>
      ) : null}

      <dialog
        ref={dialogoRef}
        aria-labelledby="titulo-desactivar-producto"
        aria-describedby="descripcion-desactivar-producto"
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
          <h2 id="titulo-desactivar-producto" className="text-lg font-semibold text-tinta">
            Desactivar producto
          </h2>
          <p id="descripcion-desactivar-producto" className="mt-2 text-sm text-tinta-suave">
            <span className="font-semibold text-tinta">{productoDesactivar?.nombre}</span> dejará
            de aparecer en Nueva venta, Separados y Consulta de precios. Su historial se conserva y
            podrás recuperarlo desde el filtro «Inactivos».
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
              onClick={confirmarDesactivar}
              disabled={pendiente}
              className="rounded-xl border border-peligro/30 bg-peligro-suave px-4 py-2.5 text-sm font-medium text-peligro transition-colors hover:bg-peligro/15 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pendiente ? 'Desactivando…' : 'Desactivar producto'}
            </button>
          </div>
        </div>
      </dialog>

      {productoEditando ? (
        <ModalProducto
          modo="editar"
          producto={productoEditando}
          categorias={categorias}
          proveedores={proveedores}
          onClose={() => setProductoEditando(null)}
          onGuardado={() => {
            setProductoEditando(null);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}
