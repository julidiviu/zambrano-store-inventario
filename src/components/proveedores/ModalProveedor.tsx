'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import {
  actualizarProveedor,
  crearProveedor,
  type ErroresProveedor,
} from '@/app/proveedores/actions';
import type { ProveedorFila } from '@/lib/proveedores';

const CLASES_INPUT =
  'w-full rounded-xl border bg-fondo px-3 py-2 text-sm text-tinta outline-none transition-colors placeholder:text-tinta-suave/70 focus:border-marca focus:ring-2 focus:ring-marca/15 disabled:cursor-not-allowed disabled:opacity-60';

function ErrorCampo({ id, mensaje }: { id: string; mensaje?: string }) {
  if (!mensaje) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-xs text-peligro">
      {mensaje}
    </p>
  );
}

export function ModalProveedor({
  modo,
  proveedor,
  onClose,
  onGuardado,
}: {
  modo: 'crear' | 'editar';
  proveedor?: ProveedorFila;
  onClose: () => void;
  onGuardado: () => void;
}) {
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const [nombre, setNombre] = useState(proveedor?.nombre ?? '');
  const [telefono, setTelefono] = useState(proveedor?.telefono ?? '');
  const [correo, setCorreo] = useState(proveedor?.correo ?? '');
  const [direccion, setDireccion] = useState(proveedor?.direccion ?? '');
  const [errores, setErrores] = useState<ErroresProveedor>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  const esEdicion = modo === 'editar';

  useEffect(() => {
    const dialogo = dialogoRef.current;
    if (dialogo && !dialogo.open) dialogo.showModal();
  }, []);

  function limpiarError(campo: keyof ErroresProveedor) {
    setErrorGeneral(null);
    setErrores((previos) => {
      if (!previos[campo]) return previos;
      const copia = { ...previos };
      delete copia[campo];
      return copia;
    });
  }

  function cerrar() {
    if (!pendiente) onClose();
  }

  function guardar() {
    if (!formRef.current || pendiente) return;
    setErrorGeneral(null);

    const formData = new FormData(formRef.current);
    startTransition(async () => {
      const resultado = esEdicion
        ? await actualizarProveedor(formData)
        : await crearProveedor(formData);

      if (!resultado.ok) {
        setErrores(resultado.errores ?? {});
        setErrorGeneral(resultado.error ?? null);
        return;
      }
      onGuardado();
    });
  }

  return (
    <dialog
      ref={dialogoRef}
      aria-labelledby="titulo-modal-proveedor"
      onCancel={(evento) => {
        evento.preventDefault();
        cerrar();
      }}
      onClick={(evento) => {
        if (evento.target === dialogoRef.current) cerrar();
      }}
      className="m-auto w-[calc(100%-1.5rem)] max-w-[560px] rounded-2xl border border-borde bg-superficie p-0 text-tinta shadow-2xl backdrop:bg-black/50"
    >
      <form
        ref={formRef}
        onSubmit={(evento) => {
          evento.preventDefault();
          guardar();
        }}
        noValidate
        className="flex max-h-[calc(100dvh-1.5rem)] flex-col"
      >
        {proveedor ? <input type="hidden" name="id" value={proveedor.id} /> : null}

        <div className="flex items-center justify-between gap-3 border-b border-borde px-5 py-4 sm:px-6">
          <h2 id="titulo-modal-proveedor" className="text-lg font-semibold text-tinta">
            {esEdicion ? 'Editar proveedor' : 'Nuevo proveedor'}
          </h2>
          <button
            type="button"
            onClick={cerrar}
            disabled={pendiente}
            aria-label="Cerrar"
            className="flex h-8 w-8 items-center justify-center rounded-full text-tinta-suave transition-colors hover:bg-fondo hover:text-tinta disabled:opacity-60"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-5 sm:px-6">
          {errorGeneral ? (
            <p
              role="alert"
              className="mb-4 rounded-xl border border-peligro/25 bg-peligro-suave px-3 py-2 text-sm text-peligro"
            >
              {errorGeneral}
            </p>
          ) : null}

          <div>
            <label htmlFor="proveedor-nombre" className="mb-1.5 block text-xs font-medium text-tinta">
              Nombre *
            </label>
            <input
              id="proveedor-nombre"
              name="nombre"
              type="text"
              autoComplete="off"
              maxLength={150}
              value={nombre}
              onChange={(evento) => {
                setNombre(evento.target.value);
                limpiarError('nombre');
              }}
              placeholder="Nombre del proveedor o empresa"
              aria-invalid={errores.nombre ? true : undefined}
              aria-describedby={errores.nombre ? 'proveedor-nombre-error' : undefined}
              className={`${CLASES_INPUT} ${errores.nombre ? 'border-peligro' : 'border-borde'}`}
            />
            <ErrorCampo id="proveedor-nombre-error" mensaje={errores.nombre} />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="proveedor-telefono"
                className="mb-1.5 block text-xs font-medium text-tinta"
              >
                Teléfono
              </label>
              <input
                id="proveedor-telefono"
                name="telefono"
                type="tel"
                autoComplete="off"
                maxLength={30}
                value={telefono}
                onChange={(evento) => {
                  setTelefono(evento.target.value);
                  limpiarError('telefono');
                }}
                placeholder="Teléfono de contacto"
                aria-invalid={errores.telefono ? true : undefined}
                aria-describedby={errores.telefono ? 'proveedor-telefono-error' : undefined}
                className={`${CLASES_INPUT} ${errores.telefono ? 'border-peligro' : 'border-borde'}`}
              />
              <ErrorCampo id="proveedor-telefono-error" mensaje={errores.telefono} />
            </div>

            <div>
              <label
                htmlFor="proveedor-correo"
                className="mb-1.5 block text-xs font-medium text-tinta"
              >
                Correo
              </label>
              <input
                id="proveedor-correo"
                name="correo"
                type="email"
                autoComplete="off"
                maxLength={150}
                value={correo}
                onChange={(evento) => {
                  setCorreo(evento.target.value);
                  limpiarError('correo');
                }}
                placeholder="proveedor@ejemplo.com"
                aria-invalid={errores.correo ? true : undefined}
                aria-describedby={errores.correo ? 'proveedor-correo-error' : undefined}
                className={`${CLASES_INPUT} ${errores.correo ? 'border-peligro' : 'border-borde'}`}
              />
              <ErrorCampo id="proveedor-correo-error" mensaje={errores.correo} />
            </div>
          </div>

          <div className="mt-4">
            <label
              htmlFor="proveedor-direccion"
              className="mb-1.5 block text-xs font-medium text-tinta"
            >
              Dirección
            </label>
            <input
              id="proveedor-direccion"
              name="direccion"
              type="text"
              autoComplete="off"
              maxLength={200}
              value={direccion}
              onChange={(evento) => {
                setDireccion(evento.target.value);
                limpiarError('direccion');
              }}
              placeholder="Dirección comercial"
              aria-invalid={errores.direccion ? true : undefined}
              aria-describedby={errores.direccion ? 'proveedor-direccion-error' : undefined}
              className={`${CLASES_INPUT} ${errores.direccion ? 'border-peligro' : 'border-borde'}`}
            />
            <ErrorCampo id="proveedor-direccion-error" mensaje={errores.direccion} />
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-borde px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
          <button
            type="button"
            onClick={cerrar}
            disabled={pendiente}
            className="rounded-xl border border-borde bg-superficie px-4 py-2.5 text-sm font-medium text-tinta-suave transition-colors hover:bg-fondo hover:text-tinta disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={pendiente}
            className="rounded-xl bg-marca-solida px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-marca-oscura disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pendiente
              ? 'Guardando…'
              : esEdicion
                ? 'Guardar cambios'
                : 'Guardar proveedor'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
