'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition, type ChangeEvent } from 'react';
import { eliminarDatosSistema } from '@/app/respaldos/actions';
import { Card } from '@/components/ui/Card';
import {
  CONFIRMACION_ELIMINAR,
  formatearTamanoRespaldo,
  nombreRespaldo,
  type ResumenRespaldo,
} from '@/lib/respaldos';

export type UltimoRespaldo = {
  nombre: string;
  fechaTexto: string;
  tamanoTexto: string;
} | null;

type SelectorGuardar = (opciones: {
  suggestedName?: string;
  types?: { description?: string; accept: Record<string, string[]> }[];
}) => Promise<{
  createWritable: () => Promise<{
    write: (datos: Blob) => Promise<void>;
    close: () => Promise<void>;
  }>;
}>;

type Mensaje = { tipo: 'exito' | 'error'; texto: string };

const BOTON_PRIMARIO =
  'rounded-xl bg-marca-solida px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-marca-oscura disabled:cursor-not-allowed disabled:opacity-60';
const BOTON_SECUNDARIO =
  'rounded-xl border border-borde bg-superficie px-4 py-2.5 text-sm font-medium text-tinta transition-colors hover:bg-fondo disabled:cursor-not-allowed disabled:opacity-60';
const BOTON_PELIGRO =
  'rounded-xl border border-peligro/30 bg-peligro-suave px-4 py-2.5 text-sm font-medium text-peligro transition-colors hover:bg-peligro/15 disabled:cursor-not-allowed disabled:opacity-60';
const CLASES_INPUT =
  'w-full rounded-xl border border-borde bg-fondo px-3 py-2 text-sm text-tinta outline-none transition-colors placeholder:text-tinta-suave/70 focus:border-marca focus:ring-2 focus:ring-marca/15 disabled:cursor-not-allowed disabled:opacity-60';

function resumenImportado(resumen: ResumenRespaldo) {
  return `Copia importada: ${resumen.productos} ${
    resumen.productos === 1 ? 'producto' : 'productos'
  }, ${resumen.ventas} ${resumen.ventas === 1 ? 'venta' : 'ventas'}, ${resumen.separados} ${
    resumen.separados === 1 ? 'separado' : 'separados'
  }, ${resumen.clientes} ${resumen.clientes === 1 ? 'cliente' : 'clientes'} y ${resumen.fotos} ${
    resumen.fotos === 1 ? 'foto' : 'fotos'
  }.`;
}

function descargarBlob(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ClaseMensaje({ mensaje }: { mensaje: Mensaje }) {
  return (
    <p
      role={mensaje.tipo === 'error' ? 'alert' : 'status'}
      className={
        mensaje.tipo === 'error'
          ? 'rounded-xl border border-peligro/25 bg-peligro-suave px-3 py-2 text-sm text-peligro'
          : 'rounded-xl border border-marca/25 bg-marca-suave px-3 py-2 text-sm text-marca'
      }
    >
      {mensaje.texto}
    </p>
  );
}

export function PanelRespaldos({ ultimo }: { ultimo: UltimoRespaldo }) {
  const router = useRouter();
  const archivoRef = useRef<HTMLInputElement>(null);
  const dialogoImportarRef = useRef<HTMLDialogElement>(null);
  const dialogoEliminarRef = useRef<HTMLDialogElement>(null);

  const [creando, setCreando] = useState(false);
  const [mensajeCrear, setMensajeCrear] = useState<Mensaje | null>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [importando, setImportando] = useState(false);
  const [errorImportar, setErrorImportar] = useState<string | null>(null);
  const [mensajeImportar, setMensajeImportar] = useState<Mensaje | null>(null);
  const [pendienteEliminar, startTransition] = useTransition();
  const [confirmacion, setConfirmacion] = useState('');
  const [errorEliminar, setErrorEliminar] = useState<string | null>(null);
  const [mensajeEliminar, setMensajeEliminar] = useState<Mensaje | null>(null);

  async function crearCopia() {
    if (creando) return;
    setMensajeCrear(null);

    const ventana = window as unknown as { showSaveFilePicker?: SelectorGuardar };
    let manejador: Awaited<ReturnType<SelectorGuardar>> | null = null;

    if (typeof ventana.showSaveFilePicker === 'function') {
      try {
        manejador = await ventana.showSaveFilePicker({
          suggestedName: nombreRespaldo(new Date()),
          types: [
            {
              description: 'Copia de seguridad de Zambrano Store',
              accept: { 'application/zip': ['.zip'] },
            },
          ],
        });
      } catch (error) {
        if ((error as { name?: string } | null)?.name === 'AbortError') return;
        // Si el selector no está disponible, se continúa con la descarga normal.
      }
    }

    setCreando(true);
    try {
      const respuesta = await fetch('/api/respaldos/crear', { method: 'POST' });
      if (!respuesta.ok) {
        const datos = (await respuesta.json().catch(() => null)) as { error?: string } | null;
        throw new Error(datos?.error ?? 'No se pudo crear la copia de seguridad.');
      }

      const blob = await respuesta.blob();
      if (manejador) {
        const escritor = await manejador.createWritable();
        await escritor.write(blob);
        await escritor.close();
        setMensajeCrear({
          tipo: 'exito',
          texto: `Copia guardada en la carpeta seleccionada como ${respuesta.headers.get('X-Nombre-Archivo') ?? nombreRespaldo(new Date())}.`,
        });
      } else {
        const nombre = respuesta.headers.get('X-Nombre-Archivo') ?? nombreRespaldo(new Date());
        descargarBlob(blob, nombre);
        setMensajeCrear({
          tipo: 'exito',
          texto: `Copia descargada en la carpeta de descargas del navegador (${nombre}).`,
        });
      }
      router.refresh();
    } catch (error) {
      setMensajeCrear({
        tipo: 'error',
        texto:
          error instanceof Error ? error.message : 'No se pudo crear la copia de seguridad.',
      });
    } finally {
      setCreando(false);
    }
  }

  function seleccionarArchivo(evento: ChangeEvent<HTMLInputElement>) {
    setArchivo(evento.target.files?.[0] ?? null);
    setErrorImportar(null);
    setMensajeImportar(null);
  }

  function abrirImportar() {
    if (!archivo || importando) return;
    setErrorImportar(null);
    dialogoImportarRef.current?.showModal();
  }

  function cerrarImportar() {
    if (!importando) dialogoImportarRef.current?.close();
  }

  async function confirmarImportar() {
    if (!archivo || importando) return;
    setImportando(true);
    setErrorImportar(null);
    try {
      const respuesta = await fetch('/api/respaldos/importar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/zip' },
        body: archivo,
      });
      const datos = (await respuesta.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        resumen?: ResumenRespaldo;
      } | null;
      if (!respuesta.ok || !datos?.ok) {
        throw new Error(datos?.error ?? 'No se pudo importar la copia de seguridad.');
      }

      dialogoImportarRef.current?.close();
      setArchivo(null);
      if (archivoRef.current) archivoRef.current.value = '';
      setMensajeImportar({
        tipo: 'exito',
        texto: datos.resumen
          ? resumenImportado(datos.resumen)
          : 'Copia importada correctamente.',
      });
      setMensajeEliminar(null);
      router.refresh();
    } catch (error) {
      setErrorImportar(
        error instanceof Error ? error.message : 'No se pudo importar la copia de seguridad.',
      );
    } finally {
      setImportando(false);
    }
  }

  function abrirEliminar() {
    setConfirmacion('');
    setErrorEliminar(null);
    dialogoEliminarRef.current?.showModal();
  }

  function cerrarEliminar() {
    if (!pendienteEliminar) dialogoEliminarRef.current?.close();
  }

  function confirmarEliminar() {
    if (pendienteEliminar || confirmacion.trim() !== CONFIRMACION_ELIMINAR) return;
    setErrorEliminar(null);
    startTransition(async () => {
      const resultado = await eliminarDatosSistema(confirmacion);
      if (!resultado.ok) {
        setErrorEliminar(resultado.error);
        return;
      }
      dialogoEliminarRef.current?.close();
      setMensajeCrear(null);
      setMensajeImportar(null);
      setMensajeEliminar({ tipo: 'exito', texto: 'Se eliminaron todos los datos del sistema.' });
      router.refresh();
    });
  }

  return (
    <>
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <Card>
          <div className="flex flex-col gap-4">
            <div>
              <h2 className="text-[15px] font-semibold text-tinta">Crear copia de seguridad</h2>
              <p className="mt-1 text-sm text-tinta-suave">
                Genera un archivo .zip con todos los datos y las fotos de productos. Se abrirá el
                explorador para elegir la carpeta donde guardarla (por ejemplo, tu carpeta de Google
                Drive). El sistema conserva además la última copia para descargarla cuando quieras.
              </p>
            </div>

            {ultimo ? (
              <div className="rounded-xl border border-borde bg-fondo/60 px-4 py-3">
                <p className="text-xs text-tinta-suave">Última copia guardada en el sistema</p>
                <p className="mt-0.5 text-sm font-medium text-tinta">{ultimo.fechaTexto}</p>
                <p className="break-all text-xs text-tinta-suave tabular-nums">
                  {ultimo.nombre} · {ultimo.tamanoTexto}
                </p>
                <a
                  href="/api/respaldos/descargar"
                  download
                  className="mt-3 inline-flex items-center rounded-xl border border-borde bg-superficie px-3.5 py-2 text-sm font-medium text-tinta transition-colors hover:bg-fondo"
                >
                  Descargar última copia
                </a>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-borde px-4 py-3 text-sm text-tinta-suave">
                Todavía no hay ninguna copia guardada en el sistema.
              </p>
            )}

            <div>
              <button
                type="button"
                onClick={crearCopia}
                disabled={creando}
                className={BOTON_PRIMARIO}
              >
                {creando ? 'Creando copia…' : 'Crear copia de seguridad'}
              </button>
            </div>

            {mensajeCrear ? <ClaseMensaje mensaje={mensajeCrear} /> : null}
            <p className="text-xs text-tinta-suave">
              La copia contiene datos personales de clientes: guárdala en un lugar seguro.
            </p>
          </div>
        </Card>

        <Card>
          <div className="flex flex-col gap-4">
            <div>
              <h2 className="text-[15px] font-semibold text-tinta">Importar copia de seguridad</h2>
              <p className="mt-1 text-sm text-tinta-suave">
                Restaura una copia .zip creada por el sistema. Reemplaza todos los datos actuales
                (productos, ventas, caja, clientes y fotos) por los de la copia.
              </p>
            </div>

            <input
              ref={archivoRef}
              type="file"
              accept=".zip,application/zip"
              className="hidden"
              onChange={seleccionarArchivo}
            />
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => archivoRef.current?.click()}
                disabled={importando}
                className={`${BOTON_SECUNDARIO} shrink-0`}
              >
                Seleccionar archivo
              </button>
              <p className="min-w-0 flex-1 break-all text-sm text-tinta-suave">
                {archivo
                  ? `${archivo.name} · ${formatearTamanoRespaldo(archivo.size)}`
                  : 'Ningún archivo seleccionado (.zip)'}
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={abrirImportar}
                disabled={!archivo || importando}
                className={BOTON_PRIMARIO}
              >
                Importar copia
              </button>
            </div>

            {mensajeImportar ? <ClaseMensaje mensaje={mensajeImportar} /> : null}
          </div>
        </Card>

        <Card className="border-peligro/30 lg:col-span-2">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-[720px]">
              <h2 className="text-[15px] font-semibold text-peligro">Eliminar todos los datos</h2>
              <p className="mt-1 text-sm text-tinta-suave">
                Borra todos los datos, las fotos y la copia interna del sistema, y reinicia los
                consecutivos. <span className="font-medium text-tinta">No borra</span> los archivos
                que hayas guardado fuera del sistema (por ejemplo, en Google Drive).
              </p>
            </div>
            <button
              type="button"
              onClick={abrirEliminar}
              disabled={pendienteEliminar}
              className={`${BOTON_PELIGRO} shrink-0`}
            >
              Eliminar todos los datos
            </button>
          </div>
          {mensajeEliminar ? (
            <div className="mt-4">
              <ClaseMensaje mensaje={mensajeEliminar} />
            </div>
          ) : null}
        </Card>
      </div>

      <dialog
        ref={dialogoImportarRef}
        aria-labelledby="titulo-importar-respaldo"
        aria-describedby="descripcion-importar-respaldo"
        onCancel={(evento) => {
          evento.preventDefault();
          cerrarImportar();
        }}
        onClick={(evento) => {
          if (evento.target === dialogoImportarRef.current) cerrarImportar();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-borde bg-superficie p-0 text-tinta shadow-2xl backdrop:bg-black/50"
      >
        <div className="p-5 sm:p-6">
          <h2 id="titulo-importar-respaldo" className="text-lg font-semibold text-tinta">
            Importar copia de seguridad
          </h2>
          <p id="descripcion-importar-respaldo" className="mt-2 text-sm text-tinta-suave">
            Se reemplazarán{' '}
            <span className="font-semibold text-tinta">todos los datos actuales</span> (productos,
            ventas, caja, clientes y fotos) por los de la copia
            {archivo ? (
              <>
                {' '}
                <span className="break-all font-medium text-tinta">{archivo.name}</span>
              </>
            ) : null}
            . Esta acción no se puede deshacer.
          </p>

          {errorImportar ? (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-peligro/25 bg-peligro-suave px-3 py-2 text-sm text-peligro"
            >
              {errorImportar}
            </p>
          ) : null}

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={cerrarImportar}
              disabled={importando}
              className={BOTON_SECUNDARIO}
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={confirmarImportar}
              disabled={importando}
              className={BOTON_PRIMARIO}
            >
              {importando ? 'Importando…' : 'Importar y reemplazar'}
            </button>
          </div>
        </div>
      </dialog>

      <dialog
        ref={dialogoEliminarRef}
        aria-labelledby="titulo-eliminar-datos"
        aria-describedby="descripcion-eliminar-datos"
        onCancel={(evento) => {
          evento.preventDefault();
          cerrarEliminar();
        }}
        onClick={(evento) => {
          if (evento.target === dialogoEliminarRef.current) cerrarEliminar();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-borde bg-superficie p-0 text-tinta shadow-2xl backdrop:bg-black/50"
      >
        <div className="p-5 sm:p-6">
          <h2 id="titulo-eliminar-datos" className="text-lg font-semibold text-peligro">
            Eliminar todos los datos
          </h2>
          <p id="descripcion-eliminar-datos" className="mt-2 text-sm text-tinta-suave">
            Se borrarán{' '}
            <span className="font-semibold text-tinta">
              todos los datos, las fotos y la copia interna
            </span>{' '}
            del sistema, y los consecutivos volverán a empezar en V-0001 y SEP-0001. Los archivos
            que hayas guardado fuera del sistema no se tocan. Esta acción no se puede deshacer.
          </p>

          <div className="mt-4">
            <label
              htmlFor="confirmacion-eliminar"
              className="mb-1.5 block text-xs font-medium text-tinta"
            >
              Escribe {CONFIRMACION_ELIMINAR} para confirmar
            </label>
            <input
              id="confirmacion-eliminar"
              type="text"
              autoComplete="off"
              value={confirmacion}
              onChange={(evento) => {
                setConfirmacion(evento.target.value);
                setErrorEliminar(null);
              }}
              disabled={pendienteEliminar}
              placeholder={CONFIRMACION_ELIMINAR}
              className={CLASES_INPUT}
            />
          </div>

          {errorEliminar ? (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-peligro/25 bg-peligro-suave px-3 py-2 text-sm text-peligro"
            >
              {errorEliminar}
            </p>
          ) : null}

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={cerrarEliminar}
              disabled={pendienteEliminar}
              className={BOTON_SECUNDARIO}
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={confirmarEliminar}
              disabled={pendienteEliminar || confirmacion.trim() !== CONFIRMACION_ELIMINAR}
              className={BOTON_PELIGRO}
            >
              {pendienteEliminar ? 'Eliminando…' : 'Eliminar todos los datos'}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
