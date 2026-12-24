import type { Metadata } from 'next';
import { connection } from 'next/server';
import { PanelRespaldos, type UltimoRespaldo } from '@/components/respaldos/PanelRespaldos';
import { formatearDiaMesBogota, formatearHoraBogota } from '@/lib/formato';
import { formatearTamanoRespaldo } from '@/lib/respaldos';
import { obtenerUltimoRespaldo } from '@/lib/respaldos-datos';

export const metadata: Metadata = {
  title: 'Respaldos',
};

export default async function RespaldosPage() {
  await connection();

  const copia = await obtenerUltimoRespaldo();
  const ultimo: UltimoRespaldo = copia
    ? {
        nombre: copia.nombre,
        fechaTexto: `${formatearDiaMesBogota(copia.fecha, true)} · ${formatearHoraBogota(copia.fecha)}`,
        tamanoTexto: formatearTamanoRespaldo(copia.bytes),
      }
    : null;

  return (
    <div>
      <header className="mb-5 sm:mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-tinta sm:text-[28px]">
          Respaldos
        </h1>
        <p className="mt-1 text-sm text-tinta-suave">
          Copias de seguridad, restauración y limpieza de los datos del sistema
        </p>
      </header>

      <PanelRespaldos ultimo={ultimo} />
    </div>
  );
}
