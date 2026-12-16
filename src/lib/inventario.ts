export type EstadoStock = 'AGOTADO' | 'BAJO_MINIMO' | 'ACTIVO';

export function estadoStock(stock: number, stockMinimo: number): EstadoStock {
  if (stock === 0) return 'AGOTADO';
  if (stock <= stockMinimo) return 'BAJO_MINIMO';
  return 'ACTIVO';
}

export const ETIQUETA_ESTADO_STOCK: Record<EstadoStock, string> = {
  AGOTADO: 'Agotado',
  BAJO_MINIMO: 'Bajo mínimo',
  ACTIVO: 'Activo',
};
