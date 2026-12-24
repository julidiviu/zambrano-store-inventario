import type { Metadata } from 'next';
import { connection } from 'next/server';
import { CATEGORIAS_GASTO } from '@/db/schema';
import { Card } from '@/components/ui/Card';
import { FormularioGasto } from '@/components/gastos/FormularioGasto';
import { ResumenGastos } from '@/components/gastos/ResumenGastos';
import { TablaGastos } from '@/components/gastos/TablaGastos';
import type { GastoFila } from '@/lib/gastos';
import { obtenerSesionCajaAbierta } from '@/lib/caja';
import { claveDiaBogota, esFechaValida, formatearCOP } from '@/lib/formato';
import {
  calcularResumenGastos,
  obtenerGastosPagina,
  obtenerResumenGastosPorCategoria,
} from '@/lib/gastos';

export const metadata: Metadata = {
  title: 'Gastos',
};

type SearchParams = {
  [key: string]: string | string[] | undefined;
};

const CLASES_FECHA =
  'h-10 w-full rounded-xl border border-borde bg-superficie px-3 text-sm text-tinta outline-none transition-colors focus:border-marca focus:ring-2 focus:ring-marca/15 sm:w-[150px]';

function primerValor(valor: string | string[] | undefined) {
  return typeof valor === 'string' ? valor : undefined;
}

function esCategoriaValida(valor: string | undefined): valor is (typeof CATEGORIAS_GASTO)[number] {
  return valor !== undefined && (CATEGORIAS_GASTO as readonly string[]).includes(valor);
}

export default async function GastosPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await connection();

  const params = await searchParams;
  const hoy = claveDiaBogota(new Date());
  const primerDiaMes = `${hoy.slice(0, 7)}-01`;

  const desdeParam = primerValor(params.desde);
  const hastaParam = primerValor(params.hasta);
  const categoriaParam = primerValor(params.categoria);

  const desde = desdeParam && esFechaValida(desdeParam) ? desdeParam : primerDiaMes;
  const hasta = hastaParam && esFechaValida(hastaParam) ? hastaParam : hoy;
  const categoria = esCategoriaValida(categoriaParam) ? categoriaParam : undefined;
  const errorRango =
    desde > hasta
      ? 'La fecha "Desde" no puede ser posterior a la fecha "Hasta".'
      : undefined;

  const filtro = { desde, hasta, categoria };
  const [sesionAbierta, datos] = await Promise.all([
    obtenerSesionCajaAbierta(),
    errorRango
      ? Promise.resolve(null)
      : Promise.all([
          obtenerGastosPagina(filtro),
          obtenerResumenGastosPorCategoria(filtro),
        ]),
  ]);

  const resumen = datos ? calcularResumenGastos(datos[1]) : null;
  const filas: GastoFila[] = datos ? datos[0].gastos : [];
  const cursorInicial = datos ? datos[0].siguienteCursor : null;

  return (
    <div>
      <header className="mb-5 sm:mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-tinta sm:text-[28px]">
          Gastos
        </h1>
        <p className="mt-1 text-sm text-tinta-suave">
          Registro de gastos generales del negocio
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start">
        <Card className="lg:sticky lg:top-6">
          <FormularioGasto
            cajaAbierta={sesionAbierta !== null}
            categorias={CATEGORIAS_GASTO}
          />
        </Card>

        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
            <form method="get" action="/gastos" className="flex flex-wrap items-end gap-3">
              <div className="w-full sm:w-auto">
                <label htmlFor="gastos-desde" className="mb-1.5 block text-xs font-medium text-tinta">
                  Desde
                </label>
                <input
                  id="gastos-desde"
                  name="desde"
                  type="date"
                  required
                  defaultValue={desde}
                  className={CLASES_FECHA}
                />
              </div>

              <div className="w-full sm:w-auto">
                <label htmlFor="gastos-hasta" className="mb-1.5 block text-xs font-medium text-tinta">
                  Hasta
                </label>
                <input
                  id="gastos-hasta"
                  name="hasta"
                  type="date"
                  required
                  defaultValue={hasta}
                  className={CLASES_FECHA}
                />
              </div>

              <div className="w-full sm:w-auto">
                <label
                  htmlFor="gastos-categoria"
                  className="mb-1.5 block text-xs font-medium text-tinta"
                >
                  Categoría
                </label>
                <select
                  id="gastos-categoria"
                  name="categoria"
                  defaultValue={categoria ?? ''}
                  className={`${CLASES_FECHA} sm:w-[170px]`}
                >
                  <option value="">Todas</option>
                  {CATEGORIAS_GASTO.map((nombre) => (
                    <option key={nombre} value={nombre}>
                      {nombre}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="h-10 w-full rounded-xl border border-borde bg-superficie px-4 text-sm font-medium text-tinta transition-colors hover:bg-fondo sm:w-auto"
              >
                Filtrar
              </button>
            </form>

            {resumen ? (
              <div className="text-right">
                <p className="text-xs text-tinta-suave">Total gastos</p>
                <p className="text-2xl font-semibold tabular-nums tracking-tight text-tinta sm:text-[28px]">
                  {formatearCOP(resumen.total)}
                </p>
              </div>
            ) : null}
          </div>

          {errorRango ? (
            <p
              role="alert"
              className="rounded-xl border border-peligro/25 bg-peligro-suave px-4 py-3 text-sm text-peligro"
            >
              {errorRango}
            </p>
          ) : (
            <>
              {resumen ? <ResumenGastos resumen={resumen} /> : null}
              <div className="mt-4">
                <TablaGastos
                  key={`gastos:${desde}:${hasta}:${categoria ?? ''}`}
                  filtro={filtro}
                  gastosIniciales={filas}
                  cursorInicial={cursorInicial}
                />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
