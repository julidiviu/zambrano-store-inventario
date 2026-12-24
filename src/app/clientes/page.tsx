import type { Metadata } from 'next';
import { connection } from 'next/server';
import { FiltrosClientes } from '@/components/clientes/FiltrosClientes';
import { TablaClientes } from '@/components/clientes/TablaClientes';
import { esOrdenClientes, type OrdenClientes } from '@/lib/clientes';
import { contarClientes, listarClientesTabla } from '@/lib/clientes-datos';

export const metadata: Metadata = {
  title: 'Clientes',
};

type SearchParams = {
  [key: string]: string | string[] | undefined;
};

function primerValor(valor: string | string[] | undefined) {
  return typeof valor === 'string' ? valor : undefined;
}

export default async function ClientesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await connection();

  const params = await searchParams;
  const texto = (primerValor(params.q) ?? '').trim().slice(0, 100);
  const ordenParam = primerValor(params.orden);
  const orden: OrdenClientes = esOrdenClientes(ordenParam) ? ordenParam : 'ALFABETICO';

  const filtro = { texto, orden };
  const [pagina, total] = await Promise.all([
    listarClientesTabla(filtro),
    contarClientes({ texto }),
  ]);
  const filas = pagina.clientes;
  const mensajeVacio = texto
    ? 'No hay clientes que coincidan con la búsqueda.'
    : 'No hay clientes registrados.';

  return (
    <div>
      <header className="mb-5 sm:mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-tinta sm:text-[28px]">
          Clientes
        </h1>
        <p className="mt-1 text-sm text-tinta-suave">
          Datos registrados desde ventas y separados
        </p>
      </header>

      <FiltrosClientes textoInicial={texto} orden={orden} />

      <div className="mt-4">
        <TablaClientes
          key={`clientes:${texto}:${orden}`}
          filtro={filtro}
          filasIniciales={filas}
          cursorInicial={pagina.siguienteCursor}
          mensajeVacio={mensajeVacio}
        />
      </div>

      <p className="mt-3 px-1 text-xs text-tinta-suave">
        {total} {total === 1 ? 'cliente' : 'clientes'}
      </p>
    </div>
  );
}
