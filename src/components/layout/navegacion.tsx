'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { moduloDeRuta, type ModuloId } from './modulos';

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
  clientes: (
    <Icono>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20c0-3 2.7-5 6-5s6 2 6 5" />
      <path d="M16 5.5a3 3 0 0 1 0 5.8" />
      <path d="M18 15c2 .6 3 2 3 4" />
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
  modulo: ModuloId;
  href?: string;
};

const GRUPOS: { titulo: string; items: ItemMenu[] }[] = [
  {
    titulo: 'Operación',
    items: [
      { nombre: 'Inicio', icono: ICONOS.inicio, modulo: 'inicio', href: '/' },
      {
        nombre: 'Consulta de precios',
        icono: ICONOS.precios,
        modulo: 'precios',
        href: '/consulta-precios',
      },
      { nombre: 'Nueva venta', icono: ICONOS.venta, modulo: 'venta', href: '/nueva-venta' },
      { nombre: 'Caja', icono: ICONOS.caja, modulo: 'caja', href: '/caja' },
      { nombre: 'Gastos', icono: ICONOS.gastos, modulo: 'gastos', href: '/gastos' },
    ],
  },
  {
    titulo: 'Gestión',
    items: [
      { nombre: 'Separados', icono: ICONOS.separados, modulo: 'separados', href: '/separados' },
      {
        nombre: 'Inventario',
        icono: ICONOS.inventario,
        modulo: 'inventario',
        href: '/inventario',
      },
      {
        nombre: 'Proveedores',
        icono: ICONOS.proveedores,
        modulo: 'proveedores',
        href: '/proveedores',
      },
      { nombre: 'Clientes', icono: ICONOS.clientes, modulo: 'clientes', href: '/clientes' },
    ],
  },
  {
    titulo: 'Historial',
    items: [
      {
        nombre: 'Historial de ventas',
        icono: ICONOS.historialVentas,
        modulo: 'historial-ventas',
        href: '/historial-ventas',
      },
      {
        nombre: 'Historial de separados',
        icono: ICONOS.historialSeparados,
        modulo: 'historial-separados',
        href: '/historial-separados',
      },
    ],
  },
  {
    titulo: 'Sistema',
    items: [
      { nombre: 'Respaldos', icono: ICONOS.respaldos, modulo: 'respaldos', href: '/respaldos' },
    ],
  },
];

function ChipModulo({ children }: { children: ReactNode }) {
  return <span className="nav-chip">{children}</span>;
}

export function ListaNavegacion({ onNavegar }: { onNavegar?: () => void }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Módulos" className="flex flex-col gap-5">
      {GRUPOS.map((grupo) => (
        <div key={grupo.titulo}>
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-tinta-suave">
            {grupo.titulo}
          </p>
          <ul className="flex flex-col gap-0.5">
            {grupo.items.map((item) => {
              if (!item.href) {
                return (
                  <li key={item.nombre}>
                    <button
                      type="button"
                      disabled
                      title="Disponible próximamente"
                      data-modulo={item.modulo}
                      className="nav-item nav-item-deshabilitado flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left text-sm"
                    >
                      <ChipModulo>{item.icono}</ChipModulo>
                      {item.nombre}
                    </button>
                  </li>
                );
              }

              const activo = moduloDeRuta(pathname) === item.modulo;
              return (
                <li key={item.nombre}>
                  <Link
                    href={item.href}
                    onClick={onNavegar}
                    aria-current={activo ? 'page' : undefined}
                    data-modulo={item.modulo}
                    className={`nav-item flex items-center gap-3 rounded-xl px-2 py-1.5 text-sm ${
                      activo
                        ? 'nav-item-activo font-semibold'
                        : 'text-tinta/75 hover:text-tinta'
                    }`}
                  >
                    <ChipModulo>{item.icono}</ChipModulo>
                    {item.nombre}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
