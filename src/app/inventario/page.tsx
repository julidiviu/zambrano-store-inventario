import type { Metadata } from 'next';
import { connection } from 'next/server';
import { BotonNuevoProducto } from '@/components/inventario/BotonNuevoProducto';
import { FiltrosInventario } from '@/components/inventario/FiltrosInventario';
import { TablaInventario } from '@/components/inventario/TablaInventario';
import { formatearCOP } from '@/lib/formato';
import { esFiltroEstadoInventario } from '@/lib/inventario';
import { listarInventario, obtenerResumenInventario } from '@/lib/inventario-datos';
import { listarCategorias } from '@/lib/productos';
import { listarProveedores } from '@/lib/proveedores-datos';

export const metadata: Metadata = {
  title: 'Inventario',
};

type SearchParams = {
  [key: string]: string | string[] | undefined;
};

function primerValor(valor: string | string[] | undefined) {
  return typeof valor === 'string' ? valor : undefined;
}

export default async function InventarioPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await connection();

  const params = await searchParams;
  const texto = (primerValor(params.q) ?? '').trim().slice(0, 100);
  const categoriaParam = primerValor(params.categoria);
  const estadoParam = primerValor(params.estado);
  const estado = esFiltroEstadoInventario(estadoParam) ? estadoParam : '';

  const [categorias, proveedores] = await Promise.all([
    listarCategorias(),
    listarProveedores(),
  ]);

  const categoriaId =
    categoriaParam && /^\d+$/.test(categoriaParam)
      ? categorias.find((categoria) => categoria.id === Number(categoriaParam))?.id
      : undefined;

  const filtro = { texto, categoriaId, estado };
  const [pagina, resumen] = await Promise.all([
    listarInventario(filtro),
    obtenerResumenInventario(filtro),
  ]);
  const filas = pagina.productos;

  return (
    <div>
      <header className="mb-5 flex flex-wrap items-start justify-between gap-4 sm:mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-tinta sm:text-[28px]">
            Inventario
          </h1>
          <p className="mt-1 text-sm text-tinta-suave">Productos, precios y existencias</p>
        </div>
        <BotonNuevoProducto categorias={categorias} proveedores={proveedores} />
      </header>

      <FiltrosInventario
        categorias={categorias}
        textoInicial={texto}
        categoriaId={categoriaId}
        estado={estado}
      />

      <div className="mt-4">
        <TablaInventario
          key={`inventario:${texto}:${categoriaId ?? ''}:${estado}`}
          filtro={filtro}
          filasIniciales={filas}
          cursorInicial={pagina.siguienteCursor}
          categorias={categorias}
          proveedores={proveedores}
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-tinta-suave">
        <p>
          {resumen.cantidad} {resumen.cantidad === 1 ? 'producto' : 'productos'}
        </p>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>
            Valor en costo{' '}
            <span className="font-semibold tabular-nums text-tinta">
              {formatearCOP(resumen.valorCosto)}
            </span>
          </span>
          <span>
            Valor en venta{' '}
            <span className="font-semibold tabular-nums text-tinta">
              {formatearCOP(resumen.valorVenta)}
            </span>
          </span>
        </p>
      </div>
    </div>
  );
}
