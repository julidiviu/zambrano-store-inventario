import type { Metadata } from 'next';
import { ConsultaPrecios } from '@/components/consulta-precios/ConsultaPrecios';

export const metadata: Metadata = {
  title: 'Consulta de precios',
};

export default function ConsultaPreciosPage() {
  return (
    <div className="mx-auto w-full max-w-[1040px]">
      <header className="mb-6 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-tinta sm:text-[28px]">
          Consulta de precios
        </h1>
        <p className="mt-1 text-sm text-tinta-suave">
          Escribe el nombre o el código del producto para ver el precio
        </p>
      </header>

      <ConsultaPrecios />
    </div>
  );
}
