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

export const FILTROS_ESTADO_INVENTARIO = [
  { valor: '', etiqueta: 'Todos' },
  { valor: 'ACTIVO', etiqueta: 'Activo' },
  { valor: 'BAJO_MINIMO', etiqueta: 'Bajo mínimo' },
  { valor: 'AGOTADO', etiqueta: 'Agotado' },
  { valor: 'INACTIVOS', etiqueta: 'Inactivos' },
] as const;

export type FiltroEstadoInventario =
  | ''
  | 'ACTIVO'
  | 'BAJO_MINIMO'
  | 'AGOTADO'
  | 'INACTIVOS';

export function esFiltroEstadoInventario(
  valor: string | undefined,
): valor is FiltroEstadoInventario {
  return FILTROS_ESTADO_INVENTARIO.some((filtro) => filtro.valor === valor);
}

export type ProductoInventario = {
  id: number;
  codigo: string;
  nombre: string;
  fotoUrl: string | null;
  categoriaId: number;
  categoria: string;
  proveedorId: number | null;
  costo: number;
  precioVenta: number;
  stock: number;
  stockMinimo: number;
  activo: boolean;
};

export type ResumenInventario = {
  cantidad: number;
  valorCosto: number;
  valorVenta: number;
};

export type CursorInventario = { nombre: string; id: number };

export type PaginaInventario = {
  productos: ProductoInventario[];
  siguienteCursor: CursorInventario | null;
};
