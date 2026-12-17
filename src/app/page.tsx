import type { ReactNode } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { Badge } from '@/components/ui/Badge';
import { Card, EncabezadoPanel } from '@/components/ui/Card';
import { EstadoVacio } from '@/components/ui/EstadoVacio';
import { GraficaVentas } from '@/components/inicio/GraficaVentas';
import { PanelTopProductos } from '@/components/inicio/PanelTopProductos';
import {
  formatearCOP,
  formatearDiaMesBogota,
  formatearFechaLargaBogota,
  formatearHoraBogota,
  iniciales,
} from '@/lib/formato';
import {
  obtenerProductosVendidos30Dias,
  obtenerResumenCaja,
  obtenerResumenVentasHoy,
  obtenerSeparadosPorVencer,
  obtenerStockBajo,
  obtenerVentasPorHoraHoy,
  obtenerVentasUltimos7Dias,
} from '@/lib/inicio';
import { ETIQUETA_ESTADO_STOCK, estadoStock } from '@/lib/inventario';

function Icono({ children, className = 'h-4 w-4' }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function textoDiasRestantes(dias: number) {
  if (dias === 0) return 'hoy';
  if (dias === 1) return 'en 1 día';
  return `en ${dias} días`;
}

export default async function InicioPage() {
  await connection();

  const [
    ventasHoy,
    caja,
    ventasHora,
    ventasSemana,
    stockBajo,
    separadosPorVencer,
    productosVendidos,
  ] = await Promise.all([
    obtenerResumenVentasHoy(),
    obtenerResumenCaja(),
    obtenerVentasPorHoraHoy(),
    obtenerVentasUltimos7Dias(),
    obtenerStockBajo(),
    obtenerSeparadosPorVencer(),
    obtenerProductosVendidos30Dias(),
  ]);

  const ahora = new Date();

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-tinta sm:text-[28px]">
            Inicio
          </h1>
          <p className="mt-1 text-sm text-tinta-suave">
            Resumen operativo · {formatearFechaLargaBogota(ahora)}
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-2.5">
          {caja.abierta ? (
            <span className="inline-flex items-center gap-2 rounded-xl border border-marca/15 bg-marca-suave px-3 py-2 text-xs font-medium text-marca">
              <span className="h-1.5 w-1.5 rounded-full bg-marca" />
              Caja abierta · desde {formatearHoraBogota(caja.fechaApertura)}
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 rounded-xl border border-borde bg-superficie px-3 py-2 text-xs font-medium text-tinta-suave">
              <span className="h-1.5 w-1.5 rounded-full bg-tinta-suave/50" />
              Caja cerrada
            </span>
          )}
          <button
            type="button"
            disabled
            title="Disponible próximamente"
            className="inline-flex cursor-not-allowed items-center gap-2 rounded-xl border border-borde bg-superficie px-3.5 py-2 text-sm font-medium text-tinta/60"
          >
            <Icono>
              <path d="M20 11a8 8 0 1 0-2.3 5.7" />
              <path d="M20 4v7h-7" />
            </Icono>
            Actualizar
          </button>
          <Link
            href="/nueva-venta"
            className="inline-flex items-center gap-2 rounded-xl bg-marca-solida px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-marca-oscura"
          >
            + Nueva venta
          </Link>
        </div>
      </header>

      <div className="flex flex-col gap-5">
        <div className="grid gap-5 lg:grid-cols-[1fr_1.8fr]">
          <Card className="flex flex-col justify-between">
            <h2 className="text-[15px] font-semibold text-tinta">Ventas de hoy</h2>
            <p className="mt-4 text-3xl font-semibold tracking-tight tabular-nums text-tinta sm:text-4xl">
              {formatearCOP(ventasHoy.total)}
            </p>
            <p className="mt-4 text-xs text-tinta-suave">
              {ventasHoy.transacciones === 0
                ? 'Sin ventas registradas hoy.'
                : `${ventasHoy.transacciones} ${
                    ventasHoy.transacciones === 1 ? 'transacción' : 'transacciones'
                  } · ticket promedio ${formatearCOP(ventasHoy.ticketPromedio)}`}
            </p>
          </Card>

          <Card>
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-[15px] font-semibold text-tinta">Estado de caja</h2>
              <button
                type="button"
                disabled
                title="Disponible próximamente"
                className="cursor-not-allowed text-xs font-medium text-tinta-suave underline decoration-borde underline-offset-4"
              >
                Ver caja
              </button>
            </div>

            {caja.abierta ? (
              <>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-marca-suave p-4">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-semibold text-marca">Efectivo</span>
                      <span className="text-xl font-semibold tabular-nums text-tinta">
                        {formatearCOP(caja.efectivo.total)}
                      </span>
                    </div>
                    <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-tinta-suave">
                      <span>Inicial {formatearCOP(caja.efectivo.inicial)}</span>
                      <span>Ventas {formatearCOP(caja.efectivo.ventas)}</span>
                      <span>Abonos {formatearCOP(caja.efectivo.abonos)}</span>
                      <span>Gastos {formatearCOP(caja.efectivo.gastos)}</span>
                    </p>
                  </div>
                  <div className="rounded-xl bg-digital-suave p-4">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-semibold text-digital">Digital</span>
                      <span className="text-xl font-semibold tabular-nums text-tinta">
                        {formatearCOP(caja.digital.total)}
                      </span>
                    </div>
                    <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-tinta-suave">
                      <span>Inicial {formatearCOP(caja.digital.inicial)}</span>
                      <span>Ventas {formatearCOP(caja.digital.ventas)}</span>
                      <span>Abonos {formatearCOP(caja.digital.abonos)}</span>
                      <span>Gastos {formatearCOP(caja.digital.gastos)}</span>
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-[11px] text-tinta-suave">
                  Nequi, Daviplata, tarjeta y transferencias suman en Digital.
                </p>
              </>
            ) : (
              <div className="mt-4">
                <EstadoVacio>
                  No hay una caja abierta. Abre la caja para comenzar a registrar movimientos.
                </EstadoVacio>
              </div>
            )}
          </Card>
        </div>

        <Card>
          <GraficaVentas hoy={ventasHora} ultimos7Dias={ventasSemana} />
        </Card>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="flex flex-col">
            <EncabezadoPanel
              titulo="Stock bajo"
              accion={
                <Badge variante={stockBajo.length > 0 ? 'alerta' : 'neutro'}>
                  {stockBajo.length} {stockBajo.length === 1 ? 'producto' : 'productos'}
                </Badge>
              }
            />
            {stockBajo.length === 0 ? (
              <div className="mt-4 flex flex-1 flex-col">
                <EstadoVacio>Todo el inventario está por encima del mínimo.</EstadoVacio>
              </div>
            ) : (
              <ul className="mt-3 max-h-[300px] divide-y divide-borde/70 overflow-y-auto pr-1">
                {stockBajo.map((producto) => {
                  const estado = estadoStock(producto.stock, producto.stockMinimo);
                  return (
                    <li
                      key={producto.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                    >
                      <div className="flex min-w-[150px] flex-1 items-center gap-3">
                        {producto.fotoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element -- fotos locales en public/uploads sin optimización remota
                          <img
                            src={producto.fotoUrl}
                            alt=""
                            className="h-9 w-9 shrink-0 rounded-lg border border-borde object-cover"
                          />
                        ) : (
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-borde bg-fondo text-tinta-suave">
                            <Icono>
                              <rect x="3" y="4" width="18" height="16" rx="2" />
                              <circle cx="9" cy="10" r="1.5" />
                              <path d="m4 18 5-4 4 3 3-2 4 4" />
                            </Icono>
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-tinta">
                            {producto.nombre}
                          </p>
                          <p className="text-xs text-tinta-suave">
                            {producto.codigo} · {producto.categoria}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <p className="text-xs tabular-nums text-tinta-suave">
                          Stock {producto.stock} · mín. {producto.stockMinimo}
                        </p>
                        <Badge variante={estado === 'AGOTADO' ? 'peligro' : 'alerta'}>
                          {ETIQUETA_ESTADO_STOCK[estado]}
                        </Badge>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card className="flex flex-col">
            <EncabezadoPanel
              titulo="Separados por vencer"
              accion={<span className="text-xs text-tinta-suave">Plazo de 30 días</span>}
            />
            {separadosPorVencer.length === 0 ? (
              <div className="mt-4 flex flex-1 flex-col">
                <EstadoVacio>
                  No hay separados próximos a vencer en los próximos 7 días.
                </EstadoVacio>
              </div>
            ) : (
              <ul className="mt-3 max-h-[300px] divide-y divide-borde/70 overflow-y-auto pr-1">
                {separadosPorVencer.map((separado) => (
                  <li
                    key={separado.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                  >
                    <div className="flex min-w-[150px] flex-1 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-marca-suave text-xs font-semibold text-marca">
                        {iniciales(separado.cliente)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-tinta">
                          {separado.cliente}
                        </p>
                        <p className="truncate text-xs text-tinta-suave">
                          {separado.productos}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <p className="text-xs font-medium tabular-nums text-tinta">
                        Falta {formatearCOP(separado.saldoPendiente)}
                      </p>
                      <Badge variante={separado.diasRestantes <= 2 ? 'alerta' : 'neutro'}>
                        Vence {formatearDiaMesBogota(separado.fechaVencimiento)} ·{' '}
                        {textoDiasRestantes(separado.diasRestantes)}
                      </Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card>
          <PanelTopProductos
            hayVentas={productosVendidos.hayVentas}
            top={productosVendidos.top}
            menos={productosVendidos.menos}
          />
        </Card>
      </div>
    </div>
  );
}
