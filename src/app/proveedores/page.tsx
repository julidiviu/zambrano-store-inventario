import type { Metadata } from 'next';
import { connection } from 'next/server';
import { BotonNuevoProveedor } from '@/components/proveedores/BotonNuevoProveedor';
import { FiltrosProveedores } from '@/components/proveedores/FiltrosProveedores';
import { TablaProveedores } from '@/components/proveedores/TablaProveedores';
import {
  esFiltroEstadoProveedor,
  type FiltroEstadoProveedor,
} from '@/lib/proveedores';
import { contarProveedores, listarProveedoresTabla } from '@/lib/proveedores-datos';

export const metadata: Metadata = {
  title: 'Proveedores',
};

type SearchParams = {
  [key: string]: string | string[] | undefined;
};

function primerValor(valor: string | string[] | undefined) {
  return typeof valor === 'string' ? valor : undefined;
}

export default async function ProveedoresPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await connection();

  const params = await searchParams;
  const texto = (primerValor(params.q) ?? '').trim().slice(0, 100);
  const estadoParam = primerValor(params.estado);
  const estado: FiltroEstadoProveedor = esFiltroEstadoProveedor(estadoParam)
    ? estadoParam
    : 'ACTIVOS';

  const filtro = { texto, estado };
  const [pagina, total] = await Promise.all([
    listarProveedoresTabla(filtro),
    contarProveedores({ texto, estado }),
  ]);
  const filas = pagina.proveedores;
  const mensajeVacio = texto
    ? 'No hay proveedores que coincidan con la búsqueda.'
    : estado === 'INACTIVOS'
      ? 'No hay proveedores inactivos.'
      : 'No hay proveedores activos.';

  return (
    <div>
      <header className="mb-5 flex flex-wrap items-start justify-between gap-4 sm:mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-tinta sm:text-[28px]">
            Proveedores
          </h1>
          <p className="mt-1 text-sm text-tinta-suave">Directorio y datos de contacto</p>
        </div>
        <BotonNuevoProveedor />
      </header>

      <FiltrosProveedores textoInicial={texto} estado={estado} />

      <div className="mt-4">
        <TablaProveedores
          key={`proveedores:${texto}:${estado}`}
          filtro={filtro}
          filasIniciales={filas}
          cursorInicial={pagina.siguienteCursor}
          mensajeVacio={mensajeVacio}
        />
      </div>

      <p className="mt-3 px-1 text-xs text-tinta-suave">
        {total} {total === 1 ? 'proveedor' : 'proveedores'}
      </p>
    </div>
  );
}
