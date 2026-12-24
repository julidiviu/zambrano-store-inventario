'use client';

import Link from 'next/link';
import { useRef, useState, useTransition } from 'react';
import {
  registrarGasto,
  type ErroresGasto,
  type EstadoRegistrarGasto,
} from '@/app/gastos/actions';
import { formatearCOP } from '@/lib/formato';
import { METODOS_PAGO_UI, type MetodoPago } from '@/lib/pagos';

const MAX_ENTERO = 2_147_483_647;

const CLASES_INPUT =
  'w-full rounded-xl border bg-fondo px-3 py-2 text-sm text-tinta outline-none transition-colors placeholder:text-tinta-suave/70 focus:border-marca focus:ring-2 focus:ring-marca/15 disabled:cursor-not-allowed disabled:opacity-60';

function soloDigitos(valor: string) {
  return valor.replace(/\D/g, '').slice(0, 10);
}

export function FormularioGasto({
  cajaAbierta,
  categorias,
}: {
  cajaAbierta: boolean;
  categorias: readonly string[];
}) {
  const [concepto, setConcepto] = useState('');
  const [categoria, setCategoria] = useState('');
  const [monto, setMonto] = useState('');
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('EFECTIVO');
  const [notas, setNotas] = useState('');
  const [erroresLocales, setErroresLocales] = useState<ErroresGasto | null>(null);
  const [estado, setEstado] = useState<EstadoRegistrarGasto>({});
  const [pendiente, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const enviandoRef = useRef(false);

  const errores = erroresLocales ?? estado.errores ?? {};
  const deshabilitado = !cajaAbierta || pendiente;
  const etiquetaMetodo =
    METODOS_PAGO_UI.find((metodo) => metodo.valor === metodoPago)?.etiqueta ?? metodoPago;

  function limpiarErroresLocales() {
    if (erroresLocales) setErroresLocales(null);
  }

  function abrirConfirmacion() {
    const locales: ErroresGasto = {};

    if (!concepto.trim()) {
      locales.concepto = 'Ingresa el concepto del gasto.';
    }
    if (!categoria) {
      locales.categoria = 'Selecciona una categoría válida.';
    }

    const montoNumero = Number(monto);
    if (!monto || !/^\d+$/.test(monto) || montoNumero <= 0) {
      locales.monto = 'El monto debe ser mayor a 0.';
    } else if (montoNumero > MAX_ENTERO) {
      locales.monto = 'El monto es demasiado alto.';
    }

    if (Object.keys(locales).length > 0) {
      setErroresLocales(locales);
      return;
    }

    setErroresLocales(null);
    setEstado({});
    dialogoRef.current?.showModal();
  }

  function cerrarDialogo() {
    if (!pendiente) dialogoRef.current?.close();
  }

  function confirmarGasto() {
    if (!formRef.current || pendiente || enviandoRef.current) return;

    const formData = new FormData(formRef.current);
    enviandoRef.current = true;

    startTransition(async () => {
      try {
        const resultado = await registrarGasto({}, formData);
        if (!resultado.ok) {
          setEstado(resultado);
          if (resultado.errores) dialogoRef.current?.close();
          return;
        }

        setConcepto('');
        setMonto('');
        setNotas('');
        setEstado(resultado);
        dialogoRef.current?.close();
      } finally {
        enviandoRef.current = false;
      }
    });
  }

  return (
    <>
      <div>
        <h2 className="text-lg font-semibold text-tinta">Nuevo gasto</h2>

        {!cajaAbierta ? (
          <div
            role="status"
            className="mt-4 flex items-start gap-3 rounded-2xl border border-alerta/25 bg-alerta-suave px-4 py-3 text-sm text-alerta"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.7}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="mt-0.5 h-5 w-5 shrink-0"
              aria-hidden="true"
            >
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
            <p>
              <span className="font-semibold">La caja está cerrada.</span> Ábrela desde{' '}
              <Link href="/caja" className="font-medium underline underline-offset-2">
                Caja
              </Link>{' '}
              para registrar gastos.
            </p>
          </div>
        ) : null}

        <form
          ref={formRef}
          onSubmit={(evento) => {
            evento.preventDefault();
            abrirConfirmacion();
          }}
          className="mt-4"
          noValidate
        >
          <fieldset disabled={deshabilitado} className="min-w-0">
            <div>
              <label
                htmlFor="gasto-concepto"
                className="mb-1.5 block text-xs font-medium text-tinta"
              >
                Concepto *
              </label>
              <input
                id="gasto-concepto"
                name="concepto"
                type="text"
                autoComplete="off"
                required
                maxLength={150}
                value={concepto}
                onChange={(evento) => {
                  setConcepto(evento.target.value);
                  limpiarErroresLocales();
                }}
                placeholder="Ej. Arriendo local"
                aria-invalid={errores.concepto ? true : undefined}
                aria-describedby={errores.concepto ? 'gasto-concepto-error' : undefined}
                className={`${CLASES_INPUT} ${errores.concepto ? 'border-peligro' : 'border-borde'}`}
              />
              {errores.concepto ? (
                <p id="gasto-concepto-error" role="alert" className="mt-1.5 text-xs text-peligro">
                  {errores.concepto}
                </p>
              ) : null}
            </div>

            <div className="mt-4">
              <label
                htmlFor="gasto-categoria"
                className="mb-1.5 block text-xs font-medium text-tinta"
              >
                Categoría *
              </label>
              <select
                id="gasto-categoria"
                name="categoria"
                required
                value={categoria}
                onChange={(evento) => {
                  setCategoria(evento.target.value);
                  limpiarErroresLocales();
                }}
                aria-invalid={errores.categoria ? true : undefined}
                aria-describedby={errores.categoria ? 'gasto-categoria-error' : undefined}
                className={`${CLASES_INPUT} ${categoria ? '' : 'text-tinta-suave'} ${errores.categoria ? 'border-peligro' : 'border-borde'}`}
              >
                <option value="" disabled>
                  Selecciona una categoría
                </option>
                {categorias.map((nombre) => (
                  <option key={nombre} value={nombre} className="text-tinta">
                    {nombre}
                  </option>
                ))}
              </select>
              {errores.categoria ? (
                <p id="gasto-categoria-error" role="alert" className="mt-1.5 text-xs text-peligro">
                  {errores.categoria}
                </p>
              ) : null}
            </div>

            <div className="mt-4">
              <label
                htmlFor="gasto-monto"
                className="mb-1.5 block text-xs font-medium text-tinta"
              >
                Monto ($) *
              </label>
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-tinta-suave"
                >
                  $
                </span>
                <input
                  id="gasto-monto"
                  name="monto"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  required
                  value={monto}
                  onChange={(evento) => {
                    setMonto(soloDigitos(evento.target.value));
                    limpiarErroresLocales();
                  }}
                  onFocus={(evento) => evento.currentTarget.select()}
                  placeholder="0"
                  aria-invalid={errores.monto ? true : undefined}
                  aria-describedby={errores.monto ? 'gasto-monto-error' : undefined}
                  className={`${CLASES_INPUT} pl-7 tabular-nums ${errores.monto ? 'border-peligro' : 'border-borde'}`}
                />
              </div>
              {errores.monto ? (
                <p id="gasto-monto-error" role="alert" className="mt-1.5 text-xs text-peligro">
                  {errores.monto}
                </p>
              ) : null}
            </div>

            <fieldset className="mt-4">
              <legend className="mb-1.5 text-xs font-medium text-tinta">Método de pago *</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
                {METODOS_PAGO_UI.map((metodo) => (
                  <label key={metodo.valor} className="cursor-pointer">
                    <input
                      type="radio"
                      name="metodoPago"
                      value={metodo.valor}
                      checked={metodoPago === metodo.valor}
                      onChange={() => setMetodoPago(metodo.valor)}
                      className="peer sr-only"
                    />
                    <span className="block rounded-xl border border-borde bg-fondo px-3 py-2 text-center text-sm text-tinta transition-colors hover:border-marca/40 peer-checked:border-marca peer-checked:bg-marca-suave peer-checked:font-medium peer-checked:text-marca peer-focus-visible:ring-2 peer-focus-visible:ring-marca/30 peer-disabled:cursor-not-allowed peer-disabled:opacity-60">
                      {metodo.etiqueta}
                    </span>
                  </label>
                ))}
              </div>
              {estado.errores?.metodoPago ? (
                <p role="alert" className="mt-1.5 text-xs text-peligro">
                  {estado.errores.metodoPago}
                </p>
              ) : null}
            </fieldset>

            <div className="mt-4">
              <label htmlFor="gasto-notas" className="mb-1.5 block text-xs font-medium text-tinta">
                Notas (opcional)
              </label>
              <textarea
                id="gasto-notas"
                name="notas"
                rows={3}
                maxLength={500}
                value={notas}
                onChange={(evento) => {
                  setNotas(evento.target.value);
                  limpiarErroresLocales();
                }}
                aria-invalid={estado.errores?.notas ? true : undefined}
                aria-describedby={estado.errores?.notas ? 'gasto-notas-error' : undefined}
                className={`${CLASES_INPUT} resize-y ${estado.errores?.notas ? 'border-peligro' : 'border-borde'}`}
              />
              {estado.errores?.notas ? (
                <p id="gasto-notas-error" role="alert" className="mt-1.5 text-xs text-peligro">
                  {estado.errores.notas}
                </p>
              ) : null}
            </div>

            <p className="mt-3 text-xs leading-relaxed text-tinta-suave">
              Los gastos en efectivo se descuentan de la caja abierta.
            </p>

            {estado.ok ? (
              <p
                role="status"
                className="mt-4 rounded-xl border border-marca/20 bg-marca-suave px-3 py-2 text-sm text-marca"
              >
                Gasto registrado correctamente.
              </p>
            ) : null}

            <button
              type="submit"
              disabled={deshabilitado}
              className="mt-5 w-full rounded-xl bg-marca-solida px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-marca-oscura disabled:cursor-not-allowed disabled:opacity-60"
            >
              Registrar gasto
            </button>
          </fieldset>
        </form>
      </div>

      <dialog
        ref={dialogoRef}
        aria-labelledby="titulo-confirmar-gasto"
        aria-describedby="descripcion-confirmar-gasto"
        onCancel={(evento) => {
          if (pendiente) evento.preventDefault();
        }}
        onClick={(evento) => {
          if (evento.target === dialogoRef.current) cerrarDialogo();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-borde bg-superficie p-0 text-tinta shadow-2xl backdrop:bg-black/50"
      >
        <div className="p-5 sm:p-6">
          <h2 id="titulo-confirmar-gasto" className="text-lg font-semibold text-tinta">
            Confirmar gasto
          </h2>
          <p id="descripcion-confirmar-gasto" className="mt-1 text-sm text-tinta-suave">
            Revisa los datos antes de registrarlo.
          </p>

          <dl className="mt-4 grid gap-2 rounded-xl border border-borde bg-fondo px-4 py-3 text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="shrink-0 text-tinta-suave">Concepto</dt>
              <dd className="break-words text-right font-medium text-tinta">{concepto.trim()}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="shrink-0 text-tinta-suave">Categoría</dt>
              <dd className="text-right font-medium text-tinta">{categoria}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="shrink-0 text-tinta-suave">Monto</dt>
              <dd className="text-right font-semibold tabular-nums text-tinta">
                {formatearCOP(Number(monto))}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="shrink-0 text-tinta-suave">Método de pago</dt>
              <dd className="text-right font-medium text-tinta">{etiquetaMetodo}</dd>
            </div>
            {notas.trim() ? (
              <div className="flex items-baseline justify-between gap-3">
                <dt className="shrink-0 text-tinta-suave">Notas</dt>
                <dd className="whitespace-pre-wrap break-words text-right font-medium text-tinta">
                  {notas.trim()}
                </dd>
              </div>
            ) : null}
          </dl>

          {estado.error ? (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-peligro/25 bg-peligro-suave px-3 py-2 text-sm text-peligro"
            >
              {estado.error}
            </p>
          ) : null}

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={cerrarDialogo}
              disabled={pendiente}
              className="rounded-xl border border-borde bg-superficie px-4 py-2.5 text-sm font-medium text-tinta-suave transition-colors hover:bg-fondo hover:text-tinta disabled:cursor-not-allowed disabled:opacity-60"
            >
              Volver
            </button>
            <button
              type="button"
              onClick={confirmarGasto}
              disabled={pendiente}
              className="rounded-xl bg-marca-solida px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-marca-oscura disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pendiente ? 'Registrando gasto…' : 'Confirmar gasto'}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
