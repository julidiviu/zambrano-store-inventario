import type { Metadata } from 'next';
import { connection } from 'next/server';
import { NuevaVenta } from '@/components/nueva-venta/NuevaVenta';
import { obtenerSesionCajaAbierta } from '@/lib/caja';
import { buscarProductos, listarCategorias } from '@/lib/productos';

export const metadata: Metadata = {
  title: 'Nueva venta',
};

export default async function NuevaVentaPage() {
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
          Nueva venta
        </h1>
        <p className="mt-1 text-sm text-tinta-suave">
          Elige los productos y agrégalos al carrito
        </p>
      </header>

      <NuevaVenta
        categorias={categorias}
        productosIniciales={catalogo.productos}
        cursorInicial={catalogo.siguienteCursor}
        cajaAbierta={Boolean(sesionAbierta)}
      />
    </div>
  );
}
