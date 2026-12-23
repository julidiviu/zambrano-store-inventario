import { formatearCOP } from '@/lib/formato';
import type { ResumenHistorialVentas } from '@/lib/historial-ventas';

export function ResumenHistorial({ resumen }: { resumen: ResumenHistorialVentas }) {
  const tarjetas = [
    { etiqueta: 'Registros', valor: String(resumen.registros), destacada: false },
    { etiqueta: 'Total vendido', valor: formatearCOP(resumen.totalVendido), destacada: true },
    { etiqueta: 'Ticket promedio', valor: formatearCOP(resumen.ticketPromedio), destacada: false },
    { etiqueta: 'Descuentos', valor: formatearCOP(resumen.descuentos), destacada: false },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tarjetas.map((tarjeta) => (
        <div
          key={tarjeta.etiqueta}
          className={`rounded-2xl border p-4 shadow-[var(--sombra-card)] ${
            tarjeta.destacada
              ? 'border-marca/20 bg-marca-suave'
              : 'border-borde bg-superficie'
          }`}
        >
          <p className={`text-xs ${tarjeta.destacada ? 'text-marca' : 'text-tinta-suave'}`}>
            {tarjeta.etiqueta}
          </p>
          <p
            className={`mt-1.5 text-xl font-semibold tabular-nums tracking-tight sm:text-2xl ${
              tarjeta.destacada ? 'text-marca' : 'text-tinta'
            }`}
          >
            {tarjeta.valor}
          </p>
        </div>
      ))}
    </div>
  );
}
