import type { ProductoCatalogo } from '@/lib/productos';
import { formatearCOP } from '@/lib/formato';
import { EstadoVacio } from '@/components/ui/EstadoVacio';

export type ItemCarrito = {
  producto: ProductoCatalogo;
  cantidad: number;
};

type Props = {
  items: ItemCarrito[];
  habilitado: boolean;
  onCambiarCantidad: (id: number, delta: number) => void;
};

export function ListaCarrito({ items, habilitado, onCambiarCantidad }: Props) {
  if (items.length === 0) {
    return (
      <div className="mt-4">
        <EstadoVacio>
          El carrito está vacío. Selecciona productos para agregarlos.
        </EstadoVacio>
      </div>
    );
  }

  return (
    <ul className="mt-2 max-h-[42vh] divide-y divide-borde/70 overflow-y-auto pr-1">
      {items.map(({ producto, cantidad }) => (
        <li key={producto.id} className="flex gap-3 py-3">
          {producto.fotoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- fotos locales en public/uploads sin optimización remota
            <img
              src={producto.fotoUrl}
              alt=""
              className="h-10 w-10 shrink-0 rounded-lg border border-borde object-cover"
            />
          ) : (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-borde bg-fondo text-tinta-suave">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <circle cx="9" cy="10" r="1.5" />
                <path d="m4 18 5-4 4 3 3-2 4 4" />
              </svg>
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 truncate text-sm font-medium text-tinta">
                {producto.nombre}
              </p>
              <p className="shrink-0 text-sm font-medium tabular-nums text-tinta">
                {formatearCOP(producto.precioVenta * cantidad)}
              </p>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <p className="text-[11px] text-tinta-suave">
                {formatearCOP(producto.precioVenta)} c/u
              </p>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onCambiarCantidad(producto.id, -1)}
                  disabled={!habilitado}
                  aria-label={
                    cantidad === 1
                      ? `Quitar ${producto.nombre} del carrito`
                      : `Quitar una unidad de ${producto.nombre}`
                  }
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-borde bg-fondo text-sm text-tinta transition-colors hover:border-marca/50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  −
                </button>
                <span className="w-7 text-center text-sm font-medium tabular-nums text-tinta">
                  {cantidad}
                </span>
                <button
                  type="button"
                  onClick={() => onCambiarCantidad(producto.id, 1)}
                  disabled={!habilitado || cantidad >= producto.stock}
                  aria-label={`Agregar una unidad de ${producto.nombre}`}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-borde bg-fondo text-sm text-tinta transition-colors hover:border-marca/50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
