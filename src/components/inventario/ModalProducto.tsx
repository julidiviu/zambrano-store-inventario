'use client';

import { useEffect, useRef, useState, useTransition, type ChangeEvent } from 'react';
import {
  actualizarProducto,
  crearProducto,
  type ErroresProducto,
} from '@/app/inventario/actions';
import type { ProductoInventario } from '@/lib/inventario';
import type { CategoriaProducto } from '@/lib/productos';
import type { ProveedorOpcion } from '@/lib/proveedores';

const MAX_BYTES_FOTO = 3 * 1024 * 1024;
const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp'];

const CLASES_INPUT =
  'w-full rounded-xl border bg-fondo px-3 py-2 text-sm text-tinta outline-none transition-colors placeholder:text-tinta-suave/70 focus:border-marca focus:ring-2 focus:ring-marca/15 disabled:cursor-not-allowed disabled:opacity-60';

function soloDigitos(valor: string) {
  return valor.replace(/\D/g, '').slice(0, 10);
}

function ErrorCampo({ id, mensaje }: { id: string; mensaje?: string }) {
  if (!mensaje) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-xs text-peligro">
      {mensaje}
    </p>
  );
}

export function ModalProducto({
  modo,
  producto,
  categorias,
  proveedores,
  onClose,
  onGuardado,
}: {
  modo: 'crear' | 'editar';
  producto?: ProductoInventario;
  categorias: CategoriaProducto[];
  proveedores: ProveedorOpcion[];
  onClose: () => void;
  onGuardado: () => void;
}) {
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const archivoRef = useRef<HTMLInputElement>(null);

  const [codigo, setCodigo] = useState(producto?.codigo ?? '');
  const [nombre, setNombre] = useState(producto?.nombre ?? '');
  const [categoriaId, setCategoriaId] = useState(producto ? String(producto.categoriaId) : '');
  const [creandoCategoria, setCreandoCategoria] = useState(false);
  const [categoriaNueva, setCategoriaNueva] = useState('');
  const [proveedorValor, setProveedorValor] = useState(
    producto?.proveedorId ? String(producto.proveedorId) : '',
  );
  const [creandoProveedor, setCreandoProveedor] = useState(false);
  const [proveedorNombre, setProveedorNombre] = useState('');
  const [proveedorTelefono, setProveedorTelefono] = useState('');
  const [proveedorCorreo, setProveedorCorreo] = useState('');
  const [proveedorDireccion, setProveedorDireccion] = useState('');
  const [costo, setCosto] = useState(producto ? String(producto.costo) : '');
  const [precioVenta, setPrecioVenta] = useState(producto ? String(producto.precioVenta) : '');
  const [stock, setStock] = useState(producto ? String(producto.stock) : '0');
  const [stockMinimo, setStockMinimo] = useState(producto ? String(producto.stockMinimo) : '1');

  const [fotoPreview, setFotoPreview] = useState<string | null>(producto?.fotoUrl ?? null);
  const [quitarFoto, setQuitarFoto] = useState(false);
  const [errores, setErrores] = useState<ErroresProducto>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  const esEdicion = modo === 'editar';

  useEffect(() => {
    const dialogo = dialogoRef.current;
    if (dialogo && !dialogo.open) dialogo.showModal();
  }, []);

  useEffect(() => {
    if (!fotoPreview || !fotoPreview.startsWith('blob:')) return;
    return () => URL.revokeObjectURL(fotoPreview);
  }, [fotoPreview]);

  function limpiarError(campo: keyof ErroresProducto) {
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

  function seleccionarFoto(evento: ChangeEvent<HTMLInputElement>) {
    const archivo = evento.target.files?.[0];
    if (!archivo) return;

    if (!TIPOS_FOTO.includes(archivo.type)) {
      setErrores((previos) => ({ ...previos, foto: 'La foto debe ser JPG, PNG o WebP.' }));
      evento.target.value = '';
      return;
    }
    if (archivo.size > MAX_BYTES_FOTO) {
      setErrores((previos) => ({ ...previos, foto: 'La foto no puede superar 3 MB.' }));
      evento.target.value = '';
      return;
    }

    limpiarError('foto');
    setQuitarFoto(false);
    setFotoPreview(URL.createObjectURL(archivo));
  }

  function quitar() {
    limpiarError('foto');
    setQuitarFoto(true);
    setFotoPreview(null);
    if (archivoRef.current) archivoRef.current.value = '';
  }

  function guardar() {
    if (!formRef.current || pendiente) return;
    setErrorGeneral(null);

    const formData = new FormData(formRef.current);
    startTransition(async () => {
      const resultado = esEdicion
        ? await actualizarProducto(formData)
        : await crearProducto(formData);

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
      aria-labelledby="titulo-modal-producto"
      onCancel={(evento) => {
        if (evento.target !== evento.currentTarget) return;
        evento.preventDefault();
        cerrar();
      }}
      onClick={(evento) => {
        if (evento.target === dialogoRef.current) cerrar();
      }}
      className="m-auto w-[calc(100%-1.5rem)] max-w-[760px] rounded-2xl border border-borde bg-superficie p-0 text-tinta shadow-2xl backdrop:bg-black/50"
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
        {producto ? <input type="hidden" name="id" value={producto.id} /> : null}
        <input
          type="hidden"
          name="proveedor"
          value={creandoProveedor ? 'nuevo' : proveedorValor}
        />
        <input type="hidden" name="quitarFoto" value={quitarFoto && esEdicion ? '1' : ''} />
        {esEdicion && producto ? (
          <input type="hidden" name="stockOriginal" value={producto.stock} />
        ) : null}

        <div className="flex items-center justify-between gap-3 border-b border-borde px-5 py-4 sm:px-6">
          <h2 id="titulo-modal-producto" className="text-lg font-semibold text-tinta">
            {esEdicion ? 'Editar producto' : 'Nuevo producto'}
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

          <div className="grid gap-5 md:grid-cols-[200px_minmax(0,1fr)]">
            <div>
              <div className="relative aspect-square w-full max-w-[200px] overflow-hidden rounded-xl border border-dashed border-borde bg-fondo">
                <button
                  type="button"
                  onClick={(evento) => {
                    evento.stopPropagation();
                    archivoRef.current?.click();
                  }}
                  className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-2 text-tinta-suave transition-colors hover:text-marca"
                >
                  {fotoPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element -- fotos locales en public/uploads sin optimización remota
                    <img
                      src={fotoPreview}
                      alt="Vista previa del producto"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <>
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={1.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-7 w-7 opacity-70"
                        aria-hidden="true"
                      >
                        <rect x="3" y="4" width="18" height="16" rx="2" />
                        <circle cx="9" cy="10" r="1.5" />
                        <path d="m4 18 5-4 4 3 3-2 4 4" />
                      </svg>
                      <span className="text-xs font-medium">Subir foto</span>
                    </>
                  )}
                  <span className="sr-only">
                    {fotoPreview ? 'Cambiar foto del producto' : 'Subir foto del producto'}
                  </span>
                </button>
                <input
                  ref={archivoRef}
                  id="producto-foto"
                  name="foto"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={seleccionarFoto}
                  className="sr-only"
                />
              </div>
              {fotoPreview ? (
                <button
                  type="button"
                  onClick={quitar}
                  className="mt-2 text-xs font-medium text-tinta-suave underline-offset-2 hover:text-tinta hover:underline"
                >
                  Quitar foto
                </button>
              ) : null}
              <p className="mt-2 text-[11px] leading-relaxed text-tinta-suave">
                JPG, PNG o WebP · máx. 3 MB.
              </p>
              <ErrorCampo id="producto-foto-error" mensaje={errores.foto} />
            </div>

            <div className="min-w-0">
              <div className="grid gap-4 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.5fr)]">
                <div>
                  <label
                    htmlFor="producto-codigo"
                    className="mb-1.5 block text-xs font-medium text-tinta"
                  >
                    Código *
                  </label>
                  <input
                    id="producto-codigo"
                    name="codigo"
                    type="text"
                    autoComplete="off"
                    maxLength={50}
                    value={codigo}
                    onChange={(evento) => {
                      setCodigo(evento.target.value);
                      limpiarError('codigo');
                    }}
                    placeholder="Ej. COR-1024"
                    aria-invalid={errores.codigo ? true : undefined}
                    aria-describedby={errores.codigo ? 'producto-codigo-error' : undefined}
                    className={`${CLASES_INPUT} ${errores.codigo ? 'border-peligro' : 'border-borde'}`}
                  />
                  <ErrorCampo id="producto-codigo-error" mensaje={errores.codigo} />
                </div>

                <div>
                  <label
                    htmlFor="producto-nombre"
                    className="mb-1.5 block text-xs font-medium text-tinta"
                  >
                    Nombre del producto *
                  </label>
                  <input
                    id="producto-nombre"
                    name="nombre"
                    type="text"
                    autoComplete="off"
                    maxLength={150}
                    value={nombre}
                    onChange={(evento) => {
                      setNombre(evento.target.value);
                      limpiarError('nombre');
                    }}
                    placeholder="Ej. Bolso tote de cuero curtido"
                    aria-invalid={errores.nombre ? true : undefined}
                    aria-describedby={errores.nombre ? 'producto-nombre-error' : undefined}
                    className={`${CLASES_INPUT} ${errores.nombre ? 'border-peligro' : 'border-borde'}`}
                  />
                  <ErrorCampo id="producto-nombre-error" mensaje={errores.nombre} />
                </div>
              </div>

              <div className="mt-4">
                <label
                  htmlFor="producto-categoria"
                  className="mb-1.5 block text-xs font-medium text-tinta"
                >
                  Categoría *
                </label>
                <select
                  id="producto-categoria"
                  name="categoriaId"
                  value={categoriaId}
                  onChange={(evento) => {
                    const valor = evento.target.value;
                    setCategoriaId(valor);
                    setCreandoCategoria(valor === 'nueva');
                    if (valor !== 'nueva') setCategoriaNueva('');
                    limpiarError('categoriaId');
                    limpiarError('categoriaNueva');
                  }}
                  aria-invalid={errores.categoriaId ? true : undefined}
                  aria-describedby={errores.categoriaId ? 'producto-categoria-error' : undefined}
                  className={`${CLASES_INPUT} ${categoriaId ? '' : 'text-tinta-suave'} ${
                    errores.categoriaId ? 'border-peligro' : 'border-borde'
                  }`}
                >
                  <option value="" disabled>
                    Seleccionar categoría
                  </option>
                  {categorias.map((categoria) => (
                    <option key={categoria.id} value={categoria.id} className="text-tinta">
                      {categoria.nombre}
                    </option>
                  ))}
                  <option value="nueva" className="text-tinta">
                    Otra categoría…
                  </option>
                </select>
                <ErrorCampo id="producto-categoria-error" mensaje={errores.categoriaId} />

                {creandoCategoria ? (
                  <div className="mt-3">
                    <label
                      htmlFor="producto-categoria-nueva"
                      className="mb-1.5 block text-xs font-medium text-tinta"
                    >
                      Nombre de la nueva categoría *
                    </label>
                    <input
                      id="producto-categoria-nueva"
                      name="categoriaNueva"
                      type="text"
                      autoComplete="off"
                      maxLength={100}
                      value={categoriaNueva}
                      onChange={(evento) => {
                        setCategoriaNueva(evento.target.value);
                        limpiarError('categoriaNueva');
                      }}
                      placeholder="Ej. Bolsos de cuero"
                      aria-invalid={errores.categoriaNueva ? true : undefined}
                      aria-describedby={
                        errores.categoriaNueva ? 'producto-categoria-nueva-error' : undefined
                      }
                      className={`${CLASES_INPUT} ${
                        errores.categoriaNueva ? 'border-peligro' : 'border-borde'
                      }`}
                    />
                    <ErrorCampo
                      id="producto-categoria-nueva-error"
                      mensaje={errores.categoriaNueva}
                    />
                  </div>
                ) : null}
              </div>

              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="producto-proveedor"
                    className="text-xs font-medium text-tinta"
                  >
                    Proveedor
                  </label>
                  {!creandoProveedor ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCreandoProveedor(true);
                        setProveedorValor('');
                        limpiarError('proveedorId');
                      }}
                      className="text-xs font-medium text-marca underline-offset-2 hover:underline"
                    >
                      + Agregar nuevo proveedor
                    </button>
                  ) : null}
                </div>
                <select
                  id="producto-proveedor"
                  value={creandoProveedor ? '' : proveedorValor}
                  disabled={creandoProveedor}
                  onChange={(evento) => {
                    setProveedorValor(evento.target.value);
                    limpiarError('proveedorId');
                  }}
                  aria-describedby={errores.proveedorId ? 'producto-proveedor-error' : undefined}
                  className={`${CLASES_INPUT} ${
                    proveedorValor || creandoProveedor ? '' : 'text-tinta-suave'
                  } ${errores.proveedorId ? 'border-peligro' : 'border-borde'}`}
                >
                  <option value="" className="text-tinta">
                    {creandoProveedor ? 'Creando proveedor nuevo…' : 'Sin proveedor'}
                  </option>
                  {proveedores
                    .filter(
                      (proveedor) =>
                        proveedor.activo || proveedor.id === producto?.proveedorId,
                    )
                    .map((proveedor) => (
                      <option key={proveedor.id} value={proveedor.id} className="text-tinta">
                        {proveedor.nombre}
                        {proveedor.activo ? '' : ' (inactivo)'}
                      </option>
                    ))}
                </select>
                <ErrorCampo id="producto-proveedor-error" mensaje={errores.proveedorId} />

                {creandoProveedor ? (
                  <div className="mt-3 rounded-xl border border-borde bg-fondo p-3.5">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-tinta">Nuevo proveedor</p>
                      <button
                        type="button"
                        onClick={() => {
                          setCreandoProveedor(false);
                          setErrores((previos) => {
                            const copia = { ...previos };
                            delete copia.proveedorNombre;
                            delete copia.proveedorTelefono;
                            delete copia.proveedorCorreo;
                            delete copia.proveedorDireccion;
                            return copia;
                          });
                        }}
                        className="text-xs font-medium text-tinta-suave underline-offset-2 hover:text-tinta hover:underline"
                      >
                        Cancelar
                      </button>
                    </div>

                    <div>
                      <label
                        htmlFor="producto-proveedor-nombre"
                        className="mb-1.5 block text-xs font-medium text-tinta"
                      >
                        Nombre *
                      </label>
                      <input
                        id="producto-proveedor-nombre"
                        name="proveedorNombre"
                        type="text"
                        autoComplete="off"
                        maxLength={150}
                        value={proveedorNombre}
                        onChange={(evento) => {
                          setProveedorNombre(evento.target.value);
                          limpiarError('proveedorNombre');
                        }}
                        placeholder="Nombre del proveedor o empresa"
                        aria-invalid={errores.proveedorNombre ? true : undefined}
                        className={`${CLASES_INPUT} ${
                          errores.proveedorNombre ? 'border-peligro' : 'border-borde'
                        }`}
                      />
                      <ErrorCampo id="producto-proveedor-nombre-error" mensaje={errores.proveedorNombre} />
                    </div>

                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="producto-proveedor-telefono"
                          className="mb-1.5 block text-xs font-medium text-tinta"
                        >
                          Teléfono
                        </label>
                        <input
                          id="producto-proveedor-telefono"
                          name="proveedorTelefono"
                          type="tel"
                          autoComplete="off"
                          maxLength={30}
                          value={proveedorTelefono}
                          onChange={(evento) => {
                            setProveedorTelefono(evento.target.value);
                            limpiarError('proveedorTelefono');
                          }}
                          placeholder="Teléfono de contacto"
                          className={`${CLASES_INPUT} ${
                            errores.proveedorTelefono ? 'border-peligro' : 'border-borde'
                          }`}
                        />
                        <ErrorCampo
                          id="producto-proveedor-telefono-error"
                          mensaje={errores.proveedorTelefono}
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="producto-proveedor-correo"
                          className="mb-1.5 block text-xs font-medium text-tinta"
                        >
                          Correo
                        </label>
                        <input
                          id="producto-proveedor-correo"
                          name="proveedorCorreo"
                          type="email"
                          autoComplete="off"
                          maxLength={150}
                          value={proveedorCorreo}
                          onChange={(evento) => {
                            setProveedorCorreo(evento.target.value);
                            limpiarError('proveedorCorreo');
                          }}
                          placeholder="proveedor@ejemplo.com"
                          className={`${CLASES_INPUT} ${
                            errores.proveedorCorreo ? 'border-peligro' : 'border-borde'
                          }`}
                        />
                        <ErrorCampo
                          id="producto-proveedor-correo-error"
                          mensaje={errores.proveedorCorreo}
                        />
                      </div>
                    </div>

                    <div className="mt-3">
                      <label
                        htmlFor="producto-proveedor-direccion"
                        className="mb-1.5 block text-xs font-medium text-tinta"
                      >
                        Dirección
                      </label>
                      <input
                        id="producto-proveedor-direccion"
                        name="proveedorDireccion"
                        type="text"
                        autoComplete="off"
                        maxLength={200}
                        value={proveedorDireccion}
                        onChange={(evento) => {
                          setProveedorDireccion(evento.target.value);
                          limpiarError('proveedorDireccion');
                        }}
                        placeholder="Dirección comercial"
                        className={`${CLASES_INPUT} ${
                          errores.proveedorDireccion ? 'border-peligro' : 'border-borde'
                        }`}
                      />
                      <ErrorCampo
                        id="producto-proveedor-direccion-error"
                        mensaje={errores.proveedorDireccion}
                      />
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="producto-costo"
                    className="mb-1.5 block text-xs font-medium text-tinta"
                  >
                    Costo ($) *
                  </label>
                  <div className="relative">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-tinta-suave"
                    >
                      $
                    </span>
                    <input
                      id="producto-costo"
                      name="costo"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      value={costo}
                      onChange={(evento) => {
                        setCosto(soloDigitos(evento.target.value));
                        limpiarError('costo');
                      }}
                      onFocus={(evento) => evento.currentTarget.select()}
                      placeholder="0"
                      aria-invalid={errores.costo ? true : undefined}
                      className={`${CLASES_INPUT} pl-7 tabular-nums ${
                        errores.costo ? 'border-peligro' : 'border-borde'
                      }`}
                    />
                  </div>
                  <ErrorCampo id="producto-costo-error" mensaje={errores.costo} />
                </div>

                <div>
                  <label
                    htmlFor="producto-precio"
                    className="mb-1.5 block text-xs font-medium text-tinta"
                  >
                    Precio de venta ($) *
                  </label>
                  <div className="relative">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-tinta-suave"
                    >
                      $
                    </span>
                    <input
                      id="producto-precio"
                      name="precioVenta"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      value={precioVenta}
                      onChange={(evento) => {
                        setPrecioVenta(soloDigitos(evento.target.value));
                        limpiarError('precioVenta');
                      }}
                      onFocus={(evento) => evento.currentTarget.select()}
                      placeholder="0"
                      aria-invalid={errores.precioVenta ? true : undefined}
                      className={`${CLASES_INPUT} pl-7 tabular-nums ${
                        errores.precioVenta ? 'border-peligro' : 'border-borde'
                      }`}
                    />
                  </div>
                  <ErrorCampo id="producto-precio-error" mensaje={errores.precioVenta} />
                </div>

                <div>
                  <label
                    htmlFor="producto-stock"
                    className="mb-1.5 block text-xs font-medium text-tinta"
                  >
                    Stock *
                  </label>
                  <input
                    id="producto-stock"
                    name="stock"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={stock}
                    onChange={(evento) => {
                      setStock(soloDigitos(evento.target.value));
                      limpiarError('stock');
                    }}
                    onFocus={(evento) => evento.currentTarget.select()}
                    placeholder="0"
                    aria-invalid={errores.stock ? true : undefined}
                    className={`${CLASES_INPUT} tabular-nums ${
                      errores.stock ? 'border-peligro' : 'border-borde'
                    }`}
                  />
                  <ErrorCampo id="producto-stock-error" mensaje={errores.stock} />
                </div>

                <div>
                  <label
                    htmlFor="producto-stock-minimo"
                    className="mb-1.5 block text-xs font-medium text-tinta"
                  >
                    Stock mínimo *
                  </label>
                  <input
                    id="producto-stock-minimo"
                    name="stockMinimo"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={stockMinimo}
                    onChange={(evento) => {
                      setStockMinimo(soloDigitos(evento.target.value));
                      limpiarError('stockMinimo');
                    }}
                    onFocus={(evento) => evento.currentTarget.select()}
                    placeholder="0"
                    aria-invalid={errores.stockMinimo ? true : undefined}
                    className={`${CLASES_INPUT} tabular-nums ${
                      errores.stockMinimo ? 'border-peligro' : 'border-borde'
                    }`}
                  />
                  <ErrorCampo id="producto-stock-minimo-error" mensaje={errores.stockMinimo} />
                </div>
              </div>
            </div>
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
                : 'Guardar producto'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
