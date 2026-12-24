'use client';

import { useState } from 'react';
import type { SerieVentas } from '@/lib/inicio';
import { formatearCOP, formatearCompacto } from '@/lib/formato';
import { EstadoVacio } from '@/components/ui/EstadoVacio';

type Vista = 'hoy' | 'semana';

export function GraficaVentas({
  hoy,
  ultimos7Dias,
}: {
  hoy: SerieVentas;
  ultimos7Dias: SerieVentas;
}) {
  const [vista, setVista] = useState<Vista>('hoy');
  const serie = vista === 'hoy' ? hoy : ultimos7Dias;
  const maximo = Math.max(...serie.puntos.map((p) => p.valor), 0);

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-tinta">
            Ventas por hora — hoy
          </h2>
          <p className="mt-0.5 text-xs text-tinta-suave">
            {vista === 'hoy'
              ? 'Monto vendido en cada hora (incluye separados pagados)'
              : 'Total vendido en los últimos 7 días (incluye separados pagados)'}
          </p>
        </div>
        <div
          className="flex rounded-xl border border-borde bg-fondo p-1"
          role="group"
          aria-label="Rango de la gráfica"
        >
          <button
            type="button"
            onClick={() => setVista('hoy')}
            aria-pressed={vista === 'hoy'}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              vista === 'hoy'
                ? 'bg-superficie text-tinta shadow-sm'
                : 'text-tinta-suave hover:text-tinta'
            }`}
          >
            Hoy por hora
          </button>
          <button
            type="button"
            onClick={() => setVista('semana')}
            aria-pressed={vista === 'semana'}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              vista === 'semana'
                ? 'bg-superficie text-tinta shadow-sm'
                : 'text-tinta-suave hover:text-tinta'
            }`}
          >
            Últimos 7 días
          </button>
        </div>
      </div>

      {!serie.hayVentas ? (
        <div className="mt-4">
          <EstadoVacio>
            {vista === 'hoy'
              ? 'Aún no hay ventas registradas hoy.'
              : 'Aún no hay ventas registradas en los últimos 7 días.'}
          </EstadoVacio>
        </div>
      ) : (
        <div
          role="img"
          aria-label={
            vista === 'hoy'
              ? 'Gráfica de ventas de hoy por hora'
              : 'Gráfica de ventas de los últimos 7 días'
          }
          className="mt-5 flex items-end gap-1 overflow-x-auto pb-1 sm:gap-2"
        >
          {serie.puntos.map((punto) => {
            const porcentaje = maximo > 0 ? (punto.valor / maximo) * 100 : 0;
            const esMaximo = maximo > 0 && punto.valor === maximo;
            return (
              <div
                key={`${punto.etiqueta}-${punto.detalle}`}
                className="flex min-w-[20px] flex-1 flex-col items-center justify-end gap-1.5 sm:min-w-[30px]"
                title={`${punto.detalle}: ${formatearCOP(punto.valor)}`}
                aria-hidden="true"
              >
                <div className="relative h-44 w-full">
                  <div className="absolute inset-x-0 bottom-0 top-5 flex items-end justify-center">
                    {punto.valor > 0 ? (
                      <div
                        className="relative flex w-full justify-center"
                        style={{ height: `${Math.max(porcentaje, 4)}%` }}
                      >
                        <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap text-[10px] font-medium leading-none tabular-nums text-tinta-suave sm:text-[11px]">
                          {formatearCompacto(punto.valor)}
                        </span>
                        <div
                          className={`h-full w-4 rounded-t-md sm:w-8 ${
                            esMaximo ? 'bg-acento' : 'bg-marca'
                          }`}
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
                <span className="whitespace-nowrap text-[10px] text-tinta-suave sm:text-[11px]">
                  {punto.etiqueta}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
