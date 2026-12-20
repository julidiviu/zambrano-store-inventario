'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { registrarVenta } from '@/app/nueva-venta/actions';
import type { CategoriaProducto, ProductoCatalogo } from '@/lib/productos';
import { formatearCOP } from '@/lib/formato';
import { METODOS_PAGO_UI, type MetodoPago } from '@/lib/pagos';
import { Badge } from '@/components/ui/Badge';
import { EstadoVacio } from '@/components/ui/EstadoVacio';
import { FiltroCategorias } from './FiltroCategorias';
import { TarjetaProducto } from './TarjetaProducto';

type ItemCarrito = {
  producto: ProductoCatalogo;
  cantidad: number;
};

type Props = {
  categorias: CategoriaProducto[];
  productosIniciales: ProductoCatalogo[];
  cajaAbierta: boolean;
};

const CLASES_INPUT =
  'w-full rounded-xl border border-borde bg-fondo px-3 py-2 text-sm text-tinta outline-none transition-colors placeholder:text-tinta-suave/70 focus:border-marca disabled:cursor-not-allowed disabled:opacity-60';

export function NuevaVenta({ categorias, productosIniciales, cajaAbierta }: Props) {
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState<number | null>(null);
  const [textoBusqueda, setTextoBusqueda] = useState('');
  const [productos, setProductos] = useState<ProductoCatalogo[]>(productosIniciales);
  const [cargandoProductos, setCargandoProductos] = useState(false);
  const [errorProductos, setErrorProductos] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);
  const primeraCargaProductos = useRef(true);

  const [items, setItems] = useState<ItemCarrito[]>([]);
  const [cedula, setCedula] = useState('');
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [buscandoCliente, setBuscandoCliente] = useState(false);
  const [clienteEncontrado, setClienteEncontrado] = useState<boolean | null>(null);
  const [descuento, setDescuento] = useState('0');
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('EFECTIVO');
  const [errorVenta, setErrorVenta] = useState<string | null>(null);
  const [ventaRegistrada, setVentaRegistrada] = useState<{
    numeroDocumento: string;
    total: number;
  } | null>(null);
  const [cobrando, startTransition] = useTransition();
  const cobrandoRef = useRef(false);
  const dialogoConfirmacionRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (primeraCargaProductos.current) {
      primeraCargaProductos.current = false;
      return;
    }

    const control = new AbortController();
    const timer = setTimeout(() => {
      setCargandoProductos(true);
      setErrorProductos(null);

      const params = new URLSearchParams();
      if (textoBusqueda.trim()) params.set('q', textoBusqueda.trim());
      if (categoriaSeleccionada !== null) {
        params.set('categoria', String(categoriaSeleccionada));
      }

      fetch(`/api/productos?${params.toString()}`, { signal: control.signal })
        .then(async (respuesta) => {
          if (!respuesta.ok) throw new Error('Error al buscar productos');
          return (await respuesta.json()) as { productos: ProductoCatalogo[] };
        })
        .then((datos) => {
          if (!control.signal.aborted) setProductos(datos.productos);
        })
        .catch(() => {
          if (!control.signal.aborted) {
            setErrorProductos('No se pudieron cargar los productos.');
          }
        })
        .finally(() => {
          if (!control.signal.aborted) setCargandoProductos(false);
        });
    }, 250);

    return () => {
      clearTimeout(timer);
      control.abort();
    };
  }, [textoBusqueda, categoriaSeleccionada, recarga]);

  useEffect(() => {
    const cedulaLimpia = cedula.trim();
    if (!cedulaLimpia) return;

    const control = new AbortController();

    const timer = setTimeout(() => {
      fetch(`/api/clientes?cedula=${encodeURIComponent(cedulaLimpia)}`, {
        signal: control.signal,
      })
        .then(async (respuesta) => {
          if (!respuesta.ok) throw new Error('Error al buscar cliente');
          return (await respuesta.json()) as {
            cliente: { nombre: string | null; telefono: string | null } | null;
          };
        })
        .then((datos) => {
          if (control.signal.aborted) return;
          if (datos.cliente) {
            setNombre(datos.cliente.nombre ?? '');
            setTelefono(datos.cliente.telefono ?? '');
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
  }, [cedula]);

  function agregarProducto(producto: ProductoCatalogo) {
    if (!cajaAbierta || producto.stock === 0) return;
    setVentaRegistrada(null);
    setErrorVenta(null);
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
    setErrorVenta(null);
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
    setClienteEncontrado(null);
    setBuscandoCliente(valor.trim() !== '');
  }

  function cambiarDescuento(valor: string) {
    const soloDigitos = valor.replace(/\D/g, '');
    setDescuento(soloDigitos === '' ? '' : String(Number(soloDigitos)));
  }

  function limpiarVenta() {
    setItems([]);
    setCedula('');
    setNombre('');
    setTelefono('');
    setClienteEncontrado(null);
    setBuscandoCliente(false);
    setDescuento('0');
    setMetodoPago('EFECTIVO');
    setErrorVenta(null);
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

  const cedulaLimpia = cedula.trim();
  const sinCliente = !cedulaLimpia && !nombre.trim() && !telefono.trim();
  const clienteValido =
    sinCliente ||
    (Boolean(cedulaLimpia) && Boolean(nombre.trim()) && Boolean(telefono.trim()));
  const faltanDatosCliente =
    Boolean(cedulaLimpia) && (!nombre.trim() || !telefono.trim());
  const camposClienteHabilitados =
    cajaAbierta && Boolean(cedulaLimpia) && !buscandoCliente;

  const puedeCobrar =
    cajaAbierta && items.length > 0 && clienteValido && descuentoValido;
  const motivoCobro = !cajaAbierta
    ? 'Abre la caja para poder cobrar.'
    : items.length === 0
      ? 'Agrega productos al carrito.'
      : !clienteValido
        ? 'Completa cédula, nombre y teléfono del cliente.'
        : !descuentoValido
          ? 'El descuento no puede superar el subtotal.'
          : undefined;

  function abrirConfirmacion() {
    if (!puedeCobrar || cobrandoRef.current) return;

    setErrorVenta(null);
    setVentaRegistrada(null);
    dialogoConfirmacionRef.current?.showModal();
  }

  function cerrarConfirmacion() {
    if (cobrandoRef.current) return;

    setErrorVenta(null);
    dialogoConfirmacionRef.current?.close();
  }

  function confirmarCobro() {
    if (!puedeCobrar || cobrandoRef.current) return;

    cobrandoRef.current = true;
    setErrorVenta(null);

    startTransition(async () => {
      try {
        const resultado = await registrarVenta({
          items: items.map(({ producto, cantidad }) => ({
            productoId: producto.id,
            cantidad,
          })),
          cedula: cedulaLimpia,
          nombre,
          telefono,
          descuento: descuentoNumero,
          metodoPago,
        });

        if (resultado.ok) {
          dialogoConfirmacionRef.current?.close();
          setVentaRegistrada({
            numeroDocumento: resultado.numeroDocumento,
            total: resultado.total,
          });
          limpiarVenta();
          setRecarga((valor) => valor + 1);
        } else {
          setErrorVenta(resultado.error);
        }
      } catch (error) {
        console.error('No se pudo cobrar la venta:', error);
        setErrorVenta('No se pudo registrar la venta. Intenta de nuevo.');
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
            para poder agregar productos y cobrar.
          </p>
        </div>
      ) : null}

      {ventaRegistrada ? (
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
              Venta {ventaRegistrada.numeroDocumento} registrada.
            </span>{' '}
            Total cobrado: {formatearCOP(ventaRegistrada.total)}.
          </p>
        </div>
      ) : null}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_360px]">
        <section aria-label="Catálogo de productos" className="min-w-0">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative min-w-0 flex-1">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.7}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-tinta-suave"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="search"
                value={textoBusqueda}
                onChange={(evento) => setTextoBusqueda(evento.target.value)}
                placeholder="Buscar producto, código o escanear..."
                aria-label="Buscar producto, código o escanear"
                className="w-full rounded-xl border border-borde bg-superficie py-2.5 pl-9 pr-3 text-sm text-tinta outline-none transition-colors placeholder:text-tinta-suave/70 focus:border-marca"
              />
            </div>
            <FiltroCategorias
              categorias={categorias}
              seleccionada={categoriaSeleccionada}
              onSeleccionar={setCategoriaSeleccionada}
            />
          </div>

          {cargandoProductos ? (
            <p role="status" className="mt-4 text-xs text-tinta-suave">
              Cargando productos...
            </p>
          ) : null}

          {errorProductos ? (
            <div className="mt-4">
              <EstadoVacio>
                <p>{errorProductos}</p>
                <button
                  type="button"
                  onClick={() => setRecarga((valor) => valor + 1)}
                  className="mt-2 rounded-lg border border-borde bg-superficie px-3 py-1.5 text-xs font-medium text-tinta transition-colors hover:bg-fondo"
                >
                  Reintentar
                </button>
              </EstadoVacio>
            </div>
          ) : !cargandoProductos && productos.length === 0 ? (
            <div className="mt-4">
              <EstadoVacio>
                No se encontraron productos con esos filtros.
              </EstadoVacio>
            </div>
          ) : (
            <div
              className={`mt-4 grid grid-cols-2 gap-3 transition-opacity sm:grid-cols-3 xl:grid-cols-4 ${
                cargandoProductos ? 'opacity-60' : ''
              }`}
            >
              {productos.map((producto) => (
                <TarjetaProducto
                  key={producto.id}
                  producto={producto}
                  habilitada={cajaAbierta}
                  onAgregar={agregarProducto}
                />
              ))}
            </div>
          )}
        </section>

        <aside
          aria-label="Carrito de venta"
          className="rounded-2xl border border-borde bg-superficie p-4 shadow-[var(--sombra-card)] sm:p-5 lg:sticky lg:top-6"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-tinta">Carrito</h2>
            <button
              type="button"
              onClick={limpiarVenta}
              disabled={!cajaAbierta}
              className="rounded-lg border border-borde bg-fondo px-3 py-1.5 text-xs font-medium text-tinta-suave transition-colors hover:text-tinta disabled:cursor-not-allowed disabled:opacity-50"
            >
              Limpiar
            </button>
          </div>

          {items.length === 0 ? (
            <div className="mt-4">
              <EstadoVacio>
                El carrito está vacío. Selecciona productos para agregarlos.
              </EstadoVacio>
            </div>
          ) : (
            <ul className="mt-2 max-h-[42vh] divide-y divide-borde/70 overflow-y-auto pr-1">
              {items.map(({ producto, cantidad }) => (
                <li key={producto.id} className="flex gap-3 py-3">
                  {producto.fotoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- fotos locales en public/uploads sin optimización remota
                    <img
                      src={producto.fotoUrl}
                      alt=""
                      className="h-10 w-10 shrink-0 rounded-lg border border-borde object-cover"
                    />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-borde bg-fondo text-tinta-suave">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={1.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-4 w-4"
                        aria-hidden="true"
                      >
                        <rect x="3" y="4" width="18" height="16" rx="2" />
                        <circle cx="9" cy="10" r="1.5" />
                        <path d="m4 18 5-4 4 3 3-2 4 4" />
                      </svg>
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 truncate text-sm font-medium text-tinta">
                        {producto.nombre}
                      </p>
                      <p className="shrink-0 text-sm font-medium tabular-nums text-tinta">
                        {formatearCOP(producto.precioVenta * cantidad)}
                      </p>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <p className="text-[11px] text-tinta-suave">
                        {formatearCOP(producto.precioVenta)} c/u
                      </p>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => cambiarCantidad(producto.id, -1)}
                          disabled={!cajaAbierta}
                          aria-label={
                            cantidad === 1
                              ? `Quitar ${producto.nombre} del carrito`
                              : `Quitar una unidad de ${producto.nombre}`
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-borde bg-fondo text-sm text-tinta transition-colors hover:border-marca/50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          −
                        </button>
                        <span className="w-7 text-center text-sm font-medium tabular-nums text-tinta">
                          {cantidad}
                        </span>
                        <button
                          type="button"
                          onClick={() => cambiarCantidad(producto.id, 1)}
                          disabled={!cajaAbierta || cantidad >= producto.stock}
                          aria-label={`Agregar una unidad de ${producto.nombre}`}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-borde bg-fondo text-sm text-tinta transition-colors hover:border-marca/50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 border-t border-borde pt-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-tinta-suave">Cliente (opcional)</p>
              {buscandoCliente ? (
                <span className="text-[11px] text-tinta-suave">Buscando...</span>
              ) : clienteEncontrado === true ? (
                <Badge variante="exito">Cliente encontrado</Badge>
              ) : clienteEncontrado === false && cedulaLimpia ? (
                <Badge variante="neutro">Nuevo cliente</Badge>
              ) : null}
            </div>

            <div className="mt-2 grid gap-2">
              <input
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
              <input
                type="text"
                value={nombre}
                onChange={(evento) => setNombre(evento.target.value)}
                disabled={!camposClienteHabilitados}
                aria-label="Nombre del cliente"
                placeholder="Nombre"
                autoComplete="off"
                className={CLASES_INPUT}
              />
              <input
                type="text"
                value={telefono}
                onChange={(evento) => setTelefono(evento.target.value)}
                disabled={!camposClienteHabilitados}
                aria-label="Teléfono del cliente"
                placeholder="Teléfono"
                inputMode="tel"
                autoComplete="off"
                className={CLASES_INPUT}
              />
            </div>

            {faltanDatosCliente && !buscandoCliente ? (
              <p className="mt-1.5 text-[11px] text-alerta">
                Completa nombre y teléfono para guardar el cliente.
              </p>
            ) : null}
            <p className="mt-1.5 text-[11px] text-tinta-suave">
              Si no registras datos, la venta queda como consumidor final. Con cédula,
              nombre y teléfono son obligatorios.
            </p>
          </div>

          <div className="mt-4 border-t border-borde pt-4">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="descuento-venta" className="text-xs text-tinta-suave">
                Descuento ($)
              </label>
              <input
                id="descuento-venta"
                type="text"
                inputMode="numeric"
                value={descuento}
                onChange={(evento) => cambiarDescuento(evento.target.value)}
                onFocus={() => {
                  if (descuento === '0') setDescuento('');
                }}
                onBlur={() => {
                  if (descuento === '') setDescuento('0');
                }}
                disabled={!cajaAbierta}
                placeholder="0"
                className="w-28 rounded-xl border border-borde bg-fondo px-3 py-1.5 text-right text-sm text-tinta outline-none transition-colors focus:border-marca disabled:cursor-not-allowed disabled:opacity-60"
              />
            </div>
            {descuentoExcede ? (
              <p role="alert" className="mt-1.5 text-right text-[11px] text-peligro">
                El descuento no puede superar el subtotal.
              </p>
            ) : null}

            <div
              className="mt-3 grid grid-cols-6 gap-2"
              role="group"
              aria-label="Método de pago"
            >
              {METODOS_PAGO_UI.map((metodo, indice) => {
                const seleccionado = metodoPago === metodo.valor;
                return (
                  <button
                    key={metodo.valor}
                    type="button"
                    onClick={() => setMetodoPago(metodo.valor)}
                    disabled={!cajaAbierta}
                    aria-pressed={seleccionado}
                    className={`${
                      indice < 3 ? 'col-span-2' : 'col-span-3'
                    } rounded-lg border px-2 py-2 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:text-xs ${
                      seleccionado
                        ? 'border-marca bg-marca-suave text-marca'
                        : 'border-borde bg-superficie text-tinta-suave hover:text-tinta'
                    }`}
                  >
                    {metodo.etiqueta}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex items-baseline justify-between gap-3">
              <span className="text-xs text-tinta-suave">Total</span>
              <span className="text-2xl font-semibold tracking-tight tabular-nums text-tinta">
                {formatearCOP(total)}
              </span>
            </div>

            <button
              type="button"
              onClick={abrirConfirmacion}
              disabled={!puedeCobrar}
              title={puedeCobrar ? undefined : motivoCobro}
              className="mt-3 w-full rounded-xl bg-marca-solida px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-marca-oscura disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cobrar {formatearCOP(total)}
            </button>
          </div>
        </aside>
      </div>

      <dialog
        ref={dialogoConfirmacionRef}
        aria-labelledby="titulo-confirmar-cobro"
        aria-describedby="descripcion-confirmar-cobro"
        onCancel={(evento) => {
          if (cobrandoRef.current) evento.preventDefault();
        }}
        onClick={(evento) => {
          if (evento.target === dialogoConfirmacionRef.current) cerrarConfirmacion();
        }}
        onClose={() => {
          if (!cobrandoRef.current) setErrorVenta(null);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-borde bg-superficie p-0 text-tinta shadow-2xl backdrop:bg-black/50"
      >
        <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
          <div className="min-h-0 overflow-y-auto p-5 sm:p-6">
            <h2 id="titulo-confirmar-cobro" className="text-lg font-semibold text-tinta">
              Confirmar cobro
            </h2>
            <p id="descripcion-confirmar-cobro" className="mt-1 text-sm text-tinta-suave">
              Revisa el resumen antes de registrar la venta.
            </p>

            <dl className="mt-4 grid gap-3 rounded-xl border border-borde bg-fondo px-4 py-3 text-sm">
              <div className="flex items-start justify-between gap-3">
                <dt className="shrink-0 text-tinta-suave">Cliente</dt>
                <dd className="text-right font-medium text-tinta">
                  {sinCliente ? 'Consumidor final' : `${nombre.trim()} · C.C. ${cedulaLimpia}`}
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
              <div className="mt-1 flex items-baseline justify-between gap-3 border-t border-borde pt-3">
                <dt className="font-semibold text-tinta">Total</dt>
                <dd className="text-2xl font-semibold tracking-tight tabular-nums text-tinta">
                  {formatearCOP(total)}
                </dd>
              </div>
            </dl>

            <p className="mt-3 text-xs text-tinta-suave">
              El stock se descontará al confirmar el cobro.
            </p>

            {errorVenta ? (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-peligro/25 bg-peligro-suave px-3 py-2 text-sm text-peligro"
              >
                {errorVenta}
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
              onClick={confirmarCobro}
              disabled={cobrando}
              aria-busy={cobrando || undefined}
              className="rounded-xl bg-marca-solida px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-marca-oscura disabled:cursor-not-allowed disabled:opacity-60"
            >
              {cobrando ? 'Cobrando…' : 'Confirmar cobro'}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
