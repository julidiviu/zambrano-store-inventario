export const FORMATO_RESPALDO = 'zambrano-store-respaldo';
export const VERSION_RESPALDO = 1;
export const CONFIRMACION_ELIMINAR = 'ELIMINAR';

export const TABLAS_RESPALDO = [
  'proveedores',
  'categorias_producto',
  'productos',
  'clientes',
  'sesiones_caja',
  'gastos',
  'ventas',
  'detalle_ventas',
  'separados',
  'detalle_separados',
  'abonos_separado',
] as const;

export type TablaRespaldo = (typeof TABLAS_RESPALDO)[number];

export type ResumenRespaldo = Record<TablaRespaldo, number> & { fotos: number };

export function formatearTamanoRespaldo(bytes: number) {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toLocaleString('es-CO', { maximumFractionDigits: 1 })} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function nombreRespaldo(fecha = new Date()) {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(fecha);
  const valor = (tipo: Intl.DateTimeFormatPartTypes) =>
    partes.find((parte) => parte.type === tipo)?.value ?? '';
  return `respaldo-${valor('year')}-${valor('month')}-${valor('day')}_${valor('hour')}-${valor('minute')}.zip`;
}
