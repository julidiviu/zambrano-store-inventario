import { formatearCOP } from '@/lib/formato';
import type { SeparadoHistorial } from '@/lib/historial-separados';
import { etiquetaMetodoPago } from '@/lib/pagos';
import { AccionesSeparado } from './AccionesSeparado';
import { EstadoSeparadoBadge } from './EstadoSeparadoBadge';

const ETIQUETA_SECCION =
  'text-[11px] font-semibold uppercase tracking-[0.12em] text-tinta-suave';

function DatoCliente({ etiqueta, valor }: { etiqueta: string; valor: string | null }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium uppercase tracking-wide text-tinta-suave">
        {etiqueta}
      </dt>
      <dd className="mt-0.5 break-words text-sm text-tinta">{valor || '—'}</dd>
    </div>
  );
}

export function DetalleSeparado({
  separado,
  cajaAbierta,
  mensajeExito,
  onActualizado,
}: {
  separado: SeparadoHistorial;
  cajaAbierta: boolean;
  mensajeExito?: string;
  onActualizado: (separado: SeparadoHistorial, mensaje: string) => void;
}) {
  const anulado = separado.estado === 'ANULADO';
  const claseSaldo =
    separado.estado === 'VENCIDO'
      ? 'text-peligro'
      : separado.estado === 'PENDIENTE'
        ? 'text-alerta'
        : anulado
          ? 'text-tinta-suave'
          : 'text-tinta';

  return (
    <div>
      {mensajeExito ? (
        <p
          role="status"
          className="mb-3 rounded-xl border border-marca/20 bg-marca-suave px-3 py-2 text-sm font-medium text-marca"
        >
          {mensajeExito}
        </p>
      ) : null}

      <p className="text-xs text-tinta-suave">
        <span className="font-semibold text-tinta">{separado.numeroDocumento}</span> · Separado el{' '}
        {separado.fechaCreacionTexto} · {separado.abonosCount} de 3 abonos
      </p>

      <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start 2xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-4">
          <section aria-label="Cliente">
            <p className={ETIQUETA_SECCION}>Cliente</p>
            <div className="mt-2 rounded-xl border border-borde bg-superficie p-4">
              <p className="break-words text-sm font-semibold text-tinta">
                {separado.clienteNombre ?? 'Sin nombre'}
              </p>
              <dl className="mt-3 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                <DatoCliente etiqueta="Cédula" valor={separado.clienteCedula} />
                <DatoCliente etiqueta="Teléfono" valor={separado.clienteTelefono} />
                <DatoCliente etiqueta="Dirección" valor={separado.clienteDireccion} />
                <DatoCliente etiqueta="Correo" valor={separado.clienteCorreo} />
              </dl>
            </div>
          </section>

          <section aria-label="Productos">
            <p className={ETIQUETA_SECCION}>Productos</p>
            {separado.productos.length === 0 ? (
              <p className="mt-2 rounded-xl border border-borde bg-superficie px-3 py-3 text-sm text-tinta-suave">
                Sin productos registrados.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-borde/70 rounded-xl border border-borde bg-superficie px-3">
                {separado.productos.map((producto, indice) => (
                  <li
                    key={`${producto.productoId}-${indice}`}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="break-words text-sm font-medium text-tinta">
                        {producto.nombre}
                      </p>
                      <p className="text-xs text-tinta-suave">
                        {producto.codigo} · {producto.categoria}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-medium tabular-nums text-tinta">
                        {formatearCOP(producto.subtotal)}
                      </p>
                      <p className="text-xs tabular-nums text-tinta-suave">
                        {producto.cantidad} × {formatearCOP(producto.precioUnitario)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label="Historial de abonos">
            <p className={ETIQUETA_SECCION}>Historial de abonos</p>
            {separado.abonos.length === 0 ? (
              <p className="mt-2 rounded-xl border border-borde bg-superficie px-3 py-3 text-sm text-tinta-suave">
                Sin abonos registrados.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-borde/70 rounded-xl border border-borde bg-superficie px-3">
                {separado.abonos.map((abono) => (
                  <li
                    key={abono.id}
                    className="flex items-start justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-tinta">
                        {abono.numeroAbono === 1 ? 'Abono inicial' : `Abono ${abono.numeroAbono}`}
                      </p>
                      <p className="text-xs text-tinta-suave">
                        {abono.fechaTexto} · {etiquetaMetodoPago(abono.metodoPago)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-medium tabular-nums text-tinta">
                        {formatearCOP(abono.monto)}
                      </p>
                      <p className="text-xs tabular-nums text-tinta-suave">
                        Saldo restante: {formatearCOP(abono.saldoRestante)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-4">
          <section aria-label="Resumen del separado">
            <p className={ETIQUETA_SECCION}>Resumen</p>
            <dl className="mt-2 rounded-xl border border-borde bg-superficie px-3 text-sm">
              <div className="flex justify-between gap-3 py-2">
                <dt className="text-tinta-suave">Subtotal</dt>
                <dd className="tabular-nums text-tinta">{formatearCOP(separado.subtotal)}</dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-borde/70 py-2">
                <dt className="text-tinta-suave">Descuento</dt>
                <dd className="tabular-nums text-tinta">{formatearCOP(separado.descuento)}</dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-borde/70 py-2 font-semibold">
                <dt className="text-tinta">Total</dt>
                <dd className="tabular-nums text-tinta">{formatearCOP(separado.total)}</dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-borde/70 py-2">
                <dt className="text-tinta-suave">Abonado</dt>
                <dd className="tabular-nums text-tinta">{formatearCOP(separado.abonado)}</dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-borde/70 py-2 font-semibold">
                <dt className="text-tinta">Saldo</dt>
                <dd className={`tabular-nums ${claseSaldo}`}>
                  {anulado ? '—' : formatearCOP(separado.saldoPendiente)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-borde/70 py-2">
                <dt className="text-tinta-suave">Vence</dt>
                <dd className="text-right">
                  <span className="block tabular-nums text-tinta">
                    {anulado ? '—' : separado.fechaVencimientoTexto}
                  </span>
                  <span className="block text-[11px] text-tinta-suave">
                    {separado.vencimientoDetalle}
                  </span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-borde/70 py-2">
                <dt className="text-tinta-suave">Estado</dt>
                <dd>
                  <EstadoSeparadoBadge estado={separado.estado} />
                </dd>
              </div>
            </dl>
          </section>

          {separado.estado === 'PENDIENTE' || separado.estado === 'VENCIDO' ? (
            <AccionesSeparado
              separado={separado}
              cajaAbierta={cajaAbierta}
              onActualizado={onActualizado}
            />
          ) : separado.estado === 'PAGADO' ? (
            <p className="rounded-2xl border border-marca/20 bg-marca-suave px-4 py-3 text-sm text-marca">
              Separado pagado. No tiene saldo pendiente.
            </p>
          ) : (
            <p className="rounded-2xl border border-borde bg-fondo px-4 py-3 text-sm text-tinta-suave">
              Separado anulado. El stock volvió al inventario y los abonos se conservan en el
              historial. No se reembolsó dinero automáticamente.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
