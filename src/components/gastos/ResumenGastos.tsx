import type { ResumenGastos as DatosResumenGastos } from '@/lib/gastos';
import { formatearCOP } from '@/lib/formato';

const COLORES_BARRA = [
  'bg-marca',
  'bg-acento',
  'bg-digital',
  'bg-alerta',
  'bg-tinta-suave',
];

export function ResumenGastos({ resumen }: { resumen: DatosResumenGastos }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-5">
      {resumen.grupos.map((grupo, indice) => (
        <div
          key={grupo.nombre}
          className="rounded-2xl border border-borde bg-superficie p-3.5 shadow-[var(--sombra-card)] sm:p-4"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-medium text-tinta-suave">{grupo.nombre}</p>
            <span className="shrink-0 text-xs tabular-nums text-tinta-suave">
              {grupo.porcentaje}%
            </span>
          </div>
          <p className="mt-2 text-base font-semibold tabular-nums tracking-tight text-tinta sm:text-lg">
            {formatearCOP(grupo.monto)}
          </p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-fondo">
            <div
              className={`h-full rounded-full ${COLORES_BARRA[indice % COLORES_BARRA.length]}`}
              style={{ width: `${grupo.porcentaje}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
