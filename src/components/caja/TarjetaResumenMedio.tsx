import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import type { ResumenMedio } from '@/lib/caja';
import { formatearCOP } from '@/lib/formato';

export function TarjetaResumenMedio({
  medio,
  resumen,
  etiquetaEsperado,
}: {
  medio: 'efectivo' | 'digital';
  resumen: ResumenMedio;
  etiquetaEsperado?: string;
}) {
  const esEfectivo = medio === 'efectivo';
  const titulo = esEfectivo ? 'Caja efectivo' : 'Caja digital';
  const esperado =
    etiquetaEsperado ?? (esEfectivo ? 'Esperado en caja' : 'Esperado');

  return (
    <Card className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[15px] font-semibold text-tinta">{titulo}</p>
        <Badge variante={esEfectivo ? 'exito' : 'digital'}>
          {esEfectivo ? 'Efectivo' : 'Nequi · Daviplata · Tarjeta · Transferencia'}
        </Badge>
      </div>

      <dl className="mt-5 flex flex-1 flex-col gap-3 text-sm">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-tinta-suave">Base inicial</dt>
          <dd className="tabular-nums text-tinta">{formatearCOP(resumen.inicial)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-tinta-suave">
            {esEfectivo ? 'Ventas en efectivo' : 'Ventas digitales'}
          </dt>
          <dd className="tabular-nums text-tinta">{formatearCOP(resumen.ventas)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-tinta-suave">Abonos de separados</dt>
          <dd className="tabular-nums text-tinta">{formatearCOP(resumen.abonos)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-tinta-suave">Gastos / egresos</dt>
          <dd
            className={`tabular-nums ${
              resumen.gastos > 0 ? 'text-peligro' : 'text-tinta'
            }`}
          >
            {resumen.gastos > 0 ? `− ${formatearCOP(resumen.gastos)}` : formatearCOP(0)}
          </dd>
        </div>

        <div className="mt-auto pt-5">
          <div className="flex items-baseline justify-between gap-3 border-t border-borde pt-4">
            <dt className="font-semibold text-tinta">{esperado}</dt>
            <dd
              className={`text-lg font-semibold tabular-nums ${
                resumen.total < 0 ? 'text-peligro' : 'text-tinta'
              }`}
            >
              {formatearCOP(resumen.total)}
            </dd>
          </div>
        </div>
      </dl>
    </Card>
  );
}
