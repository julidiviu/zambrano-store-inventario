import type { ProductoCatalogo } from '@/lib/productos';
import { formatearCOP } from '@/lib/formato';
import { estadoStock } from '@/lib/inventario';
import { Badge } from '@/components/ui/Badge';

export function TarjetaProducto({
  producto,
  habilitada,
  mensajeDeshabilitado,
  onAgregar,
}: {
  producto: ProductoCatalogo;
  habilitada: boolean;
  mensajeDeshabilitado: string;
  onAgregar: (producto: ProductoCatalogo) => void;
}) {
  const estado = estadoStock(producto.stock, producto.stockMinimo);
  const agotado = estado === 'AGOTADO';
  const bloqueada = !habilitada || agotado;

  return (
    <button
      type="button"
      onClick={() => onAgregar(producto)}
      disabled={bloqueada}
      title={
        !habilitada
          ? mensajeDeshabilitado
          : agotado
            ? 'Producto agotado'
            : `Agregar ${producto.nombre}`
      }
      className="flex min-w-0 flex-col rounded-2xl border border-borde bg-superficie p-3 text-left shadow-[var(--sombra-card)] transition-colors hover:border-marca/50 disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:border-borde"
    >
      <span className="flex h-24 w-full items-center justify-center overflow-hidden rounded-xl bg-fondo text-tinta-suave sm:h-28">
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
      </span>

      <span className="mt-3 truncate text-sm font-medium text-tinta">{producto.nombre}</span>
      <span className="mt-0.5 truncate text-[11px] text-tinta-suave">
        {producto.codigo} · {producto.categoria}
      </span>
      <span className="mt-2.5 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold tabular-nums text-tinta">
          {formatearCOP(producto.precioVenta)}
        </span>
        {agotado ? (
          <Badge variante="peligro">Agotado</Badge>
        ) : (
          <Badge variante={estado === 'BAJO_MINIMO' ? 'alerta' : 'exito'}>
            {`Stock ${producto.stock}`}
          </Badge>
        )}
      </span>
    </button>
  );
}
