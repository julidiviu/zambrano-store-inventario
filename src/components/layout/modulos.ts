export type ModuloId =
  | 'inicio'
  | 'precios'
  | 'venta'
  | 'caja'
  | 'gastos'
  | 'separados'
  | 'inventario'
  | 'proveedores'
  | 'clientes'
  | 'historial-ventas'
  | 'historial-separados'
  | 'respaldos';

// Al habilitar un módulo nuevo, agrega su ruta aquí y su href en navegacion.tsx.
const RUTAS_IMPLEMENTADAS: [string, ModuloId][] = [
  ['/consulta-precios', 'precios'],
  ['/nueva-venta', 'venta'],
  ['/caja', 'caja'],
  ['/gastos', 'gastos'],
  ['/separados', 'separados'],
  ['/inventario', 'inventario'],
  ['/proveedores', 'proveedores'],
  ['/clientes', 'clientes'],
  ['/historial-ventas', 'historial-ventas'],
  ['/historial-separados', 'historial-separados'],
  ['/respaldos', 'respaldos'],
];

export function moduloDeRuta(pathname: string): ModuloId | undefined {
  if (pathname === '/') return 'inicio';

  return RUTAS_IMPLEMENTADAS.find(
    ([ruta]) => pathname === ruta || pathname.startsWith(`${ruta}/`),
  )?.[1];
}
