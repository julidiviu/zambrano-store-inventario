'use client';

import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import {
  anularSeparado,
  pagarSaldoSeparado,
  registrarAbonoSeparado,
  type ResultadoGestionSeparado,
} from '@/app/historial-separados/actions';
import { SelectorMetodoPago } from '@/components/venta/SelectorMetodoPago';
import { formatearCOP } from '@/lib/formato';
import type { SeparadoHistorial } from '@/lib/historial-separados';
import { etiquetaMetodoPago, type MetodoPago } from '@/lib/pagos';

type Confirmacion =
  | { tipo: 'abono'; monto: number; metodoPago: MetodoPago }
  | { tipo: 'total'; monto: number; metodoPago: MetodoPago }
  | { tipo: 'anulacion' };

type Props = {
  separado: SeparadoHistorial;
  cajaAbierta: boolean;
  onActualizado: (separado: SeparadoHistorial, mensaje: string) => void;
};

function textoArticulos(cantidad: number) {
  return `${cantidad} ${cantidad === 1 ? 'artículo' : 'artículos'}`;
}

export function AccionesSeparado({ separado, cajaAbierta, onActualizado }: Props) {
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('EFECTIVO');
  const [montoTexto, setMontoTexto] = useState('');
  const [errorMonto, setErrorMonto] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null);
  const [pendiente, setPendiente] = useState(false);
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const enviandoRef = useRef(false);

  const saldo = separado.saldoPendiente;
  const siguienteAbono = separado.abonosCount + 1;
  const sinAbonosDisponibles = separado.abonosCount >= 3;
  const esUltimoAbono = siguienteAbono >= 3 && !sinAbonosDisponibles;
  const abonosRestantes = Math.max(0, 3 - separado.abonosCount);
  const puedeGestionar = cajaAbierta && !sinAbonosDisponibles && saldo > 0;

  function abrirConfirmacion(datos: Confirmacion) {
    setErrorAccion(null);
    setConfirmacion(datos);
    dialogoRef.current?.showModal();
  }

  function cerrarDialogo() {
    if (enviandoRef.current) return;
    dialogoRef.current?.close();
  }

  function pedirAbono(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!puedeGestionar) return;

    if (!/^\d+$/.test(montoTexto) || Number(montoTexto) <= 0) {
      setErrorMonto('Ingresa un monto mayor a 0.');
      return;
    }

    const monto = Number(montoTexto);
    if (monto > saldo) {
      setErrorMonto(`El monto no puede superar el saldo pendiente de ${formatearCOP(saldo)}.`);
      return;
    }
    if (esUltimoAbono && monto !== saldo) {
      setErrorMonto('El tercer abono debe saldar la totalidad del saldo pendiente.');
      return;
    }

    setErrorMonto(null);
    abrirConfirmacion({ tipo: 'abono', monto, metodoPago });
  }

  function pedirPagoTotal() {
    if (!puedeGestionar) return;
    abrirConfirmacion({ tipo: 'total', monto: saldo, metodoPago });
  }

  function pedirAnulacion() {
    if (!cajaAbierta) return;
    abrirConfirmacion({ tipo: 'anulacion' });
  }

  async function confirmarAccion() {
    if (!confirmacion || enviandoRef.current) return;

    enviandoRef.current = true;
    setPendiente(true);
    setErrorAccion(null);

    let resultado: ResultadoGestionSeparado;
    if (confirmacion.tipo === 'abono') {
      resultado = await registrarAbonoSeparado({
        separadoId: separado.id,
        monto: confirmacion.monto,
        metodoPago: confirmacion.metodoPago,
        abonoEsperado: siguienteAbono,
        saldoEsperado: saldo,
      });
    } else if (confirmacion.tipo === 'total') {
      resultado = await pagarSaldoSeparado({
        separadoId: separado.id,
        metodoPago: confirmacion.metodoPago,
        abonoEsperado: siguienteAbono,
        saldoEsperado: saldo,
      });
    } else {
      resultado = await anularSeparado({
        separadoId: separado.id,
        abonoEsperado: siguienteAbono,
        saldoEsperado: saldo,
      });
    }

    enviandoRef.current = false;
    setPendiente(false);

    if (!resultado.ok) {
      setErrorAccion(resultado.error);
      return;
    }

    const actualizado = resultado.separado;
    const mensaje =
      confirmacion.tipo === 'anulacion'
        ? `Separado anulado. Se devolvieron ${textoArticulos(actualizado.articulos)} al inventario.`
        : actualizado.estado === 'PAGADO'
          ? 'Pago total registrado. El separado quedó pagado.'
          : `Abono #${actualizado.abonosCount} registrado. Saldo pendiente: ${formatearCOP(actualizado.saldoPendiente)}.`;

    dialogoRef.current?.close();
    setConfirmacion(null);
    setMontoTexto('');
    setErrorMonto(null);
    onActualizado(actualizado, mensaje);
  }

  const metodoConfirmado =
    confirmacion && confirmacion.tipo !== 'anulacion'
      ? etiquetaMetodoPago(confirmacion.metodoPago)
      : null;

  return (
    <section
      aria-label={`Acciones del separado ${separado.numeroDocumento}`}
      className="rounded-2xl border border-borde bg-superficie p-4 shadow-[var(--sombra-card)]"
    >
      <h3 className="text-base font-semibold text-tinta">Registrar abono</h3>

      {separado.estado === 'VENCIDO' ? (
        <p className="mt-3 rounded-xl border border-alerta/20 bg-alerta-suave px-3 py-2 text-xs text-alerta">
          Este separado está vencido. Aún puedes registrar abonos o pagar el saldo total.
        </p>
      ) : null}

      {!cajaAbierta ? (
        <p className="mt-3 rounded-xl border border-alerta/20 bg-alerta-suave px-3 py-2 text-xs text-alerta">
          La caja está cerrada. Ábrela para registrar abonos o anular el separado.{' '}
          <Link
            href="/caja"
            className="font-semibold underline decoration-alerta/40 underline-offset-2 hover:decoration-alerta"
          >
            Ir a Caja
          </Link>
        </p>
      ) : null}

      {sinAbonosDisponibles ? (
        <p className="mt-3 text-sm text-tinta-suave">
          Este separado ya tiene los 3 abonos permitidos.
        </p>
      ) : (
        <>
          {!esUltimoAbono ? (
            <form onSubmit={pedirAbono} className="mt-4">
              <label
                htmlFor={`abono-monto-${separado.id}`}
                className="mb-1.5 block text-xs text-tinta-suave"
              >
                Monto del abono ($)
              </label>
              <input
                id={`abono-monto-${separado.id}`}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={montoTexto}
                onChange={(evento) => {
                  setMontoTexto(evento.target.value.replace(/\D/g, '').slice(0, 10));
                  if (errorMonto) setErrorMonto(null);
                }}
                disabled={!puedeGestionar || pendiente}
                placeholder="0"
                aria-invalid={errorMonto ? true : undefined}
                aria-describedby={errorMonto ? `abono-monto-error-${separado.id}` : undefined}
                className={`w-full rounded-xl border bg-superficie px-3 py-2 text-right text-sm tabular-nums text-tinta outline-none transition-colors focus:border-marca focus:ring-2 focus:ring-marca/15 disabled:cursor-not-allowed disabled:opacity-60 ${
                  errorMonto ? 'border-peligro' : 'border-borde'
                }`}
              />
              {errorMonto ? (
                <p
                  id={`abono-monto-error-${separado.id}`}
                  role="alert"
                  className="mt-1.5 text-xs text-peligro"
                >
                  {errorMonto}
                </p>
              ) : (
                <p className="mt-1.5 text-[11px] text-tinta-suave">
                  Máximo {formatearCOP(saldo)}
                </p>
              )}

              <p className="mt-3 text-xs text-tinta-suave">Método de pago</p>
              <div className="mt-2">
                <SelectorMetodoPago
                  metodoPago={metodoPago}
                  onSeleccionar={setMetodoPago}
                  deshabilitado={!puedeGestionar || pendiente}
                  etiqueta="Método de pago del abono"
                />
              </div>

              <p className="mt-3 text-[11px] text-tinta-suave">
                Abonos registrados: {separado.abonosCount} de 3
                {abonosRestantes > 0
                  ? ` · ${abonosRestantes === 1 ? 'queda 1' : `quedan ${abonosRestantes}`}`
                  : ''}
              </p>

              <button
                type="submit"
                disabled={!puedeGestionar || pendiente}
                className="mt-3 w-full rounded-xl bg-marca-solida px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-marca-oscura disabled:cursor-not-allowed disabled:opacity-60"
              >
                Registrar abono
              </button>
            </form>
          ) : (
            <div className="mt-4">
              <p className="rounded-xl border border-borde bg-fondo px-3 py-2.5 text-xs text-tinta-suave">
                Este es el último abono disponible: debe saldar la totalidad del saldo pendiente
                de <span className="font-semibold text-tinta">{formatearCOP(saldo)}</span>.
              </p>

              <p className="mt-3 text-xs text-tinta-suave">Método de pago</p>
              <div className="mt-2">
                <SelectorMetodoPago
                  metodoPago={metodoPago}
                  onSeleccionar={setMetodoPago}
                  deshabilitado={!puedeGestionar || pendiente}
                  etiqueta="Método de pago del abono"
                />
              </div>

              <p className="mt-3 text-[11px] text-tinta-suave">
                Abonos registrados: {separado.abonosCount} de 3 · queda 1
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={pedirPagoTotal}
            disabled={!puedeGestionar || pendiente}
            className={`mt-2.5 w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              esUltimoAbono
                ? 'bg-marca-solida text-white hover:bg-marca-oscura'
                : 'border border-marca/40 bg-superficie text-marca hover:bg-marca-suave'
            }`}
          >
            Pagar saldo total {formatearCOP(saldo)}
          </button>
        </>
      )}

      <div className="mt-4 border-t border-borde pt-3">
        <button
          type="button"
          onClick={pedirAnulacion}
          disabled={!cajaAbierta || pendiente}
          className="w-full rounded-xl border border-peligro/30 bg-peligro-suave px-4 py-2.5 text-sm font-medium text-peligro transition-colors hover:bg-peligro/15 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Anular separado
        </button>
        <p className="mt-2 text-[11px] leading-relaxed text-tinta-suave">
          El stock vuelve al inventario. No se reembolsa dinero automáticamente; si decides
          devolverlo, regístralo como gasto en Devoluciones.
        </p>
      </div>

      <dialog
        ref={dialogoRef}
        aria-labelledby={`titulo-confirmar-${separado.id}`}
        aria-describedby={`descripcion-confirmar-${separado.id}`}
        onCancel={(evento) => {
          if (enviandoRef.current) evento.preventDefault();
        }}
        onClick={(evento) => {
          if (evento.target === dialogoRef.current) cerrarDialogo();
        }}
        onClose={() => {
          if (!enviandoRef.current) {
            setConfirmacion(null);
            setErrorAccion(null);
          }
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-borde bg-superficie p-0 text-tinta shadow-2xl backdrop:bg-black/50"
      >
        {confirmacion ? (
          <div className="p-5 sm:p-6">
            <h2
              id={`titulo-confirmar-${separado.id}`}
              className="text-lg font-semibold text-tinta"
            >
              {confirmacion.tipo === 'anulacion'
                ? 'Anular separado'
                : confirmacion.tipo === 'total'
                  ? 'Confirmar pago total'
                  : 'Confirmar abono'}
            </h2>

            <div
              id={`descripcion-confirmar-${separado.id}`}
              className="mt-2 space-y-2 text-sm text-tinta-suave"
            >
              {confirmacion.tipo === 'abono' ? (
                <>
                  <p>
                    ¿Registrar el abono #{siguienteAbono} por{' '}
                    <span className="font-semibold tabular-nums text-tinta">
                      {formatearCOP(confirmacion.monto)}
                    </span>{' '}
                    en <span className="font-medium text-tinta">{metodoConfirmado}</span>?
                  </p>
                  <p>
                    El saldo restante será{' '}
                    <span className="font-semibold tabular-nums text-tinta">
                      {formatearCOP(saldo - confirmacion.monto)}
                    </span>
                    .
                  </p>
                </>
              ) : confirmacion.tipo === 'total' ? (
                <p>
                  ¿Pagar el saldo total de{' '}
                  <span className="font-semibold tabular-nums text-tinta">
                    {formatearCOP(confirmacion.monto)}
                  </span>{' '}
                  en <span className="font-medium text-tinta">{metodoConfirmado}</span>? El
                  separado quedará pagado.
                </p>
              ) : (
                <>
                  <p>
                    Se devolverán{' '}
                    <span className="font-semibold text-tinta">
                      {textoArticulos(separado.articulos)}
                    </span>{' '}
                    al inventario. El saldo pendiente de{' '}
                    <span className="font-semibold tabular-nums text-tinta">
                      {formatearCOP(saldo)}
                    </span>{' '}
                    dejará de cobrarse y los abonos quedarán en el historial.
                  </p>
                  <p>
                    No se reembolsará dinero automáticamente. Si decides devolverlo, regístralo
                    como gasto en <span className="font-medium text-tinta">Devoluciones</span>.
                  </p>
                </>
              )}
            </div>

            {errorAccion ? (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-peligro/25 bg-peligro-suave px-3 py-2 text-sm text-peligro"
              >
                {errorAccion}
              </p>
            ) : null}

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={cerrarDialogo}
                disabled={pendiente}
                className="rounded-xl border border-borde bg-superficie px-4 py-2.5 text-sm font-medium text-tinta transition-colors hover:bg-fondo disabled:cursor-not-allowed disabled:opacity-60"
              >
                Volver
              </button>
              <button
                type="button"
                onClick={() => void confirmarAccion()}
                disabled={pendiente}
                className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                  confirmacion.tipo === 'anulacion'
                    ? 'border border-peligro/30 bg-peligro-suave text-peligro hover:bg-peligro/15'
                    : 'bg-marca-solida text-white hover:bg-marca-oscura'
                }`}
              >
                {pendiente
                  ? confirmacion.tipo === 'anulacion'
                    ? 'Anulando…'
                    : 'Registrando…'
                  : confirmacion.tipo === 'anulacion'
                    ? 'Anular separado'
                    : confirmacion.tipo === 'total'
                      ? 'Pagar saldo total'
                      : 'Registrar abono'}
              </button>
            </div>
          </div>
        ) : null}
      </dialog>
    </section>
  );
}
