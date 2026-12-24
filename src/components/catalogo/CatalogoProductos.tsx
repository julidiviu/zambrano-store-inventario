'use client';

import { useEffect, useRef, useState } from 'react';
import type {
  CategoriaProducto,
  CursorCatalogo,
  PaginaCatalogo,
  ProductoCatalogo,
} from '@/lib/productos';
import { EstadoVacio } from '@/components/ui/EstadoVacio';
import { FiltroCategorias } from './FiltroCategorias';
import { TarjetaProducto } from './TarjetaProducto';

type Props = {
  categorias: CategoriaProducto[];
  productosIniciales: ProductoCatalogo[];
  cursorInicial: CursorCatalogo | null;
  habilitado: boolean;
  mensajeDeshabilitado: string;
  onAgregar: (producto: ProductoCatalogo) => void;
  recarga: number;
};

export function CatalogoProductos({
  categorias,
  productosIniciales,
  cursorInicial,
  habilitado,
  mensajeDeshabilitado,
  onAgregar,
  recarga,
}: Props) {
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState<number | null>(null);
  const [textoBusqueda, setTextoBusqueda] = useState('');
  const [productos, setProductos] = useState<ProductoCatalogo[]>(productosIniciales);
  const [cursor, setCursor] = useState<CursorCatalogo | null>(cursorInicial);
  const [cargandoProductos, setCargandoProductos] = useState(false);
  const [errorProductos, setErrorProductos] = useState<string | null>(null);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [errorMas, setErrorMas] = useState<string | null>(null);
  const [reintento, setReintento] = useState(0);
  const primeraCargaProductos = useRef(true);
  const controlMasRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (primeraCargaProductos.current) {
      primeraCargaProductos.current = false;
      return;
    }

    const control = new AbortController();
    controlMasRef.current?.abort();
    const timer = setTimeout(() => {
      setCargandoProductos(true);
      setErrorProductos(null);
      setErrorMas(null);

      const params = new URLSearchParams();
      if (textoBusqueda.trim()) params.set('q', textoBusqueda.trim());
      if (categoriaSeleccionada !== null) {
        params.set('categoria', String(categoriaSeleccionada));
      }

      fetch(`/api/productos?${params.toString()}`, { signal: control.signal })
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
            setErrorProductos('No se pudieron cargar los productos.');
          }
        })
        .finally(() => {
          if (!control.signal.aborted) setCargandoProductos(false);
        });
    }, 250);

    return () => {
      clearTimeout(timer);
      control.abort();
      controlMasRef.current?.abort();
    };
  }, [textoBusqueda, categoriaSeleccionada, recarga, reintento]);

  async function cargarMas() {
    if (!cursor || cargandoMas) return;

    controlMasRef.current?.abort();
    const control = new AbortController();
    controlMasRef.current = control;
    setCargandoMas(true);
    setErrorMas(null);

    try {
      const params = new URLSearchParams();
      if (textoBusqueda.trim()) params.set('q', textoBusqueda.trim());
      if (categoriaSeleccionada !== null) {
        params.set('categoria', String(categoriaSeleccionada));
      }
      params.set('cursorNombre', cursor.nombre);
      params.set('cursorId', String(cursor.id));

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

  return (
    <section aria-label="Catálogo de productos" className="min-w-0">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative min-w-0 flex-1">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.7}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-tinta-suave"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={textoBusqueda}
            onChange={(evento) => setTextoBusqueda(evento.target.value)}
            placeholder="Buscar producto, código o escanear..."
            aria-label="Buscar producto, código o escanear"
            className="w-full rounded-xl border border-borde bg-superficie py-2.5 pl-9 pr-3 text-sm text-tinta outline-none transition-colors placeholder:text-tinta-suave/70 focus:border-marca"
          />
        </div>
        <FiltroCategorias
          categorias={categorias}
          seleccionada={categoriaSeleccionada}
          onSeleccionar={setCategoriaSeleccionada}
        />
      </div>

      {cargandoProductos ? (
        <p role="status" className="mt-4 text-xs text-tinta-suave">
          Cargando productos...
        </p>
      ) : null}

      {errorProductos ? (
        <div className="mt-4">
          <EstadoVacio>
            <p>{errorProductos}</p>
            <button
              type="button"
              onClick={() => setReintento((valor) => valor + 1)}
              className="mt-2 rounded-lg border border-borde bg-superficie px-3 py-1.5 text-xs font-medium text-tinta transition-colors hover:bg-fondo"
            >
              Reintentar
            </button>
          </EstadoVacio>
        </div>
      ) : !cargandoProductos && productos.length === 0 ? (
        <div className="mt-4">
          <EstadoVacio>No se encontraron productos con esos filtros.</EstadoVacio>
        </div>
      ) : (
        <>
          <div
            className={`mt-4 grid grid-cols-2 gap-3 transition-opacity sm:grid-cols-3 xl:grid-cols-4 ${
              cargandoProductos ? 'opacity-60' : ''
            }`}
          >
            {productos.map((producto) => (
              <TarjetaProducto
                key={producto.id}
                producto={producto}
                habilitada={habilitado}
                mensajeDeshabilitado={mensajeDeshabilitado}
                onAgregar={onAgregar}
              />
            ))}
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
        </>
      )}
    </section>
  );
}
