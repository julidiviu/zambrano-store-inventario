'use client';

import { useState } from 'react';
import type { ProductoVendido } from '@/lib/inicio';
import { formatearCOP } from '@/lib/formato';
import { EncabezadoPanel } from '@/components/ui/Card';
import { EstadoVacio } from '@/components/ui/EstadoVacio';

type Modo = 'top' | 'menos';

export function PanelTopProductos({
  hayVentas,
  top,
  menos,
}: {
  hayVentas: boolean;
  top: ProductoVendido[];
  menos: ProductoVendido[];
}) {
  const [modo, setModo] = useState<Modo>('top');

  if (!hayVentas) {
    return (
      <div>
        <EncabezadoPanel
          titulo="Top productos vendidos"
          detalle="Últimos 30 días · incluye separados pagados"
        />
        <div className="mt-4">
          <EstadoVacio>
            Aún no hay ventas registradas en los últimos 30 días.
          </EstadoVacio>
        </div>
      </div>
    );
  }

  const productos = modo === 'top' ? top : menos;

  return (
    <div>
      <EncabezadoPanel
        titulo={modo === 'top' ? 'Top productos vendidos' : 'Productos menos vendidos'}
        detalle="Últimos 30 días · incluye separados pagados"
        accion={
          <button
            type="button"
            onClick={() => setModo((actual) => (actual === 'top' ? 'menos' : 'top'))}
            className="rounded-lg border border-borde px-3 py-1.5 text-xs font-medium text-tinta-suave transition-colors hover:bg-fondo hover:text-tinta"
          >
            {modo === 'top' ? 'Ver más' : 'Ver top'}
          </button>
        }
      />

      <ol className="mt-4 divide-y divide-borde/70">
        {productos.map((producto, indice) => (
          <li
            key={producto.id}
            className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-fondo text-xs font-semibold text-tinta-suave">
                {indice + 1}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-tinta">
                  {producto.nombre}
                </p>
                <p className="text-xs text-tinta-suave">
                  {producto.codigo} · {producto.categoria}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4 pl-10 sm:pl-0">
              <div className="text-right">
                <p className="text-sm font-medium tabular-nums text-tinta">
                  {producto.unidades === 0
                    ? 'Sin ventas'
                    : `${producto.unidades} ${producto.unidades === 1 ? 'unidad' : 'unidades'}`}
                </p>
                <p className="text-xs tabular-nums text-tinta-suave">
                  {formatearCOP(producto.ingresos)}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
