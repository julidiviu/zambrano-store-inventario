import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Separados } from '@/components/separados/Separados';
import { obtenerSesionCajaAbierta } from '@/lib/caja';
import { buscarProductos, listarCategorias } from '@/lib/productos';

export const metadata: Metadata = {
  title: 'Separados',
};

export default async function SeparadosPage() {
  await connection();

  const [sesionAbierta, categorias, catalogo] = await Promise.all([
    obtenerSesionCajaAbierta(),
    listarCategorias(),
    buscarProductos(),
  ]);

  return (
    <div>
      <header className="mb-5 sm:mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-tinta sm:text-[28px]">
          Separados
        </h1>
        <p className="mt-1 text-sm text-tinta-suave">
          Aparta productos con un abono. El cliente tiene 30 días para completar el pago
        </p>
      </header>

      <Separados
        categorias={categorias}
        productosIniciales={catalogo.productos}
        cursorInicial={catalogo.siguienteCursor}
        cajaAbierta={Boolean(sesionAbierta)}
      />
    </div>
  );
}
