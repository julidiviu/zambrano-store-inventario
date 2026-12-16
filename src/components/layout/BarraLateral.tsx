import Link from 'next/link';
import type { ReactNode } from 'react';

function Icono({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-[18px] w-[18px] shrink-0"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const ICONOS = {
  inicio: (
    <Icono>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h14V9.5" />
    </Icono>
  ),
  venta: (
    <Icono>
      <circle cx="9" cy="20" r="1.4" />
      <circle cx="18" cy="20" r="1.4" />
      <path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 7H6" />
    </Icono>
  ),
  precios: (
    <Icono>
      <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" />
      <circle cx="7.5" cy="7.5" r="1.2" fill="currentColor" stroke="none" />
    </Icono>
  ),
  caja: (
    <Icono>
      <rect x="3" y="6" width="18" height="14" rx="2" />
      <path d="M3 10h18" />
      <path d="M16 14h2" />
    </Icono>
  ),
  gastos: (
    <Icono>
      <path d="M12 4v13" />
      <path d="m6 11 6 6 6-6" />
      <path d="M5 21h14" />
    </Icono>
  ),
  separados: (
    <Icono>
      <path d="M6 3h12v18l-6-4-6 4V3Z" />
    </Icono>
  ),
  inventario: (
    <Icono>
      <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
      <path d="m4 7.5 8 4.5 8-4.5" />
      <path d="M12 12v9" />
    </Icono>
  ),
  proveedores: (
    <Icono>
      <path d="M3 6h11v10H3z" />
      <path d="M14 9h4l3 3v4h-7z" />
      <circle cx="7" cy="18" r="2" />
      <circle cx="17.5" cy="18" r="2" />
    </Icono>
  ),
  historialVentas: (
    <Icono>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" />
      <path d="M9 8h6" />
      <path d="M9 12h6" />
    </Icono>
  ),
  historialSeparados: (
    <Icono>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </Icono>
  ),
  respaldos: (
    <Icono>
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
      <path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
    </Icono>
  ),
};

type ItemMenu = {
  nombre: string;
  icono: ReactNode;
  activo?: boolean;
};

const GRUPOS: { titulo: string; items: ItemMenu[] }[] = [
  {
    titulo: 'Operación',
    items: [
      { nombre: 'Inicio', icono: ICONOS.inicio, activo: true },
      { nombre: 'Nueva venta', icono: ICONOS.venta },
      { nombre: 'Consulta de precios', icono: ICONOS.precios },
      { nombre: 'Caja', icono: ICONOS.caja },
      { nombre: 'Gastos', icono: ICONOS.gastos },
    ],
  },
  {
    titulo: 'Gestión',
    items: [
      { nombre: 'Separados', icono: ICONOS.separados },
      { nombre: 'Inventario', icono: ICONOS.inventario },
      { nombre: 'Proveedores', icono: ICONOS.proveedores },
    ],
  },
  {
    titulo: 'Historial',
    items: [
      { nombre: 'Historial de ventas', icono: ICONOS.historialVentas },
      { nombre: 'Historial de separados', icono: ICONOS.historialSeparados },
    ],
  },
  {
    titulo: 'Sistema',
    items: [{ nombre: 'Respaldos', icono: ICONOS.respaldos }],
  },
];

export function BarraLateral() {
  return (
    <aside className="flex w-full shrink-0 flex-col gap-6 border-b border-borde bg-[#F1EEE5] px-4 py-5 md:sticky md:top-0 md:h-screen md:w-64 md:overflow-y-auto md:border-r md:border-b-0">
      <div className="flex items-center gap-3 px-2">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-marca text-lg font-semibold text-white">
          I
        </div>
        <div className="leading-tight">
          <p className="text-[15px] font-semibold text-tinta">Inventario</p>
          <p className="text-xs text-tinta-suave">Zambrano Store</p>
        </div>
      </div>

      <nav aria-label="Módulos" className="flex flex-col gap-5">
        {GRUPOS.map((grupo) => (
          <div key={grupo.titulo}>
            <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-tinta-suave">
              {grupo.titulo}
            </p>
            <ul className="flex flex-col gap-0.5">
              {grupo.items.map((item) => (
                <li key={item.nombre}>
                  {item.activo ? (
                    <Link
                      href="/"
                      aria-current="page"
                      className="flex items-center gap-3 rounded-xl bg-marca-suave px-3 py-2 text-sm font-medium text-marca"
                    >
                      {item.icono}
                      {item.nombre}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled
                      title="Disponible próximamente"
                      className="flex w-full cursor-not-allowed items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-tinta/60"
                    >
                      {item.icono}
                      {item.nombre}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
