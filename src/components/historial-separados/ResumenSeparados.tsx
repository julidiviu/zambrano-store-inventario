import { formatearCOP } from '@/lib/formato';
import type { ResumenHistorialSeparados } from '@/lib/historial-separados';

export function ResumenSeparados({ resumen }: { resumen: ResumenHistorialSeparados }) {
  const tarjetas = [
    {
      etiqueta: 'Registros',
      valor: String(resumen.registros),
      clases: 'border-borde bg-superficie',
      clasesTexto: 'text-tinta',
    },
    {
      etiqueta: 'Saldo por cobrar',
      valor: formatearCOP(resumen.saldoPorCobrar),
      clases: 'border-borde bg-superficie',
      clasesTexto: 'text-alerta',
    },
    {
      etiqueta: 'Abonos recibidos',
      valor: formatearCOP(resumen.abonosRecibidos),
      clases: 'border-marca/20 bg-marca-suave',
      clasesTexto: 'text-marca',
    },
    {
      etiqueta: 'Vencidos',
      valor: String(resumen.vencidos),
      clases: 'border-peligro/20 bg-peligro-suave',
      clasesTexto: 'text-peligro',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tarjetas.map((tarjeta) => (
        <div
          key={tarjeta.etiqueta}
          className={`rounded-2xl border p-4 shadow-[var(--sombra-card)] ${tarjeta.clases}`}
        >
          <p className={`text-xs ${tarjeta.etiqueta === 'Registros' ? 'text-tinta-suave' : tarjeta.clasesTexto}`}>
            {tarjeta.etiqueta}
          </p>
          <p
            className={`mt-1.5 text-xl font-semibold tabular-nums tracking-tight sm:text-2xl ${tarjeta.clasesTexto}`}
          >
            {tarjeta.valor}
          </p>
        </div>
      ))}
    </div>
  );
}
