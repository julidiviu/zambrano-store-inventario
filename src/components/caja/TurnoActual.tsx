import { formatearAperturaCajaBogota } from '@/lib/formato';
import type { ResumenCaja } from '@/lib/caja';
import { AperturaCaja } from './AperturaCaja';
import { CerrarCaja } from './CerrarCaja';
import { TarjetaResumenMedio } from './TarjetaResumenMedio';

export function TurnoActual({
  resumen,
  basesIniciales,
}: {
  resumen: ResumenCaja;
  basesIniciales: { baseEfectivo: number; baseDigital: number };
}) {
  if (!resumen.abierta) {
    return (
      <AperturaCaja
        baseEfectivoInicial={basesIniciales.baseEfectivo}
        baseDigitalInicial={basesIniciales.baseDigital}
      />
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 rounded-xl border border-marca/15 bg-marca-suave px-3 py-2 text-xs font-medium text-marca">
          <span className="h-1.5 w-1.5 rounded-full bg-marca" />
          Caja abierta · desde {formatearAperturaCajaBogota(resumen.fechaApertura)}
        </span>
        <CerrarCaja
          efectivoEsperado={resumen.efectivo.total}
          digitalEsperado={resumen.digital.total}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <TarjetaResumenMedio medio="efectivo" resumen={resumen.efectivo} />
        <TarjetaResumenMedio medio="digital" resumen={resumen.digital} />
      </div>
    </div>
  );
}
