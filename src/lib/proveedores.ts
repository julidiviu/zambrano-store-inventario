export type ProveedorOpcion = {
  id: number;
  nombre: string;
  activo: boolean;
};

export type ProveedorFila = ProveedorOpcion & {
  telefono: string | null;
  correo: string | null;
  direccion: string | null;
};

export const FILTROS_ESTADO_PROVEEDOR = [
  { valor: 'ACTIVOS', etiqueta: 'Activos' },
  { valor: 'INACTIVOS', etiqueta: 'Inactivos' },
] as const;

export type FiltroEstadoProveedor = (typeof FILTROS_ESTADO_PROVEEDOR)[number]['valor'];

export type CursorProveedores = { nombre: string; id: number };

export type PaginaProveedores = {
  proveedores: ProveedorFila[];
  siguienteCursor: CursorProveedores | null;
};

export function esFiltroEstadoProveedor(
  valor: string | undefined,
): valor is FiltroEstadoProveedor {
  return FILTROS_ESTADO_PROVEEDOR.some((filtro) => filtro.valor === valor);
}
