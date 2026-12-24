'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { registrarSeparado } from '@/app/separados/actions';
import type { CategoriaProducto, CursorCatalogo, ProductoCatalogo } from '@/lib/productos';
import { formatearCOP, formatearDiaMesBogota } from '@/lib/formato';
import { METODOS_PAGO_UI, type MetodoPago } from '@/lib/pagos';
import { calcularVencimientoSeparado } from '@/lib/separados';
import { Badge } from '@/components/ui/Badge';
import { CatalogoProductos } from '@/components/catalogo/CatalogoProductos';
import {
  esquemaBorradorSeparado,
  type BorradorSeparado,
} from '@/components/venta/borradores';
import { CampoDescuento } from '@/components/venta/CampoDescuento';
import { CLASES_INPUT } from '@/components/venta/estilos';
import { ListaCarrito, type ItemCarrito } from '@/components/venta/ListaCarrito';
import { SelectorMetodoPago } from '@/components/venta/SelectorMetodoPago';
import { useBorrador } from '@/components/venta/useBorrador';

type Props = {
  categorias: CategoriaProducto[];
  productosIniciales: ProductoCatalogo[];
  cursorInicial: CursorCatalogo | null;
  cajaAbierta: boolean;
};

const BORRADOR_SEPARADO_INICIAL: BorradorSeparado = {
  items: [],
  cedula: '',
  nombre: '',
  telefono: '',
  correo: '',
  direccion: '',
  clienteEncontrado: null,
  descuento: '0',
  metodoPago: 'EFECTIVO',
  abono: '',
};

export function Separados({ categorias, productosIniciales, cursorInicial, cajaAbierta }: Props) {
  const [recarga, setRecarga] = useState(0);
  const [items, setItems] = useState<ItemCarrito[]>([]);
  const [cedula, setCedula] = useState('');
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [correo, setCorreo] = useState('');
  const [direccion, setDireccion] = useState('');
  const [buscandoCliente, setBuscandoCliente] = useState(false);
  const [clienteEncontrado, setClienteEncontrado] = useState<boolean | null>(null);
  const [descuento, setDescuento] = useState('0');
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('EFECTIVO');
  const [abono, setAbono] = useState('');
  const [errorSeparado, setErrorSeparado] = useState<string | null>(null);
  const [separadoRegistrado, setSeparadoRegistrado] = useState<{
    numeroDocumento: string;
    abono: number;
    saldoPendiente: number;
    fechaVencimiento: Date;
  } | null>(null);
  const [cobrando, startTransition] = useTransition();
  const cobrandoRef = useRef(false);
  const dialogoConfirmacionRef = useRef<HTMLDialogElement>(null);
  const cedulaConsultadaRef = useRef<string | null>(null);

  const hidratado = useBorrador<BorradorSeparado>({
    clave: 'borrador-separados',
    valorInicial: BORRADOR_SEPARADO_INICIAL,
    valor: {
      items,
      cedula,
      nombre,
      telefono,
      correo,
      direccion,
      clienteEncontrado,
      descuento,
      metodoPago,
      abono,
    },
    aplicar: (borrador) => {
      setItems(borrador.items);
      setCedula(borrador.cedula);
      setNombre(borrador.nombre);
      setTelefono(borrador.telefono);
      setCorreo(borrador.correo);
      setDireccion(borrador.direccion);
      setClienteEncontrado(borrador.clienteEncontrado);
      setDescuento(borrador.descuento);
      setMetodoPago(borrador.metodoPago);
      setAbono(borrador.abono);
      setBuscandoCliente(false);
      cedulaConsultadaRef.current =
        borrador.cedula.trim() &&
        (borrador.nombre.trim() ||
          borrador.telefono.trim() ||
          borrador.correo.trim() ||
          borrador.direccion.trim())
          ? borrador.cedula.trim()
          : null;
    },
    esquema: esquemaBorradorSeparado,
  });

  useEffect(() => {
    if (!hidratado) return;

    const cedulaLimpia = cedula.trim();
    if (!cedulaLimpia || cedulaLimpia === cedulaConsultadaRef.current) return;
    cedulaConsultadaRef.current = cedulaLimpia;

    const control = new AbortController();

    const timer = setTimeout(() => {
      fetch(`/api/clientes?cedula=${encodeURIComponent(cedulaLimpia)}`, {
        signal: control.signal,
      })
        .then(async (respuesta) => {
          if (!respuesta.ok) throw new Error('Error al buscar cliente');
          return (await respuesta.json()) as {
            cliente: {
              nombre: string | null;
              telefono: string | null;
              correo: string | null;
              direccion: string | null;
            } | null;
          };
        })
        .then((datos) => {
          if (control.signal.aborted) return;
          if (datos.cliente) {
            setNombre(datos.cliente.nombre ?? '');
            setTelefono(datos.cliente.telefono ?? '');
            setCorreo(datos.cliente.correo ?? '');
            setDireccion(datos.cliente.direccion ?? '');
            setClienteEncontrado(true);
          } else {
            setClienteEncontrado(false);
          }
        })
        .catch(() => {
          if (!control.signal.aborted) setClienteEncontrado(false);
        })
        .finally(() => {
          if (!control.signal.aborted) setBuscandoCliente(false);
        });
    }, 350);

    return () => {
      clearTimeout(timer);
      control.abort();
    };
  }, [cedula, hidratado]);

  function agregarProducto(producto: ProductoCatalogo) {
    if (!cajaAbierta || producto.stock === 0) return;
    setSeparadoRegistrado(null);
    setErrorSeparado(null);
    setItems((previos) => {
      const existente = previos.find((item) => item.producto.id === producto.id);
      if (existente) {
        if (existente.cantidad >= producto.stock) return previos;
        return previos.map((item) =>
          item.producto.id === producto.id
            ? { ...item, cantidad: item.cantidad + 1 }
            : item,
        );
      }
      return [...previos, { producto, cantidad: 1 }];
    });
  }

  function cambiarCantidad(id: number, delta: number) {
    setErrorSeparado(null);
    setItems((previos) =>
      previos.flatMap((item) => {
        if (item.producto.id !== id) return [item];
        const nuevaCantidad = item.cantidad + delta;
        if (nuevaCantidad <= 0) return [];
        if (nuevaCantidad > item.producto.stock) return [item];
        return [{ ...item, cantidad: nuevaCantidad }];
      }),
    );
  }

  function cambiarCedula(valor: string) {
    setCedula(valor);
    setNombre('');
    setTelefono('');
    setCorreo('');
    setDireccion('');
    setClienteEncontrado(null);
    setBuscandoCliente(valor.trim() !== '');
    cedulaConsultadaRef.current = null;
  }

  function cambiarAbono(valor: string) {
    const soloDigitos = valor.replace(/\D/g, '');
    setAbono(soloDigitos === '' ? '' : String(Number(soloDigitos)));
  }

  function limpiarFormulario() {
    setItems([]);
    setCedula('');
    setNombre('');
    setTelefono('');
    setCorreo('');
    setDireccion('');
    setClienteEncontrado(null);
    setBuscandoCliente(false);
    setDescuento('0');
    setMetodoPago('EFECTIVO');
    setAbono('');
    setErrorSeparado(null);
  }

  const subtotal = items.reduce(
    (total, item) => total + item.producto.precioVenta * item.cantidad,
    0,
  );
  const descuentoNumero = descuento === '' ? 0 : Number(descuento);
  const descuentoExcede = descuentoNumero > subtotal;
  const descuentoValido = !descuentoExcede && descuentoNumero >= 0;
  const total = subtotal - (descuentoExcede ? 0 : descuentoNumero);
  const metodoPagoEtiqueta =
    METODOS_PAGO_UI.find((metodo) => metodo.valor === metodoPago)?.etiqueta ??
    metodoPago;

  const abonoNumero = abono === '' ? 0 : Number(abono);
  const abonoMayorCero = abonoNumero > 0;
  const abonoValido = abonoMayorCero && abonoNumero < total;
  const saldoPendiente = abonoValido ? total - abonoNumero : total;
  const errorAbono =
    abonoMayorCero && abonoNumero >= total ? 'El abono debe ser menor que el total.' : null;
  const vencimiento = calcularVencimientoSeparado(new Date());

  const cedulaLimpia = cedula.trim();
  const clienteValido = Boolean(
    cedulaLimpia && nombre.trim() && telefono.trim() && direccion.trim(),
  );
  const faltanDatosCliente =
    Boolean(cedulaLimpia) &&
    !buscandoCliente &&
    (!nombre.trim() || !telefono.trim() || !direccion.trim());
  const camposClienteHabilitados =
    cajaAbierta && Boolean(cedulaLimpia) && !buscandoCliente;

  const puedeCobrar =
    cajaAbierta && items.length > 0 && clienteValido && descuentoValido && abonoValido;
  const motivoCobro = !cajaAbierta
    ? 'Abre la caja para poder cobrar.'
    : items.length === 0
      ? 'Agrega productos al carrito.'
      : !clienteValido
        ? 'Completa cédula, nombre, teléfono y dirección del cliente.'
        : !descuentoValido
          ? 'El descuento no puede superar el subtotal.'
          : !abonoMayorCero
            ? 'Ingresa un abono inicial mayor a 0.'
            : !abonoValido
              ? 'El abono inicial debe ser menor que el total.'
              : undefined;

  function abrirConfirmacion() {
    if (!puedeCobrar || cobrandoRef.current) return;

    setErrorSeparado(null);
    setSeparadoRegistrado(null);
    dialogoConfirmacionRef.current?.showModal();
  }

  function cerrarConfirmacion() {
    if (cobrandoRef.current) return;

    setErrorSeparado(null);
    dialogoConfirmacionRef.current?.close();
  }

  function confirmarAbono() {
    if (!puedeCobrar || cobrandoRef.current) return;

    cobrandoRef.current = true;
    setErrorSeparado(null);

    startTransition(async () => {
      try {
        const resultado = await registrarSeparado({
          items: items.map(({ producto, cantidad }) => ({
            productoId: producto.id,
            cantidad,
          })),
          cedula: cedulaLimpia,
          nombre,
          telefono,
          correo,
          direccion,
          descuento: descuentoNumero,
          metodoPago,
          abono: abonoNumero,
        });

        if (resultado.ok) {
          dialogoConfirmacionRef.current?.close();
          setSeparadoRegistrado({
            numeroDocumento: resultado.numeroDocumento,
            abono: resultado.abono,
            saldoPendiente: resultado.saldoPendiente,
            fechaVencimiento: new Date(resultado.fechaVencimiento),
          });
          limpiarFormulario();
          setRecarga((valor) => valor + 1);
        } else {
          setErrorSeparado(resultado.error);
        }
      } catch (error) {
        console.error('No se pudo registrar el separado:', error);
        setErrorSeparado('No se pudo registrar el separado. Intenta de nuevo.');
      } finally {
        cobrandoRef.current = false;
      }
    });
  }

  return (
    <div>
      {!cajaAbierta ? (
        <div
          role="status"
          className="mb-5 flex items-start gap-3 rounded-2xl border border-alerta/25 bg-alerta-suave px-4 py-3 text-sm text-alerta"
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
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v5M12 16h.01" />
          </svg>
          <p>
            <span className="font-semibold">Caja cerrada.</span> Abre la caja desde el{' '}
            <Link
              href="/caja"
              className="font-semibold underline decoration-alerta/40 underline-offset-2 transition-colors hover:decoration-alerta"
            >
              módulo Caja
            </Link>{' '}
            para poder agregar productos y registrar separados.
          </p>
        </div>
      ) : null}

      {separadoRegistrado ? (
        <div
          role="status"
          className="mb-5 flex items-start gap-3 rounded-2xl border border-marca/20 bg-marca-suave px-4 py-3 text-sm text-marca"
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
            <circle cx="12" cy="12" r="9" />
            <path d="m8 12 2.7 2.7L16 9.3" />
          </svg>
          <p>
            <span className="font-semibold">
              Separado {separadoRegistrado.numeroDocumento} registrado.
            </span>{' '}
            Abono inicial: {formatearCOP(separadoRegistrado.abono)}. Saldo pendiente:{' '}
            {formatearCOP(separadoRegistrado.saldoPendiente)}. Vence el{' '}
            {formatearDiaMesBogota(separadoRegistrado.fechaVencimiento, true)}.
          </p>
        </div>
      ) : null}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_360px]">
        <CatalogoProductos
          categorias={categorias}
          productosIniciales={productosIniciales}
          cursorInicial={cursorInicial}
          habilitado={cajaAbierta}
          mensajeDeshabilitado="Abre la caja para separar"
          onAgregar={agregarProducto}
          recarga={recarga}
        />

        <aside
          aria-label="Carrito del separado"
          className="rounded-2xl border border-borde bg-superficie p-4 shadow-[var(--sombra-card)] sm:p-5 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-9rem)] lg:overflow-y-auto lg:overscroll-contain"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-tinta">Carrito del separado</h2>
            <button
              type="button"
              onClick={limpiarFormulario}
              disabled={!cajaAbierta}
              className="rounded-lg border border-borde bg-fondo px-3 py-1.5 text-xs font-medium text-tinta-suave transition-colors hover:text-tinta disabled:cursor-not-allowed disabled:opacity-50"
            >
              Limpiar
            </button>
          </div>

          <ListaCarrito
            items={items}
            habilitado={cajaAbierta}
            onCambiarCantidad={cambiarCantidad}
          />

          <div className="mt-3 border-t border-borde pt-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-tinta-suave">Cliente</p>
              {buscandoCliente ? (
                <span className="text-[11px] text-tinta-suave">Buscando...</span>
              ) : clienteEncontrado === true ? (
                <Badge variante="exito">Cliente encontrado</Badge>
              ) : clienteEncontrado === false && cedulaLimpia ? (
                <Badge variante="neutro">Nuevo cliente</Badge>
              ) : null}
            </div>

            <div className="mt-2 grid gap-2">
              <div>
                <label
                  htmlFor="cedula-separado"
                  className="mb-1 block text-[11px] font-medium text-tinta-suave"
                >
                  Cédula <span className="text-peligro">*</span>
                </label>
                <input
                  id="cedula-separado"
                  type="text"
                  value={cedula}
                  onChange={(evento) => cambiarCedula(evento.target.value)}
                  disabled={!cajaAbierta}
                  aria-label="Cédula del cliente"
                  placeholder="Cédula"
                  inputMode="numeric"
                  autoComplete="off"
                  className={CLASES_INPUT}
                />
              </div>

              <div>
                <label
                  htmlFor="nombre-separado"
                  className="mb-1 block text-[11px] font-medium text-tinta-suave"
                >
                  Nombre completo <span className="text-peligro">*</span>
                </label>
                <input
                  id="nombre-separado"
                  type="text"
                  value={nombre}
                  onChange={(evento) => setNombre(evento.target.value)}
                  disabled={!camposClienteHabilitados}
                  aria-label="Nombre del cliente"
                  placeholder="Nombre completo"
                  autoComplete="off"
                  className={CLASES_INPUT}
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="min-w-0">
                  <label
                    htmlFor="telefono-separado"
                    className="mb-1 block text-[11px] font-medium text-tinta-suave"
                  >
                    Teléfono <span className="text-peligro">*</span>
                  </label>
                  <input
                    id="telefono-separado"
                    type="text"
                    value={telefono}
                    onChange={(evento) => setTelefono(evento.target.value)}
                    disabled={!camposClienteHabilitados}
                    aria-label="Teléfono del cliente"
                    placeholder="300 123 4567"
                    inputMode="tel"
                    autoComplete="off"
                    className={CLASES_INPUT}
                  />
                </div>
                <div className="min-w-0">
                  <label
                    htmlFor="correo-separado"
                    className="mb-1 block text-[11px] font-medium text-tinta-suave"
                  >
                    Correo
                  </label>
                  <input
                    id="correo-separado"
                    type="email"
                    value={correo}
                    onChange={(evento) => setCorreo(evento.target.value)}
                    disabled={!camposClienteHabilitados}
                    aria-label="Correo del cliente"
                    placeholder="correo@correo.com"
                    autoComplete="off"
                    className={CLASES_INPUT}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="direccion-separado"
                  className="mb-1 block text-[11px] font-medium text-tinta-suave"
                >
                  Dirección <span className="text-peligro">*</span>
                </label>
                <input
                  id="direccion-separado"
                  type="text"
                  value={direccion}
                  onChange={(evento) => setDireccion(evento.target.value)}
                  disabled={!camposClienteHabilitados}
                  aria-label="Dirección del cliente"
                  placeholder="Calle 45 # 12-30, Bogotá"
                  autoComplete="off"
                  className={CLASES_INPUT}
                />
              </div>
            </div>

            {faltanDatosCliente ? (
              <p className="mt-1.5 text-[11px] text-alerta">
                Completa nombre, teléfono y dirección del cliente.
              </p>
            ) : null}
            <p className="mt-1.5 text-[11px] text-tinta-suave">
              Cédula, nombre, teléfono y dirección son obligatorios. El correo es opcional.
            </p>
          </div>

          <div className="mt-4 border-t border-borde pt-4">
            <CampoDescuento
              id="descuento-separado"
              valor={descuento}
              onCambiar={setDescuento}
              deshabilitado={!cajaAbierta}
              error={descuentoExcede ? 'El descuento no puede superar el subtotal.' : null}
            />

            <p className="mt-3 text-xs text-tinta-suave">Método de pago del abono</p>
            <div className="mt-2">
              <SelectorMetodoPago
                metodoPago={metodoPago}
                onSeleccionar={setMetodoPago}
                deshabilitado={!cajaAbierta}
                etiqueta="Método de pago del abono"
              />
            </div>

            <div className="mt-4 flex items-baseline justify-between gap-3">
              <span className="text-xs text-tinta-suave">Total</span>
              <span className="text-2xl font-semibold tracking-tight tabular-nums text-tinta">
                {formatearCOP(total)}
              </span>
            </div>

            <div className="mt-3 rounded-xl border border-borde bg-fondo px-3 py-3">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="abono-separado" className="text-xs text-tinta-suave">
                  Abono ($)
                </label>
                <input
                  id="abono-separado"
                  type="text"
                  inputMode="numeric"
                  value={abono}
                  onChange={(evento) => cambiarAbono(evento.target.value)}
                  disabled={!cajaAbierta}
                  placeholder="0"
                  aria-label="Abono inicial"
                  className="w-32 rounded-xl border border-borde bg-superficie px-3 py-1.5 text-right text-sm text-tinta outline-none transition-colors focus:border-marca disabled:cursor-not-allowed disabled:opacity-60"
                />
              </div>
              {errorAbono ? (
                <p role="alert" className="mt-1.5 text-right text-[11px] text-peligro">
                  {errorAbono}
                </p>
              ) : null}
              <div className="mt-3 flex items-baseline justify-between gap-3">
                <span className="text-xs text-tinta-suave">Saldo pendiente</span>
                <span className="text-sm font-semibold tabular-nums text-tinta">
                  {formatearCOP(saldoPendiente)}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-tinta-suave">
                Vence el {formatearDiaMesBogota(vencimiento, true)} (30 días)
              </p>
            </div>

            <button
              type="button"
              onClick={abrirConfirmacion}
              disabled={!puedeCobrar}
              title={puedeCobrar ? undefined : motivoCobro}
              className="mt-3 w-full rounded-xl bg-marca-solida px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-marca-oscura disabled:cursor-not-allowed disabled:opacity-60"
            >
              {abonoValido
                ? `Cobrar abono ${formatearCOP(abonoNumero)}`
                : 'Cobrar abono'}
            </button>
          </div>
        </aside>
      </div>

      <dialog
        ref={dialogoConfirmacionRef}
        aria-labelledby="titulo-confirmar-separado"
        aria-describedby="descripcion-confirmar-separado"
        onCancel={(evento) => {
          if (cobrandoRef.current) evento.preventDefault();
        }}
        onClick={(evento) => {
          if (evento.target === dialogoConfirmacionRef.current) cerrarConfirmacion();
        }}
        onClose={() => {
          if (!cobrandoRef.current) setErrorSeparado(null);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-borde bg-superficie p-0 text-tinta shadow-2xl backdrop:bg-black/50"
      >
        <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
          <div className="min-h-0 overflow-y-auto p-5 sm:p-6">
            <h2 id="titulo-confirmar-separado" className="text-lg font-semibold text-tinta">
              Confirmar separado
            </h2>
            <p
              id="descripcion-confirmar-separado"
              className="mt-1 text-sm text-tinta-suave"
            >
              Revisa el resumen antes de registrar el separado y el abono inicial.
            </p>

            <dl className="mt-4 grid gap-3 rounded-xl border border-borde bg-fondo px-4 py-3 text-sm">
              <div className="flex items-start justify-between gap-3">
                <dt className="shrink-0 text-tinta-suave">Cliente</dt>
                <dd className="text-right font-medium text-tinta">
                  {nombre.trim()} · C.C. {cedulaLimpia}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="shrink-0 text-tinta-suave">Método de pago</dt>
                <dd className="text-right font-medium text-tinta">{metodoPagoEtiqueta}</dd>
              </div>
            </dl>

            <ul className="mt-4 max-h-44 divide-y divide-borde/70 overflow-y-auto rounded-xl border border-borde px-4 py-1 text-sm">
              {items.map(({ producto, cantidad }) => (
                <li
                  key={producto.id}
                  className="flex items-start justify-between gap-3 py-2.5"
                >
                  <span className="min-w-0 text-tinta">
                    <span className="font-medium">{cantidad} ×</span> {producto.nombre}
                  </span>
                  <span className="shrink-0 tabular-nums text-tinta">
                    {formatearCOP(producto.precioVenta * cantidad)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="mt-4 grid gap-2 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-tinta-suave">Subtotal</dt>
                <dd className="tabular-nums text-tinta">{formatearCOP(subtotal)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-tinta-suave">Descuento</dt>
                <dd className="tabular-nums text-tinta">
                  {descuentoNumero > 0
                    ? `− ${formatearCOP(descuentoNumero)}`
                    : formatearCOP(0)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-tinta-suave">Total</dt>
                <dd className="tabular-nums text-tinta">{formatearCOP(total)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-tinta-suave">Abono inicial</dt>
                <dd className="tabular-nums text-tinta">{formatearCOP(abonoNumero)}</dd>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-3 border-t border-borde pt-3">
                <dt className="font-semibold text-tinta">Saldo pendiente</dt>
                <dd className="text-2xl font-semibold tracking-tight tabular-nums text-tinta">
                  {formatearCOP(saldoPendiente)}
                </dd>
              </div>
            </dl>

            <p className="mt-3 text-xs text-tinta-suave">
              Vence el {formatearDiaMesBogota(vencimiento, true)} (30 días). El stock se
              descontará y el separado quedará pendiente al confirmar el abono.
            </p>

            {errorSeparado ? (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-peligro/25 bg-peligro-suave px-3 py-2 text-sm text-peligro"
              >
                {errorSeparado}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-borde bg-fondo/40 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
            <button
              type="button"
              onClick={cerrarConfirmacion}
              disabled={cobrando}
              className="rounded-xl border border-borde bg-superficie px-4 py-2.5 text-sm font-medium text-tinta-suave transition-colors hover:bg-fondo hover:text-tinta disabled:cursor-not-allowed disabled:opacity-60"
            >
              Volver
            </button>
            <button
              type="button"
              onClick={confirmarAbono}
              disabled={cobrando}
              aria-busy={cobrando || undefined}
              className="rounded-xl bg-marca-solida px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-marca-oscura disabled:cursor-not-allowed disabled:opacity-60"
            >
              {cobrando ? 'Registrando…' : 'Confirmar abono'}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
